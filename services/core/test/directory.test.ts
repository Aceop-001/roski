import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { encodeAbiParameters, encodeEventTopics, parseAbi } from "viem";
import { openDb } from "../src/db/index.js";
import { migrate } from "../src/db/migrate.js";
import { buildServer } from "../src/api/server.js";
import { syncDirectory, DIRECTORY_EVENTS } from "../src/indexer/directory.js";

let dir: string, db: Database.Database, app: FastifyInstance;
const addr = (c: string) => "0x" + c.repeat(40);
const V = addr("1"), S = addr("2"), T = addr("3"), P = addr("4"), Q = addr("5"), R = addr("6"), U = addr("7"), X = addr("8");
const OWNER = addr("e"), OTHER = addr("f");
const set = (k: string, v: string) =>
  db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(k, v);

/**
 * V passport owner-verified · T passport attested · S passport self-declared · P proposal by someone else ·
 * Q proposal by itself · R revoked passport + proposal · U explorer name only (derived) · X nothing.
 */
function fixture() {
  set("window_start_block", "900"); set("indexed_through", "995"); set("head_block", "1000");
  db.prepare("INSERT INTO blocks(number,hash,parent_hash,timestamp,tx_count,indexed_at) VALUES (995,?,?,1800000000,0,1)")
    .run("0x" + "a".repeat(64), "0x" + "b".repeat(64));
  const ins = db.prepare(`INSERT INTO contracts(address,display_name,name_source,is_verified,origin,tx_count_indexed,updated_at)
                          VALUES (?,?,?,?,'seed_explorer',?,0)`);
  [[V, "VerifiedOne", 1, 80], [S, null, 0, 70], [T, null, 1, 60], [P, "PlainOne", 1, 50], [Q, null, 0, 40],
   [R, null, 0, 30], [U, "UnclaimedOne", 1, 20], [X, null, 0, 10]]
    .forEach(([a, n, v, c]) => ins.run(a, n, n ? "explorer" : "none", v, c));
  const pp = db.prepare(`INSERT INTO passports(address,token_id,owner,name,attested,claimed_at,revoked_at,revocation_count,last_synced_block,owner_verified)
                         VALUES (?,'1',?,?,?,1799990000,?,0,950,?)`);
  pp.run(V, OWNER, "verified-one", 0, null, 1);
  pp.run(T, OWNER, "attested-one", 1, null, 1);
  pp.run(S, OWNER, "declared-one", 0, null, 0);
  pp.run(R, OWNER, null, 0, 1799995000, 0);
  const pr = db.prepare("INSERT INTO proposals(address,label,proposer,proposed_at,block) VALUES (?,?,?,1799999000,960)");
  pr.run(P, "plain-proposal", OTHER);
  pr.run(Q, "self-named", Q);
  pr.run(R, "after-revoke", OTHER);
  pr.run(V, "ignored-proposal", OTHER);   // a passport always wins over a proposal
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "roski-dir-"));
  db = openDb(join(dir, "t.db"));
  migrate(db);
  fixture();
  app = await buildServer({ db, windowHours: 72, logger: false });
});
afterEach(async () => { await app.close(); db.close(); rmSync(dir, { recursive: true, force: true }); });

const get = async (url: string) => { const r = await app.inject({ method: "GET", url }); return { status: r.statusCode, body: r.json() }; };
const byAddr = (items: any[]) => Object.fromEntries(items.map((i) => [i.address, i]));

