import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Database from "better-sqlite3";
import { openDb } from "../src/db/index.js";
import { migrate } from "../src/db/migrate.js";
import { createRpc, RateLimited, RPC_BATCH_MAX } from "../src/rpc/client.js";
import { AdaptivePool } from "../src/rpc/pool.js";
import { fetchBatch, type BatchData } from "../src/indexer/blocks.js";
import { commitBatch, commitGap, fillGap, ReorgDetected } from "../src/indexer/commit.js";
import { windowBlocksFor, initWindow, startIndexer, isStalled } from "../src/indexer/run.js";
import { RpcError } from "../src/rpc/client.js";
import { runFrontier } from "../src/indexer/frontier.js";
import { rewind } from "../src/indexer/reorg.js";

// ---------------------------------------------------------------- fixtures
let dir: string, db: Database.Database;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "roski-idx-")); db = openDb(join(dir, "r.db")); migrate(db); });
afterEach(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });

const hx = (n: number | bigint) => "0x" + n.toString(16);
const bh = (n: number, fork = "") => "0x" + (fork + n.toString(16)).padStart(64, "0");
const A = "0x" + "a".repeat(40), U = "0x" + "e".repeat(40);
const state = (k: string) => db.prepare("SELECT value FROM sync_state WHERE key=?").pluck().get(k) as string | undefined;
const setState = (k: string, v: string) =>
  db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(k, v);

/** A BatchData for blocks [from..to]; txsFor(n) gives that block's txs. */
function batch(from: number, to: number, txsFor: (n: number) => BatchData["blocks"][0]["txs"] = () => [], fork = ""): BatchData {
  const blocks = [];
  for (let n = from; n <= to; n++)
    blocks.push({ number: n, hash: bh(n, fork), parentHash: bh(n - 1, n === from ? "" : fork), timestamp: 1_800_000_000 + n, txs: txsFor(n) });
  return { from, to, blocks, creations: [] };
}
const txTo = (n: number, i: number, to: string | null) =>
  ({ hash: "0x" + `${n}${i}`.padStart(64, "0"), index: i, from: U, to, value: "0", nonce: 0 });

function contract(addr: string) {
  db.prepare("INSERT INTO contracts(address,origin,updated_at) VALUES(?,'seed_explorer',0)").run(addr);
}

// ---------------------------------------------------------------- RPC client
type Call = { body: any };
function fakeFetch(handler: (body: any) => { status: number; json?: any; headers?: Record<string, string> }) {
  const calls: Call[] = [];
  const f = async (_url: any, init: any) => {
    const body = JSON.parse(init.body); calls.push({ body });
    const r = handler(body);
    return new Response(JSON.stringify(r.json ?? null), { status: r.status, headers: r.headers });
  };
  return Object.assign(f as unknown as typeof fetch, { calls });
}

describe("rpc client (§2.2)", () => {
  it("batch cap: refuses more than 5 calls without sending anything", async () => {
    expect(RPC_BATCH_MAX).toBe(5);
    const f = fakeFetch(() => ({ status: 200, json: [] }));
    const rpc = createRpc("http://x", { fetchImpl: f });
    await expect(rpc.batch(Array.from({ length: 6 }, () => ({ method: "eth_blockNumber", params: [] }))))
      .rejects.toThrow(/max 5/);
    expect(f.calls.length).toBe(0);
  });

  it("returns results in call order even when the server reorders, and surfaces string-form errors", async () => {
    const f = fakeFetch((b) => ({ status: 200, json: [
      { jsonrpc: "2.0", id: b[1].id, error: "Invalid bool" }, { jsonrpc: "2.0", id: b[0].id, result: "0x1" }] }));
    const rpc = createRpc("http://x", { fetchImpl: f });
    await expect(rpc.batch([{ method: "a", params: [] }, { method: "b", params: [] }])).rejects.toThrow(/Invalid bool/);
    const g = fakeFetch((b) => ({ status: 200, json: [{ id: b[1].id, result: "B" }, { id: b[0].id, result: "A" }] }));
    expect(await createRpc("http://x", { fetchImpl: g }).batch([{ method: "a", params: [] }, { method: "b", params: [] }]))
      .toEqual(["A", "B"]);
  });

  it("429 surfaces RateLimited with Retry-After seconds", async () => {
    const f = fakeFetch(() => ({ status: 429, headers: { "retry-after": "3" } }));
    const err = await createRpc("http://x", { fetchImpl: f }).batch([{ method: "eth_blockNumber", params: [] }]).catch((e) => e);
    expect(err).toBeInstanceOf(RateLimited);
    expect(err.retryAfterMs).toBe(3000);
  });
});

