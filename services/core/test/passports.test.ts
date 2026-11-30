import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Database from "better-sqlite3";
import { encodeEventTopics, encodeAbiParameters, toHex } from "viem";
import { openDb } from "../src/db/index.js";
import { migrate } from "../src/db/migrate.js";
import { syncPassports, PASSPORT_EVENTS, LOG_CHUNK } from "../src/indexer/passports.js";

let dir: string, db: Database.Database;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "roski-pp-")); db = openDb(join(dir, "r.db")); migrate(db); });
afterEach(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });

const PASSPORT = "0x" + "9".repeat(40);
const T1 = "0x" + "1".repeat(40), T2 = "0x" + "2".repeat(40);
const ALICE = "0x" + "a".repeat(40), ADMIN = "0x" + "d".repeat(40);
const DEPLOY = 1000;
const state = (k: string) => db.prepare("SELECT value FROM sync_state WHERE key=?").pluck().get(k) as string | undefined;
const ts = (block: number) => 1_800_000_000 + block * 3;

type Ev = { block: number; logIndex: number; topics: string[]; data: string };
const claimed = (block: number, logIndex: number, c: string, owner: string, name: string, verified: boolean): Ev => ({
  block, logIndex,
  topics: encodeEventTopics({ abi: PASSPORT_EVENTS, eventName: "Claimed", args: { contractAddr: c as `0x${string}`, owner: owner as `0x${string}` } }) as string[],
  data: encodeAbiParameters([{ type: "string" }, { type: "bytes32" }, { type: "bool" }], [name, ("0x" + "c".repeat(64)) as `0x${string}`, verified]),
});
const revoked = (block: number, logIndex: number, c: string, by: string): Ev => ({
  block, logIndex,
  topics: encodeEventTopics({ abi: PASSPORT_EVENTS, eventName: "Revoked", args: { contractAddr: c as `0x${string}`, by: by as `0x${string}` } }) as string[],
  data: "0x",
});
const attested = (block: number, logIndex: number, c: string, value: boolean): Ev => ({
  block, logIndex,
  topics: encodeEventTopics({ abi: PASSPORT_EVENTS, eventName: "Attested", args: { contractAddr: c as `0x${string}`, attestor: ADMIN as `0x${string}` } }) as string[],
  data: encodeAbiParameters([{ type: "bool" }], [value]),
});

/** Fake gateway: serves eth_blockNumber, eth_getLogs (filtered by range) and eth_getBlockByNumber timestamps. */
function gateway(events: Ev[], head: number, o: { shuffle?: boolean; failOnFrom?: number } = {}) {
  const getLogsCalls: any[] = [];
  const rpc = {
    async batch(calls: { method: string; params: any[] }[]) {
      if (calls.length > 5) throw new Error("max 5");
      return calls.map((c) => {
        if (c.method === "eth_blockNumber") return toHex(head);
        if (c.method === "eth_getBlockByNumber") {
          expect(c.params[1]).toBe(false);
          return { number: c.params[0], timestamp: toHex(ts(Number(c.params[0]))) };
        }
        if (c.method === "eth_getLogs") {
          const f = c.params[0]; getLogsCalls.push(f);
          const from = Number(f.fromBlock), to = Number(f.toBlock);
          if (o.failOnFrom === from) throw new Error("gateway timeout");
          let out = events.filter((e) => e.block >= from && e.block <= to).map((e) => ({
            address: PASSPORT, topics: e.topics, data: e.data, blockNumber: toHex(e.block), logIndex: toHex(e.logIndex),
            transactionHash: "0x" + `${e.block}${e.logIndex}`.padStart(64, "0"),
          }));
          if (o.shuffle) out = out.reverse();
          return out;
        }
        throw new Error("unexpected " + c.method);
      });
    },
    call: async (m: string, p: unknown[]) => (await rpc.batch([{ method: m, params: p }]))[0],
  };
  return { rpc, getLogsCalls };
}
const sync = (rpc: any) => syncPassports(db, rpc, { passport: PASSPORT, deployBlock: DEPLOY, confirmations: 12, now: () => 5 });
const rows = () => db.prepare("SELECT * FROM passports ORDER BY address").all();

const lifecycle = [
  claimed(1010, 0, T1, ALICE, "alpha", true),
  attested(1020, 0, T1, true),
  revoked(1030, 2, T1, ALICE),
  claimed(1030, 5, T1, ALICE, "alpha-b", false),   // re-claim in the SAME block, later logIndex
  claimed(1040, 1, T2, ALICE, "beta", false),
  revoked(1050, 0, T2, ADMIN),
];