describe("directory tiers (Nominate Tier)", () => {
  it("maps every state to its tier", async () => {
    const { body } = await get("/api/v1/directory?filter=all&limit=100");
    const m = byAddr(body.data);
    expect([m[T].tier, m[V].tier, m[S].tier, m[Q].tier, m[P].tier, m[R].tier, m[U].tier, m[X].tier])
      .toEqual([3, 2, 1, 1, 0, 0, null, null]);
  });

  it("tier_source precedence is passport > proposal > derived, and every row has the field", async () => {
    const { body } = await get("/api/v1/directory?filter=all&limit=100");
    const m = byAddr(body.data);
    expect(m[V]).toMatchObject({ name: "verified-one", tier_source: "passport" });
    expect(m[P]).toMatchObject({ name: "plain-proposal", tier_source: "proposal", proposer: OTHER });
    expect(m[R]).toMatchObject({ name: "after-revoke", tier_source: "proposal" });
    expect(m[U]).toMatchObject({ name: "UnclaimedOne", tier_source: "derived", tier: null });
    expect(m[X]).toMatchObject({ name: null, tier_source: null, tier: null });
    expect(body.data.every((i: any) => "tier_source" in i && "tier" in i)).toBe(true);
  });

  it("filter=named is the default and returns tiers 0-3 only, sorted by indexed activity", async () => {
    const { body } = await get("/api/v1/directory");
    expect(body.data.map((i: any) => i.address)).toEqual([V, S, T, P, Q, R]);
  });

  it("filter=verified returns owner-verified and attested only", async () => {
    const { body } = await get("/api/v1/directory?filter=verified");
    expect(body.data.map((i: any) => i.address)).toEqual([V, T]);
  });

  it("cursor pages through every row exactly once", async () => {
    const seen: string[] = [];
    let url = "/api/v1/directory?filter=all&limit=3";
    for (let i = 0; i < 5; i++) {
      const { body } = await get(url);
      seen.push(...body.data.map((r: any) => r.address));
      if (!body.meta.cursor) break;
      url = `/api/v1/directory?filter=all&limit=3&cursor=${body.meta.cursor}`;
    }
    expect(seen).toEqual([V, S, T, P, Q, R, U, X]);
  });

  it("rejects a bad filter, limit or cursor with the standard error shape", async () => {
    for (const q of ["filter=everything", "limit=0", "limit=101", "cursor=not-a-cursor"]) {
      const { status, body } = await get(`/api/v1/directory?${q}`);
      expect(status).toBe(400);
      expect(body.data).toBeNull();
      expect(["invalid_query", "invalid_cursor"]).toContain(body.error.code);
    }
  });

  it("summary counts known, named, owner-verified and verified source", async () => {
    const { status, body } = await get("/api/v1/summary");
    expect(status).toBe(200);
    expect(body.data).toEqual({ known: 8, named: 6, owner_verified: 2, verified_source: 4, endorsements_total: 0, endorsers_distinct: 0 });
  });

  it("adds tier and tier_source to /contracts rows and the profile without changing existing fields", async () => {
    const list = (await get("/api/v1/contracts?limit=100")).body.data;
    expect(list.every((i: any) => "tier" in i && "tier_source" in i && "identity_status" in i)).toBe(true);
    expect(byAddr(list)[P]).toMatchObject({ name: "PlainOne", tier: 0, tier_source: "proposal" });   // `name` unchanged
    const prof = (await get(`/api/v1/contracts/${P}`)).body.data;
    expect(prof).toMatchObject({ tier: 0, tier_source: "proposal",
      directory: { name: "plain-proposal", proposer: OTHER, proposal_block: 960 } });
    expect(prof.provenance.name_source).toBe("explorer");
  });
});

describe("directory sync (NameProposed / ProposalWithdrawn)", () => {
  const DIR = addr("d");
  const hex = (n: number) => "0x" + n.toString(16);
  const log = (block: number, logIndex: number, name: "NameProposed" | "ProposalWithdrawn", args: any) => {
    const ev = DIRECTORY_EVENTS.find((e) => e.name === name)!;
    const topics = encodeEventTopics({ abi: [ev], eventName: name, args } as any);
    const data = name === "NameProposed" ? encodeAbiParameters([{ type: "string" }], [args.label]) : "0x";
    return { address: DIR, blockNumber: hex(block), logIndex: hex(logIndex), topics, data };
  };
  const fakeRpc = (logs: any[]) => ({
    async call(method: string) {
      if (method === "eth_blockNumber") return hex(1100);
      if (method === "eth_getLogs") return logs;
      throw new Error(method);
    },
    async batch(calls: any[]) { return calls.map((c) => ({ timestamp: hex(1800000000 + parseInt(c.params[0], 16)) })); },
  });

  it("applies proposals and withdrawals in order, registers unknown contracts, and a replay changes nothing", async () => {
    db.prepare("DELETE FROM proposals").run();
    const NEW = addr("9");
    const logs = [
      log(1001, 0, "NameProposed", { target: P, proposer: OTHER, label: "first" }),
      log(1002, 0, "NameProposed", { target: NEW, proposer: NEW, label: "brand-new" }),
      log(1003, 1, "ProposalWithdrawn", { target: P, by: OTHER }),
      log(1003, 0, "NameProposed", { target: P, proposer: OTHER, label: "second" }),   // logIndex 0 runs before 1
    ];
    const rpc = fakeRpc(logs);
    const r = await syncDirectory(db, rpc as any, { directory: DIR, deployBlock: 1000, confirmations: 12 });
    expect(r.applied).toBe(4);
    const rows = db.prepare("SELECT address,label,proposer FROM proposals ORDER BY address").all();
    expect(rows).toEqual([{ address: NEW, label: "brand-new", proposer: NEW }]);
    expect(db.prepare("SELECT origin FROM contracts WHERE address=?").pluck().get(NEW)).toBe("indexer");
    expect(db.prepare("SELECT value FROM sync_state WHERE key='directory_cursor_block'").pluck().get()).toBe("1088");
    const again = await syncDirectory(db, rpc as any, { directory: DIR, deployBlock: 1000, confirmations: 12 });
    expect(again.applied).toBe(0);
  });

  it("ignores logs from any other contract", async () => {
    const foreign = { ...log(1001, 0, "NameProposed", { target: P, proposer: OTHER, label: "spoof" }), address: addr("c") };
    db.prepare("DELETE FROM proposals").run();
    await syncDirectory(db, fakeRpc([foreign]) as any, { directory: DIR, deployBlock: 1000, confirmations: 12 });
    expect(db.prepare("SELECT count(*) FROM proposals").pluck().get()).toBe(0);
  });
});

// keep the ABI import honest: the events the sync decodes are exactly the contract's
it("DIRECTORY_EVENTS matches RoskiDirectory.sol", () => {
  expect(DIRECTORY_EVENTS).toEqual(parseAbi([
    "event NameProposed(address indexed target, address indexed proposer, string label)",
    "event ProposalWithdrawn(address indexed target, address indexed by)",
  ]));
});