describe("adaptive pool (§9.6)", () => {
  it("starts at 16, halves on 429 to a floor of 8, grows +1 per clean 30 s window to 32", () => {
    let t = 0;
    const p = new AdaptivePool({ start: 16, min: 8, max: 32, now: () => t });
    expect(p.size).toBe(16);
    p.on429(); expect(p.size).toBe(8);
    p.on429(); expect(p.size).toBe(8);
    for (let i = 0; i < 100; i++) p.record(100);
    t = 30_000; p.tick(); expect(p.size).toBe(8);   // window containing the 429s: no growth
    t = 60_000; p.tick(); expect(p.size).toBe(9);   // clean window, p95 100 ms < 800
    for (let w = 0; w < 40; w++) { t += 30_000; p.record(100); p.tick(); }
    expect(p.size).toBe(32);
  });
  it("does not grow while p95 >= 800 ms", () => {
    let t = 0; const p = new AdaptivePool({ start: 16, min: 8, max: 32, now: () => t });
    for (let i = 0; i < 20; i++) p.record(900);
    t = 30_000; p.tick(); expect(p.size).toBe(16);
    expect(p.p95()).toBe(900);
  });
});

// ---------------------------------------------------------------- fetchBatch + creations
function chainRpc(opts: { codeFor?: (a: string) => string | Error; blockTxs?: (n: number) => any[] } = {}) {
  const sent: number[] = [];
  const rpc = {
    async batch(calls: { method: string; params: unknown[] }[]) {
      if (calls.length > 5) throw new Error("max 5");
      sent.push(calls.length);
      return calls.map((c) => {
        if (c.method === "eth_getBlockByNumber") {
          expect(typeof c.params[0]).toBe("string");   // hex block number (§2.2)
          expect(c.params[1]).toBe(true);              // JSON literal true (§2.2)
          const n = Number(c.params[0]);
          return { number: hx(n), hash: bh(n), parentHash: bh(n - 1), timestamp: hx(1_800_000_000 + n),
                   transactions: (opts.blockTxs?.(n) ?? []) };
        }
        if (c.method === "eth_getCode") {
          const r = opts.codeFor?.(String(c.params[0]).toLowerCase()) ?? "0x";
          if (r instanceof Error) throw r;
          return r;
        }
        throw new Error("unexpected " + c.method);
      });
    },
  };
  return { rpc, sent };
}
const C1 = { from: "0xb225e746E36947690b1A0153425a441af588F4F6", nonce: 0, addr: "0x153c1879c87b4130d4f0746a848133c3acf18eeb" };
const C2 = { from: "0xdDE7B987A01717EEfCcA1Dc5280c164E2cCD133e", nonce: 1, addr: "0x4a6ace957b37378d1f9ba917de131e9f203a4967" };
const creationTx = (n: number, i: number, c: { from: string; nonce: number }) =>
  ({ hash: "0x" + `c${n}${i}`.padStart(64, "0"), from: c.from, to: null, nonce: hx(c.nonce), value: "0x0", transactionIndex: hx(i) });

