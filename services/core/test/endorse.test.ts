import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { encodeAbiParameters, encodeEventTopics, parseAbi } from "viem";
import { DirectoryItem, Endorsements, LeaderboardRow, Summary } from "@roski/shared";
import { openDb } from "../src/db/index.js";
import { migrate } from "../src/db/migrate.js";
import { buildServer } from "../src/api/server.js";
import { syncEndorse, ENDORSE_EVENTS } from "../src/indexer/endorse.js";
import { buildOpenApi } from "../src/api/routes/openapi.js";

let dir: string, db: Database.Database, app: FastifyInstance;
const addr = (c: string) => "0x" + c.repeat(40);
const END = addr("d");                                   // RoskiEndorse
const A = addr("a"), B = addr("b"), C = addr("c");       // contracts in the registry
const ACTIVE = addr("1"), DEPLOYER = addr("2"), FRESH = addr("3"), ONLY_ENDORSE = addr("4");
const hex = (n: number) => "0x" + n.toString(16);
const set = (k: string, v: string) =>
  db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(k, v);

function fixture() {
  set("window_start_block", "900"); set("indexed_through", "1095"); set("head_block", "1100");
  db.prepare("INSERT INTO blocks(number,hash,parent_hash,timestamp,tx_count,indexed_at) VALUES (1000,?,?,1800000000,0,1)")
    .run("0x" + "a".repeat(64), "0x" + "b".repeat(64));
  const ins = db.prepare(`INSERT INTO contracts(address,display_name,name_source,is_verified,origin,tx_count_indexed,updated_at)
                          VALUES (?,?,?,?,'seed_explorer',?,0)`);
  [[A, "Alpha", 1, 30], [B, "Beta", 0, 20], [C, null, 0, 10], [END, "RoskiEndorse", 1, 5]].forEach(([a, n, v, c]) => ins.run(a, n, n ? "explorer" : "none", v, c));
  const tx = db.prepare("INSERT INTO txs(hash,block_number,tx_index,from_addr,to_addr,created_contract) VALUES (?,1000,?,?,?,?)");
  tx.run("0x" + "1".repeat(64), 0, ACTIVE, B, null);          // ACTIVE called a registry contract
  tx.run("0x" + "2".repeat(64), 1, DEPLOYER, null, C);        // DEPLOYER created one
  tx.run("0x" + "3".repeat(64), 2, ONLY_ENDORSE, END, null);  // ONLY_ENDORSE only ever called RoskiEndorse: not weighted
}

const log = (block: number, logIndex: number, name: "Endorsed" | "EndorsementRevoked", target: string, endorser: string, newCount: number) => {
  const ev = ENDORSE_EVENTS.find((e) => e.name === name)!;
  return { address: END, blockNumber: hex(block), logIndex: hex(logIndex), transactionHash: "0x" + (block * 10 + logIndex).toString(16).padStart(64, "0"),
    topics: encodeEventTopics({ abi: [ev], eventName: name, args: { target, endorser } } as any),
    data: encodeAbiParameters([{ type: "uint256" }], [BigInt(newCount)]) };
};
/** Honours the RPC's limits as the sync must use them: one address, one topic per eth_getLogs. */
const fakeRpc = (logs: any[], seen: any[] = []) => ({
  async call(method: string, params: any[]) {
    if (method === "eth_blockNumber") return hex(1100);
    if (method === "eth_getLogs") {
      const f = params[0]; seen.push(f);
      if (typeof f.address !== "string" || f.topics.length !== 1 || typeof f.topics[0] !== "string") throw new Error("one address, one topic");
      return logs.filter((l) => l.topics[0] === f.topics[0] && parseInt(l.blockNumber, 16) >= parseInt(f.fromBlock, 16) && parseInt(l.blockNumber, 16) <= parseInt(f.toBlock, 16));
    }
    throw new Error(method);
  },
  async batch(calls: any[]) { return calls.map((c) => ({ timestamp: hex(1800000000 + parseInt(c.params[0], 16)) })); },
});
const sync = (logs: any[], seen?: any[]) => syncEndorse(db, fakeRpc(logs, seen) as any, { endorse: END, deployBlock: 1000, confirmations: 12 });

const LOGS = [
  log(1001, 0, "Endorsed", A, ACTIVE, 1),
  log(1001, 1, "Endorsed", A, DEPLOYER, 2),
  log(1002, 0, "Endorsed", A, FRESH, 3),
  log(1002, 1, "Endorsed", A, ONLY_ENDORSE, 4),
  log(1003, 0, "Endorsed", B, FRESH, 1),
  log(1004, 0, "EndorsementRevoked", B, FRESH, 0),
  log(1005, 0, "Endorsed", B, ACTIVE, 1),
];

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "roski-end-"));
  db = openDb(join(dir, "t.db"));
  migrate(db);
  fixture();
  app = await buildServer({ db, windowHours: 72, logger: false });
});
afterEach(async () => { await app.close(); db.close(); rmSync(dir, { recursive: true, force: true }); });
const get = async (url: string) => { const r = await app.inject({ method: "GET", url }); return { status: r.statusCode, body: r.json() }; };