describe("syncPassports (§9.5)", () => {
  it("queries with a single address string, one OR-topic array, hex range, from passport_deploy_block to head-12", async () => {
    const { rpc, getLogsCalls } = gateway(lifecycle, 1100);
    await sync(rpc);
    expect(getLogsCalls).toEqual([{
      address: PASSPORT, topics: [[...PASSPORT_EVENTS.map(() => expect.stringMatching(/^0x[0-9a-f]{64}$/))]],
      fromBlock: toHex(DEPLOY), toBlock: toHex(1088),
    }]);
    expect(state("passport_deploy_block")).toBe(String(DEPLOY));
    expect(state("passport_cursor_block")).toBe("1088");
  });

  it("applies the lifecycle: Revoked keeps owner + sets revoked_at; re-claim clears it, counts it, keeps attested", async () => {
    await sync(gateway(lifecycle, 1100).rpc);
    expect(rows()).toEqual([
      { address: T1, token_id: BigInt(T1).toString(), owner: ALICE, name: "alpha-b", attested: 1, claimed_at: ts(1030),
        revoked_at: null, revocation_count: 1, last_synced_block: 1030, owner_verified: 0 },
      { address: T2, token_id: BigInt(T2).toString(), owner: ALICE, name: null, attested: 0, claimed_at: ts(1040),
        revoked_at: ts(1050), revocation_count: 0, last_synced_block: 1050, owner_verified: 0 },
    ]);
  });

  it("two consecutive runs from passport_deploy_block: the second inserts nothing; cursor = last committed toBlock", async () => {
    const g = gateway(lifecycle, 1100);
    const r1 = await sync(g.rpc);
    const snapshot = rows();
    const r2 = await sync(g.rpc);
    expect(r1.inserted).toBe(2);
    expect(r2).toMatchObject({ inserted: 0, applied: 0 });
    expect(rows()).toEqual(snapshot);
    expect(state("passport_cursor_block")).toBe("1088");
  });

  it("full replay with the cursor reset is idempotent (no new rows, identical values)", async () => {
    const g = gateway(lifecycle, 1100);
    await sync(g.rpc);
    const snapshot = rows();
    db.prepare("DELETE FROM sync_state WHERE key='passport_cursor_block'").run();
    const r = await sync(g.rpc);
    expect(r.inserted).toBe(0);
    expect(rows()).toEqual(snapshot);
  });

  it("does not trust gateway log order: reversed logs give the same state", async () => {
    await sync(gateway(lifecycle, 1100, { shuffle: true }).rpc);
    expect((rows()[0] as any)).toMatchObject({ name: "alpha-b", revoked_at: null, revocation_count: 1, attested: 1 });
  });

  it("chunks at 10,000 blocks (QIE rejects wider getLogs spans); rows + cursor commit per chunk; a failed chunk leaves the previous cursor and its rows", async () => {
    expect(LOG_CHUNK).toBe(10_000);
    const late = [claimed(DEPLOY + 25_000, 0, T2, ALICE, "late", true)];
    const evs = [claimed(1010, 0, T1, ALICE, "alpha", true), ...late];
    const g = gateway(evs, DEPLOY + 30_000, { failOnFrom: DEPLOY + 10_000 });
    await expect(sync(g.rpc)).rejects.toThrow(/gateway timeout/);
    expect(state("passport_cursor_block")).toBe(String(DEPLOY + 9_999));
    expect(rows().length).toBe(1);
    const ok = gateway(evs, DEPLOY + 30_000);
    await sync(ok.rpc);
    expect(ok.getLogsCalls.map((c) => [Number(c.fromBlock), Number(c.toBlock)])).toEqual([
      [DEPLOY + 10_000, DEPLOY + 19_999], [DEPLOY + 20_000, DEPLOY + 30_000 - 12]]);
    expect(rows().length).toBe(2);
    expect(state("passport_cursor_block")).toBe(String(DEPLOY + 30_000 - 12));
  });

  it("does nothing when head-12 is below the deploy block", async () => {
    const g = gateway(lifecycle, DEPLOY + 5);
    const r = await sync(g.rpc);
    expect(r).toMatchObject({ applied: 0, inserted: 0 });
    expect(g.getLogsCalls.length).toBe(0);
  });
});