describe("fetchBatch + contract creation (§9.3)", () => {
  it("derives both §9.3 mainnet fixtures from (from, tx.nonce) and keeps only non-empty code", async () => {
    const { rpc } = chainRpc({
      blockTxs: (n) => (n === 100 ? [creationTx(100, 0, C1), creationTx(100, 1, C2)] : []),
      codeFor: (a) => (a === C1.addr ? "0x6080" : "0x"),          // C2's creation "reverted": 0x
    });
    const b = await fetchBatch(rpc, 100, 101);
    expect(b.creations).toEqual([{ address: C1.addr, txHash: creationTx(100, 0, C1).hash, block: 100, creator: C1.from.toLowerCase() }]);
    expect(b.blocks.map((x) => x.number)).toEqual([100, 101]);
    expect(b.blocks[0].txs[1]).toMatchObject({ to: null, from: C2.from.toLowerCase(), nonce: 1 });
  });

  it("sends one RPC batch for 5 blocks and getCode in chunks of <= 5", async () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ from: C1.from, nonce: i }));
    const { rpc, sent } = chainRpc({ blockTxs: (n) => (n === 200 ? many.map((c, i) => creationTx(200, i, c)) : []), codeFor: () => "0x60" });
    const b = await fetchBatch(rpc, 200, 204);
    expect(sent).toEqual([5, 5, 2]);   // 5 blocks, then 7 getCode as 5 + 2
    expect(b.creations.length).toBe(7);
  });

  it("an eth_getCode error fails the batch (never guesses)", async () => {
    const { rpc } = chainRpc({ blockTxs: (n) => (n === 1 ? [creationTx(1, 0, C1)] : []), codeFor: () => new Error("node down") });
    await expect(fetchBatch(rpc, 1, 1)).rejects.toThrow(/node down/);
  });

  it("rejects a batch larger than 5 blocks or a missing block", async () => {
    const { rpc } = chainRpc();
    await expect(fetchBatch(rpc, 1, 6)).rejects.toThrow(/at most 5/);
    const nullRpc = { batch: async (c: any[]) => c.map(() => null) };
    await expect(fetchBatch(nullRpc, 1, 2)).rejects.toThrow(/missing block 1/);
  });
});

// ---------------------------------------------------------------- commit (§9.2)
describe("commitBatch (§9.2)", () => {
  beforeEach(() => setState("window_start_block", "100"));

  it("inserts, recomputes counts for touched contracts, advances indexed_through — in one txn", () => {
    contract(A);
    commitBatch(db, batch(100, 104, (n) => (n % 2 === 0 ? [txTo(n, 0, A)] : [txTo(n, 0, U)])), { now: 1 });
    expect(state("indexed_through")).toBe("104");
    expect(db.prepare("SELECT tx_count_indexed,last_seen_block FROM contracts WHERE address=?").get(A))
      .toEqual({ tx_count_indexed: 3, last_seen_block: 104 });
    // EOA target never becomes a contract row
    expect(db.prepare("SELECT count(*) FROM contracts").pluck().get()).toBe(1);
  });

  it("replay of a committed batch changes no count", () => {
    contract(A);
    const b = batch(100, 104, (n) => [txTo(n, 0, A)]);
    commitBatch(db, b, { now: 1 });
    const before = db.prepare("SELECT (SELECT count(*) FROM blocks) b,(SELECT count(*) FROM txs) t,(SELECT tx_count_indexed FROM contracts) c").get();
    commitBatch(db, b, { now: 2 });
    expect(db.prepare("SELECT (SELECT count(*) FROM blocks) b,(SELECT count(*) FROM txs) t,(SELECT tx_count_indexed FROM contracts) c").get()).toEqual(before);
  });

  it("creations become contract rows (confirmed, creator, tx, block); existing seed row becomes origin 'both'", () => {
    contract(C2.addr);
    const b = batch(100, 100);
    b.creations = [{ address: C1.addr, txHash: "0x01", block: 100, creator: C1.from.toLowerCase() },
                   { address: C2.addr, txHash: "0x02", block: 100, creator: C2.from.toLowerCase() }];
    commitBatch(db, b, { now: 5 });
    expect(db.prepare("SELECT address,origin,creation_status,creator,creation_tx,creation_block FROM contracts ORDER BY address").all()).toEqual([
      { address: C1.addr, origin: "indexer", creation_status: "confirmed", creator: C1.from.toLowerCase(), creation_tx: "0x01", creation_block: 100 },
      { address: C2.addr, origin: "both", creation_status: "confirmed", creator: C2.from.toLowerCase(), creation_tx: "0x02", creation_block: 100 },
    ]);
  });

  it("getCode = 0x writes no row (fetchBatch drops it; commit inserts only derived+confirmed)", async () => {
    const { rpc } = chainRpc({ blockTxs: (n) => (n === 100 ? [creationTx(100, 0, C1)] : []), codeFor: () => "0x" });
    commitBatch(db, await fetchBatch(rpc, 100, 100), { now: 1 });
    expect(db.prepare("SELECT count(*) FROM contracts").pluck().get()).toBe(0);
    expect(db.prepare("SELECT created_contract FROM txs").pluck().get()).toBeNull();
  });

  it("parent_hash mismatch against stored N-1 throws ReorgDetected and writes nothing", () => {
    commitBatch(db, batch(100, 104), { now: 1 });
    expect(() => commitBatch(db, batch(105, 109, () => [], "f"), { now: 1 })).not.toThrow(); // first block's parent is canonical
    const bad = batch(110, 110); bad.blocks[0].parentHash = bh(109, "dead");
    expect(() => commitBatch(db, bad, { now: 1 })).toThrow(ReorgDetected);
    expect(state("indexed_through")).toBe("109");
    expect(db.prepare("SELECT count(*) FROM blocks WHERE number=110").pluck().get()).toBe(0);
  });

  it("gap: records the range, lets the frontier pass, bumps the gaps counter", () => {
    commitBatch(db, batch(100, 104), { now: 1 });
    commitGap(db, 105, 109, "poison: 5 consecutive failures", { now: 9 });
    expect(state("indexed_through")).toBe("109");
    expect(state("gaps")).toBe("1");
    expect(db.prepare("SELECT from_block,to_block,reason FROM gaps").get()).toEqual({ from_block: 105, to_block: 109, reason: "poison: 5 consecutive failures" });
    // next batch after a gap has no stored parent: accepted
    expect(() => commitBatch(db, batch(110, 110), { now: 1 })).not.toThrow();
  });
});