describe("endorse sync (Endorsed / EndorsementRevoked)", () => {
  it("applies events in order with one address and one topic per getLogs, and a replay changes nothing", async () => {
    const seen: any[] = [];
    const r = await sync(LOGS, seen);
    expect(r.applied).toBe(7);
    expect(seen.every((f) => f.address === END && f.topics.length === 1)).toBe(true);
    expect(seen.every((f) => parseInt(f.toBlock, 16) - parseInt(f.fromBlock, 16) < 10_000)).toBe(true);   // QIE: max distance 10,000
    const rows = db.prepare("SELECT target, endorser, active, block FROM endorsements ORDER BY target, endorser").all();
    expect(rows).toEqual([
      { target: A, endorser: ACTIVE, active: 1, block: 1001 }, { target: A, endorser: DEPLOYER, active: 1, block: 1001 },
      { target: A, endorser: FRESH, active: 1, block: 1002 }, { target: A, endorser: ONLY_ENDORSE, active: 1, block: 1002 },
      { target: B, endorser: ACTIVE, active: 1, block: 1005 }, { target: B, endorser: FRESH, active: 0, block: 1004 },
    ]);
    expect(db.prepare("SELECT tx FROM endorsements WHERE target=? AND endorser=?").pluck().get(B, FRESH)).toMatch(/^0x[0-9a-f]{64}$/);
    expect(db.prepare("SELECT value FROM sync_state WHERE key='endorse_cursor_block'").pluck().get()).toBe("1088");
    expect((await sync(LOGS)).applied).toBe(0);
  });

  it("re-endorse after revoke is active again; endorsing an unknown contract registers it", async () => {
    const NEW = addr("9");
    await sync([log(1001, 0, "Endorsed", NEW, ACTIVE, 1), log(1002, 0, "EndorsementRevoked", NEW, ACTIVE, 0), log(1003, 0, "Endorsed", NEW, ACTIVE, 1)]);
    expect(db.prepare("SELECT active, block FROM endorsements WHERE target=?").get(NEW)).toEqual({ active: 1, block: 1003 });
    expect(db.prepare("SELECT origin FROM contracts WHERE address=?").pluck().get(NEW)).toBe("indexer");
  });

  it("ignores logs from any other contract", async () => {
    await sync([{ ...log(1001, 0, "Endorsed", A, ACTIVE, 1), address: addr("e") }]);
    expect(db.prepare("SELECT count(*) FROM endorsements").pluck().get()).toBe(0);
  });
});

describe("endorsement API", () => {
  beforeEach(async () => { await sync(LOGS); });

  it("/endorsements/:address: count, weighted (endorsers with their own registry activity), active endorsers only", async () => {
    const { status, body } = await get(`/api/v1/endorsements/${A.toUpperCase().replace("0X", "0x")}`);
    expect(status).toBe(200);
    const d = Endorsements.parse(body.data);
    expect(d).toMatchObject({ address: A, count: 4, weighted: 2 });
    expect(Object.fromEntries(d.endorsers.map((e) => [e.address, e.weighted])))
      .toEqual({ [ACTIVE]: true, [DEPLOYER]: true, [FRESH]: false, [ONLY_ENDORSE]: false });
    const b = (await get(`/api/v1/endorsements/${B}`)).body.data;
    expect(b).toMatchObject({ count: 1, weighted: 1 });
    expect(b.endorsers.map((e: any) => e.address)).toEqual([ACTIVE]);
  });

  it("/endorsements/:address answers 200 with zeros for a contract nobody endorsed, 400 for a bad address", async () => {
    expect((await get(`/api/v1/endorsements/${C}`)).body.data).toEqual({ address: C, count: 0, weighted: 0, endorsers: [] });
    expect((await get("/api/v1/endorsements/0x123")).status).toBe(400);
  });

  it("/leaderboard sorts by weighted, then count, and honours limit", async () => {
    const { status, body } = await get("/api/v1/leaderboard?limit=50");
    expect(status).toBe(200);
    const rows = body.data.map((r: any) => LeaderboardRow.parse(r));
    expect(rows.map((r: any) => [r.address, r.endorsements_weighted, r.endorsements])).toEqual([[A, 2, 4], [B, 1, 1]]);
    expect(rows[0]).toMatchObject({ rank: 1, name: "Alpha", last_endorsed_at: 1800001002 });
    expect((await get("/api/v1/leaderboard?limit=1")).body.data).toHaveLength(1);
    expect((await get("/api/v1/leaderboard?limit=0")).status).toBe(400);
  });

  it("/directory rows carry endorsements and endorsements_weighted; /summary adds totals and keeps its counts", async () => {
    const dirRows = (await get("/api/v1/directory?filter=all&limit=100")).body.data.map((r: any) => DirectoryItem.parse(r));
    const m = Object.fromEntries(dirRows.map((r: any) => [r.address, r]));
    expect([m[A].endorsements, m[A].endorsements_weighted, m[C].endorsements, m[C].endorsements_weighted]).toEqual([4, 2, 0, 0]);
    const s = Summary.parse((await get("/api/v1/summary")).body.data);
    expect(s).toMatchObject({ known: 4, endorsements_total: 5, endorsers_distinct: 4 });
  });

  it("/directory?filter=endorsed lists endorsed contracts only, by weighted then total, without a cursor", async () => {
    const { status, body } = await get("/api/v1/directory?filter=endorsed&limit=50");
    expect(status).toBe(200);
    expect(body.data.map((r: any) => [r.address, r.endorsements_weighted, r.endorsements])).toEqual([[A, 2, 4], [B, 1, 1]]);
    expect(body.meta.cursor).toBeNull();
  });

  it("OpenAPI documents both new routes", () => {
    const doc = buildOpenApi();
    expect(Object.keys(doc.paths)).toEqual(expect.arrayContaining(["/api/v1/endorsements/{address}", "/api/v1/leaderboard"]));
    expect(Object.keys(doc.components.schemas)).toEqual(expect.arrayContaining(["Endorsements", "LeaderboardRow"]));
  });
});

it("ENDORSE_EVENTS matches RoskiEndorse.sol", () => {
  expect(ENDORSE_EVENTS).toEqual(parseAbi([
    "event Endorsed(address indexed target, address indexed endorser, uint256 newCount)",
    "event EndorsementRevoked(address indexed target, address indexed endorser, uint256 newCount)",
  ]));
});
