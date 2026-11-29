import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { openDb } from "../src/db/index.js";
import { migrate } from "../src/db/migrate.js";
import { buildServer } from "../src/api/server.js";

let dir: string, db: Database.Database, app: FastifyInstance, rpcCalls: number;
const addr = (c: string, n = 0) => "0x" + (c.repeat(39) + n.toString(16)).slice(-40);
const B = addr("b"), EMPTY = addr("e"), BIG = addr("9");
const set = (k: string, v: string) =>
  db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(k, v);

function fixture() {
  set("window_start_block", "900"); set("indexed_through", "995"); set("head_block", "1000");
  const ins = db.prepare(`INSERT INTO contracts(address,display_name,name_source,is_verified,origin,tx_count_indexed,creator,creation_block,updated_at)
                          VALUES (?,?,?,?,'indexer',?,?,?,0)`);
  // builder B: three contracts — owner-verified passport, self-declared passport, unnamed (with a proposal)
  ins.run(addr("1"), null, "none", 1, 10, B, 950);
  ins.run(addr("2"), null, "none", 0, 40, B, 920);
  ins.run(addr("3"), "Plain", "explorer", 1, 40, B, 940);
  ins.run(B, null, "none", 0, 0, null, null);   // the builder address itself holds a passport
  const pp = db.prepare(`INSERT INTO passports(address,token_id,owner,name,attested,claimed_at,revoked_at,revocation_count,last_synced_block,owner_verified)
                         VALUES (?,'1',?,?,0,1799990000,NULL,0,950,?)`);
  pp.run(addr("1"), B, "first-one", 1);
  pp.run(addr("2"), B, "second-one", 0);
  pp.run(B, B, "builder-name", 1);
  db.prepare("INSERT INTO proposals(address,label,proposer,proposed_at,block) VALUES (?,?,?,1,960)").run(addr("3"), "just-proposed", addr("f"));
  // builder BIG: 31 contracts, transactions 0..30
  for (let i = 0; i < 31; i++) ins.run(addr("a", i + 1), null, "none", 0, i, BIG, 900 + i);
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "roski-builder-"));
  db = openDb(join(dir, "t.db"));
  migrate(db);
  fixture();
  rpcCalls = 0;
  const rpc = {
    async batch(calls: any[]) {
      return calls.map((c) => {
        rpcCalls++;
        if (c.method !== "eth_getBlockByNumber") throw new Error(c.method);
        return { timestamp: "0x" + (1_790_000_000 + parseInt(c.params[0], 16)).toString(16) };
      });
    },
  };
  app = await buildServer({ db, windowHours: 72, logger: false, rpc: rpc as any });
});
afterEach(async () => { await app.close(); db.close(); rmSync(dir, { recursive: true, force: true }); });

const get = async (url: string) => { const r = await app.inject({ method: "GET", url }); return { status: r.statusCode, body: r.json() }; };

describe("GET /api/v1/builder/:address", () => {
  it("returns counts, display name, first seen and the builder's contracts", async () => {
    const { status, body } = await get(`/api/v1/builder/${B}`);
    expect(status).toBe(200);
    expect(body.error).toBeNull();
    expect(body.data).toMatchObject({
      address: B, display_name: "builder-name", builder_tier: "owner_verified",
      contracts_deployed: 3, source_verified: 2, named: 3, owner_verified: 1, total_transactions: 90,
      first_seen_block: 920, first_seen: new Date((1_790_000_000 + 920) * 1000).toISOString().replace(".000Z", "Z"),
      truncated: false,
    });
    expect(body.data.contracts[0]).toEqual({ address: addr("2"), name: "second-one", tier: "self_declared", source_verified: false,
      transactions: 40, href: `/p/${addr("2")}` });
  });

  it("maps passports to the three tiers; a proposal alone stays unnamed", async () => {
    const tiers = Object.fromEntries((await get(`/api/v1/builder/${B}`)).body.data.contracts.map((c: any) => [c.address, c.tier]));
    expect(tiers).toEqual({ [addr("1")]: "owner_verified", [addr("2")]: "self_declared", [addr("3")]: "unnamed" });
  });

  it("orders by transactions desc, then address asc", async () => {
    const rows = (await get(`/api/v1/builder/${B}`)).body.data.contracts;
    expect(rows.map((c: any) => c.address)).toEqual([addr("2"), addr("3"), addr("1")]);   // 40, 40 (tie → address), 10
  });

  it("returns 200 with zeros for an address that deployed nothing", async () => {
    const { status, body } = await get(`/api/v1/builder/${EMPTY}`);
    expect(status).toBe(200);
    expect(body.data).toMatchObject({ address: EMPTY, display_name: null, builder_tier: "unnamed", contracts_deployed: 0,
      source_verified: 0, named: 0, owner_verified: 0, total_transactions: 0, first_seen_block: null, first_seen: null,
      contracts: [], truncated: false });
    expect(rpcCalls).toBe(0);
  });

  it("caps the list at 30 and sets truncated", async () => {
    const d = (await get(`/api/v1/builder/${BIG}`)).body.data;
    expect(d.contracts_deployed).toBe(31);
    expect(d.contracts).toHaveLength(30);
    expect(d.truncated).toBe(true);
    expect(d.contracts[0].transactions).toBe(30);
    expect(d.contracts.at(-1).transactions).toBe(1);
  });

  it("rejects non-hex and wrong-length addresses with the standard 400 envelope", async () => {
    for (const bad of ["0x" + "z".repeat(40), "0x" + "a".repeat(39), "0x" + "a".repeat(41), "abc"]) {
      const { status, body } = await get(`/api/v1/builder/${bad}`);
      expect(status).toBe(400);
      expect(body).toMatchObject({ data: null, error: { code: "invalid_address" } });
    }
  });

  it("treats uppercase input exactly like lowercase", async () => {
    const lower = (await get(`/api/v1/builder/${B}`)).body.data;
    const upper = (await get(`/api/v1/builder/0x${B.slice(2).toUpperCase()}`)).body.data;
    expect(upper).toEqual(lower);
  });

  it("reads each first-seen block timestamp from chain once, and returns null when the RPC fails", async () => {
    await get(`/api/v1/builder/${B}`);
    await get(`/api/v1/builder/${B}`);
    expect(rpcCalls).toBe(1);
    await app.close();
    app = await buildServer({ db, windowHours: 72, logger: false,
      rpc: { async batch() { throw new Error("node down"); } } as any });
    const d = (await get(`/api/v1/builder/${BIG}`)).body.data;
    expect(d.first_seen_block).toBe(900);
    expect(d.first_seen).toBeNull();
  });

  it("is listed in openapi.json", async () => {
    const doc = (await get("/api/v1/openapi.json")).body;
    expect(doc.paths["/api/v1/builder/{address}"]).toBeDefined();
    expect(doc.components.schemas.Builder.properties.contracts.type).toBe("array");
  });
});