// ---------------------------------------------------------------- gap backfill (2026-12-02)
describe("gaps are filled in later, and stop counting once they leave the window", () => {
  beforeEach(() => setState("window_start_block", "100"));
  const gapId = () => db.prepare("SELECT id FROM gaps").pluck().get() as number;

  it("fillGap stores the missing blocks and txs, recounts the contract, removes the gap, leaves the checkpoint alone", () => {
    contract(A);
    commitBatch(db, batch(100, 104), { now: 1 });
    commitGap(db, 105, 109, "poison", { now: 1 });
    commitBatch(db, batch(110, 114), { now: 1 });
    expect(state("gaps")).toBe("1");
    const filled = fillGap(db, gapId(), batch(105, 109, (n) => (n === 107 ? [txTo(n, 0, A), txTo(n, 1, A)] : [])), { now: 2 });
    expect(filled).toBe(true);
    expect(db.prepare("SELECT COUNT(*) FROM blocks WHERE number BETWEEN 105 AND 109").pluck().get()).toBe(5);
    expect(db.prepare("SELECT tx_count_indexed FROM contracts WHERE address=?").pluck().get(A)).toBe(2);
    expect(db.prepare("SELECT COUNT(*) FROM gaps").pluck().get()).toBe(0);
    expect(state("gaps")).toBe("0");
    expect(state("indexed_through")).toBe("114");                     // unchanged
  });

  it("refuses blocks that don't join their stored neighbours, and keeps the gap", () => {
    commitBatch(db, batch(100, 104), { now: 1 });
    commitGap(db, 105, 109, "poison", { now: 1 });
    commitBatch(db, batch(110, 114), { now: 1 });
    expect(fillGap(db, gapId(), batch(105, 109, () => [], "f"), { now: 2 })).toBe(false);   // a different fork: 110's parent won't match
    expect(db.prepare("SELECT COUNT(*) FROM blocks WHERE number BETWEEN 105 AND 109").pluck().get()).toBe(0);
    expect(state("gaps")).toBe("1");
  });

  it("a gap that falls below the rolling window is dropped and no longer counted", () => {
    setState("window_floor_block", "100");
    commitBatch(db, batch(100, 104), { now: 1 });
    commitGap(db, 105, 109, "poison", { now: 1 });
    expect(state("gaps")).toBe("1");
    commitBatch(db, batch(110, 120), { now: 1, windowBlocks: 5 });     // window start moves to 115
    expect(db.prepare("SELECT COUNT(*) FROM gaps").pluck().get()).toBe(0);
    expect(state("gaps")).toBe("0");
  });
});

// ---------------------------------------------------------------- frontier (§9.1)
function deferred<T>() { let resolve!: (v: T) => void, reject!: (e: unknown) => void;
  const promise = new Promise<T>((r, j) => { resolve = r; reject = j; }); return { promise, resolve, reject }; }
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("runFrontier (§9.1)", () => {
  beforeEach(() => setState("window_start_block", "100"));

  it("out-of-order completion: batch 3 resolves before 2 -> checkpoint stays at batch 1's end", async () => {
    const d = new Map<number, ReturnType<typeof deferred<BatchData>>>();
    const run = runFrontier({
      from: 100, to: 114, batchSize: 5, concurrency: () => 3, sleep: async () => {},
      fetch: (f, t) => { const x = deferred<BatchData>(); d.set(f, x); return x.promise; },
      commit: (b) => commitBatch(db, b, { now: 1 }), gap: (f, t, r) => commitGap(db, f, t, r, { now: 1 }),
    });
    await flush();
    expect([...d.keys()]).toEqual([100, 105, 110]);       // three in flight
    d.get(100)!.resolve(batch(100, 104)); await flush();
    expect(state("indexed_through")).toBe("104");
    d.get(110)!.resolve(batch(110, 114)); await flush();   // batch 3 first
    expect(state("indexed_through")).toBe("104");         // must NOT move past unwritten 105..109
    expect(db.prepare("SELECT count(*) FROM blocks WHERE number>=110").pluck().get()).toBe(0); // held in buffer, not written
    d.get(105)!.resolve(batch(105, 109)); await run;
    expect(state("indexed_through")).toBe("114");
  });

  it("poison block: 5 consecutive failures -> gap row, frontier passes, later batches commit", async () => {
    let calls105 = 0;
    await runFrontier({
      from: 100, to: 114, batchSize: 5, concurrency: () => 2, sleep: async () => {},
      fetch: async (f, t) => { if (f === 105) { calls105++; throw new Error("bad block"); } return batch(f, t); },
      commit: (b) => commitBatch(db, b, { now: 1 }), gap: (f, t, r) => commitGap(db, f, t, r, { now: 1 }),
    });
    expect(calls105).toBe(5);
    expect(state("indexed_through")).toBe("114");
    expect(db.prepare("SELECT from_block,to_block FROM gaps").all()).toEqual([{ from_block: 105, to_block: 109 }]);
  });

  it("429 backoff: honours Retry-After, tells the pool, then retries the same batch", async () => {
    const slept: number[] = []; let n429 = 0, first = true;
    await runFrontier({
      from: 100, to: 104, batchSize: 5, concurrency: () => 1, sleep: async (ms) => { slept.push(ms); },
      on429: () => { n429++; },
      fetch: async (f, t) => { if (first) { first = false; throw new RateLimited(2500); } return batch(f, t); },
      commit: (b) => commitBatch(db, b, { now: 1 }), gap: (f, t, r) => commitGap(db, f, t, r, { now: 1 }),
    });
    expect(n429).toBe(1);
    expect(slept).toContain(2500);
    expect(state("indexed_through")).toBe("104");
    expect(db.prepare("SELECT count(*) FROM gaps").pluck().get()).toBe(0);
  });

  it("resume: a restart continues at indexed_through + 1", async () => {
    const seen: number[] = [];
    const go = (to: number) => runFrontier({
      from: Number(state("indexed_through") ?? "99") + 1, to, batchSize: 5, concurrency: () => 2, sleep: async () => {},
      fetch: async (f, t) => { seen.push(f); return batch(f, t); },
      commit: (b) => commitBatch(db, b, { now: 1 }), gap: (f, t, r) => commitGap(db, f, t, r, { now: 1 }),
    });
    await go(109);
    await go(119);
    expect(seen).toEqual([100, 105, 110, 115]);
    expect(state("indexed_through")).toBe("119");
  });
});

// ---------------------------------------------------------------- reorg (§9.4)
describe("rewind (§9.4)", () => {
  beforeEach(() => setState("window_start_block", "100"));

  it("walks back to the common ancestor, deletes above it, recomputes counts, bumps reorgs_24h", async () => {
    contract(A);
    commitBatch(db, batch(100, 109, (n) => [txTo(n, 0, A)]), { now: 1 });
    expect(db.prepare("SELECT tx_count_indexed FROM contracts").pluck().get()).toBe(10);
    // chain reorged from 107 upward: canonical hashes differ for n >= 107
    const canonical = async (n: number) => (n >= 107 ? bh(n, "f") : bh(n));
    const ancestor = await rewind(db, canonical, 110, { now: 1 });
    expect(ancestor).toBe(106);
    expect(state("indexed_through")).toBe("106");
    expect(state("reorgs_24h")).toBe("1");
    expect(db.prepare("SELECT max(number) FROM blocks").pluck().get()).toBe(106);
    expect(db.prepare("SELECT count(*) FROM txs WHERE block_number > 106").pluck().get()).toBe(0);
    expect(db.prepare("SELECT tx_count_indexed,last_seen_block FROM contracts").get()).toEqual({ tx_count_indexed: 7, last_seen_block: 106 });
  });

  it("halts on a walk longer than 1,000 blocks instead of truncating", async () => {
    commitBatch(db, batch(100, 104), { now: 1 });
    await expect(rewind(db, async () => bh(0, "x"), 105, { now: 1, maxDepth: 3 })).rejects.toThrow(/halt/i);
    expect(db.prepare("SELECT count(*) FROM blocks").pluck().get()).toBe(5);
    expect(state("indexed_through")).toBe("104");
  });
});

// ---------------------------------------------------------------- P3 rolling window (v3 §7)
describe("rolling window (v3 P3)", () => {
  const blocksCount = () => db.prepare("SELECT count(*) FROM blocks").pluck().get() as number;
  beforeEach(() => { setState("window_start_block", "100"); setState("window_floor_block", "100"); });

  it("advances window_start with the checkpoint, prunes rows below it and recomputes counts, in one transaction", async () => {
    contract(A);
    // fill 100..1099 with one tx to A per block, window of 200 blocks
    for (let f = 100; f < 1100; f += 50) commitBatch(db, batch(f, f + 49, (n) => [txTo(n, 0, A)]), { now: 1, windowBlocks: 200 });
    expect(state("indexed_through")).toBe("1099");
    expect(state("window_start_block")).toBe(String(1099 - 200));
    expect(db.prepare("SELECT min(number) FROM blocks").pluck().get()).toBe(899);
    expect(blocksCount()).toBe(201);
    expect(db.prepare("SELECT count(*) FROM txs WHERE block_number < 899").pluck().get()).toBe(0);
    // count recomputed against the new window, not left at the old total
    expect(db.prepare("SELECT tx_count_indexed FROM contracts").pluck().get()).toBe(201);
    // +1,000 blocks later: window advanced by exactly 1,000
    for (let f = 1100; f < 2100; f += 50) commitBatch(db, batch(f, f + 49, (n) => [txTo(n, 0, A)]), { now: 1, windowBlocks: 200 });
    expect(state("window_start_block")).toBe(String(1899));
    expect(blocksCount()).toBe(201);
  });

  it("an address whose last txs were pruned is recomputed to 0 / null, not left stale", () => {
    contract(A); contract(C2.addr);
    commitBatch(db, batch(100, 104, (n) => (n === 100 ? [txTo(n, 0, C2.addr)] : [txTo(n, 0, A)])), { now: 1, windowBlocks: 3 });
    expect(db.prepare("SELECT tx_count_indexed, last_seen_block FROM contracts WHERE address = ?").get(C2.addr))
      .toEqual({ tx_count_indexed: 0, last_seen_block: null });
  });

  it("an address active only in an EARLIER batch is recomputed when a later batch prunes its txs", () => {
    contract(C2.addr);
    commitBatch(db, batch(100, 104, (n) => (n === 100 ? [txTo(n, 0, C2.addr)] : [])), { now: 1, windowBlocks: 1000 });
    expect(db.prepare("SELECT tx_count_indexed FROM contracts WHERE address = ?").pluck().get(C2.addr)).toBe(1);
    commitBatch(db, batch(105, 109), { now: 1, windowBlocks: 5 });     // no tx to C2 here; prunes block 100
    expect(db.prepare("SELECT tx_count_indexed, last_seen_block FROM contracts WHERE address = ?").get(C2.addr))
      .toEqual({ tx_count_indexed: 0, last_seen_block: null });
  });

  it("a commit that throws (reorg) changes neither the window nor any row — no partial prune", () => {
    commitBatch(db, batch(100, 199), { now: 1, windowBlocks: 50 });
    const before = { ws: state("window_start_block"), blocks: blocksCount() };
    const bad = batch(200, 204); bad.blocks[0].parentHash = bh(199, "dead");
    expect(() => commitBatch(db, bad, { now: 1, windowBlocks: 50 })).toThrow(ReorgDetected);
    expect({ ws: state("window_start_block"), blocks: blocksCount() }).toEqual(before);
  });

  it("never moves the window backwards or below the floor", () => {
    setState("window_floor_block", "150");
    commitBatch(db, batch(100, 104), { now: 1, windowBlocks: 1000 });   // 104 − 1000 < floor
    expect(state("window_start_block")).toBe("150");
  });

  it("without windowBlocks the window is left alone (v2 behaviour)", () => {
    commitBatch(db, batch(100, 199), { now: 1 });
    expect(state("window_start_block")).toBe("100");
    expect(blocksCount()).toBe(100);
  });

  it("INDEX_WINDOW_HOURS is honoured at boot; floor recorded once", () => {
    expect(windowBlocksFor(72)).toBe(71_681);
    expect(windowBlocksFor(24)).toBe(23_893);
    db.prepare("DELETE FROM sync_state WHERE key IN ('window_start_block','window_floor_block')").run();
    expect(initWindow(db, 1_000_000, 72)).toEqual({ windowStart: 1_000_000 - 71_681, created: true });
    expect(state("window_floor_block")).toBe(String(1_000_000 - 71_681));
    // existing DB from v2 (window set, no floor): floor = existing window start, nothing else changes
    db.prepare("DELETE FROM sync_state WHERE key = 'window_floor_block'").run();
    expect(initWindow(db, 2_000_000, 72)).toEqual({ windowStart: 1_000_000 - 71_681, created: false });
    expect(state("window_floor_block")).toBe(String(1_000_000 - 71_681));
  });
});

describe("startIndexer boot (mainnet push P3)", () => {
  const fakeRpc = (chain: string) => ({ call: async (m: string) => (m === "eth_chainId" ? chain : "0x3e8"), batch: async () => [] }) as any;

  it("records the chain id confirmed by the RPC", async () => {
    await startIndexer(db, { rpcUrl: "x", chainId: 1990, windowHours: 72, concurrency: 1, maxConcurrency: 1 },
      { rpc: fakeRpc("0x7c6"), log: () => {}, stop: () => true });
    expect(state("chain_id")).toBe("1990");
  });

  it("refuses a mismatched chain and records nothing", async () => {
    await expect(startIndexer(db, { rpcUrl: "x", chainId: 1990, windowHours: 72, concurrency: 1, maxConcurrency: 1 },
      { rpc: fakeRpc("0x7bf"), log: () => {}, stop: () => true })).rejects.toThrow(/chain id 1983, expected 1990/);
    expect(state("chain_id")).toBeUndefined();
  });
});

describe("indexer survives transient RPC failures (mainnet push T1)", () => {
  const cfg = { rpcUrl: "x", chainId: 1990, windowHours: 72, concurrency: 1, maxConcurrency: 1 };
  const flaky = (fails: Record<string, number>) => ({
    calls: [] as string[],
    async call(m: string) {
      this.calls.push(m);
      if ((fails[m] ?? 0) > 0) { fails[m]--; throw new RpcError("rpc http 502"); }
      return m === "eth_chainId" ? "0x7c6" : "0x3e8";
    },
    batch: async () => [],
  }) as any;

  it("boot retries eth_chainId / eth_blockNumber on 502 instead of crashing (Railway log 03:48:12)", async () => {
    const rpc = flaky({ eth_chainId: 2, eth_blockNumber: 1 }), slept: number[] = [];
    await startIndexer(db, cfg, { rpc, log: () => {}, stop: () => true, sleep: async (ms) => { slept.push(ms); } });
    expect(state("chain_id")).toBe("1990");
    expect(state("head_block")).toBe("1000");
    expect(slept.length).toBe(3);
  });

  it("the loop's head poll retries on 502 and keeps going", async () => {
    setState("indexed_through", "1000"); setState("window_start_block", "900");   // nothing to fetch: from 1001 > head 1000
    const rpc = flaky({}); let n = 0;
    const loopRpc = { ...rpc, call: async (m: string) => { if (m === "eth_blockNumber" && ++n === 2) throw new RpcError("rpc http 502"); return rpc.call(m); } };
    let iterations = 0;
    await startIndexer(db, cfg, { rpc: loopRpc as any, log: () => {}, stop: () => ++iterations > 2, sleep: async () => {}, pollMs: 0 });
    expect(n).toBeGreaterThanOrEqual(3);                     // boot + failed poll + retried poll
  });

  it("keeps retrying for as long as the RPC is down, backing off to 60 s, then boots (Railway 2026-12-02: expired TLS cert, 12 h)", async () => {
    const rpc = flaky({ eth_chainId: 25 }), slept: number[] = [];
    await startIndexer(db, cfg, { rpc, log: () => {}, stop: () => true, sleep: async (ms) => { slept.push(ms); } });
    expect(state("chain_id")).toBe("1990");                  // never gave up
    expect(slept.length).toBe(25);
    expect(Math.max(...slept)).toBe(60_000);                 // capped
  });

  it("the loop fills a recorded gap inside the window once the RPC serves it again", async () => {
    setState("window_start_block", "900");
    commitBatch(db, batch(985, 989), { now: 1 });
    commitGap(db, 990, 994, "poison", { now: 1 });
    commitBatch(db, batch(995, 1000), { now: 1 });
    expect(state("gaps")).toBe("1");
    const rpc = { ...flaky({}), batch: chainRpc().rpc.batch };
    let iterations = 0;
    await startIndexer(db, cfg, { rpc: rpc as any, log: () => {}, stop: () => ++iterations > 1, sleep: async () => {}, pollMs: 0 });
    expect(state("gaps")).toBe("0");
    expect(db.prepare("SELECT COUNT(*) FROM blocks WHERE number BETWEEN 990 AND 994").pluck().get()).toBe(5);
    expect(state("indexed_through")).toBe("1000");
  });

  it("a wrong chain is still refused, not retried", async () => {
    const rpc = { call: async () => "0x7bf", batch: async () => [] } as any;
    await expect(startIndexer(db, cfg, { rpc, log: () => {}, stop: () => true, sleep: async () => {} })).rejects.toThrow(/expected 1990/);
  });
});

describe("isStalled watchdog (mainnet push T1)", () => {
  const MIN = 60_000;
  it("behind > 500 with no progress for 10 min -> stalled", () => {
    expect(isStalled({ lag: 501, lastProgressAt: 0, now: 10 * MIN })).toBe(true);
  });
  it("a long but progressing backfill is not stalled", () => {
    expect(isStalled({ lag: 60_000, lastProgressAt: 9 * MIN, now: 10 * MIN })).toBe(false);
  });
  it("caught up (lag <= 500) is never stalled", () => {
    expect(isStalled({ lag: 500, lastProgressAt: 0, now: 60 * MIN })).toBe(false);
  });
});
