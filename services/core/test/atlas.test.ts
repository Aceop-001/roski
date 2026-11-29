import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { openDb } from "../src/db/index.js";
import { migrate } from "../src/db/migrate.js";
import { buildServer } from "../src/api/server.js";

let dir: string, db: Database.Database, app: FastifyInstance;
const a = (c: string) => "0x" + c.repeat(40);
const C1 = a("1"), C2 = a("2"), C3 = a("3"), FACTORY = a("4");   // contracts
const W1 = a("a"), W2 = a("b"), DEPLOYER = a("d");               // wallets
const set = (k: string, v: string) =>
  db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(k, v);

function fixture() {
  set("window_start_block", "900"); set("indexed_through", "995"); set("head_block", "1000");
  const blk = db.prepare("INSERT INTO blocks(number,hash,parent_hash,timestamp,tx_count,indexed_at) VALUES (?,?,?,?,0,1)");
  for (const n of [850, 950, 960]) blk.run(n, "0x" + n.toString(16).padStart(64, "0"), "0x" + (n - 1).toString(16).padStart(64, "0"), 1_800_000_000 + n);
  const ins = db.prepare(`INSERT INTO contracts(address,display_name,name_source,is_verified,origin,tx_count_indexed,creator,updated_at)
                          VALUES (?,?,?,?,'indexer',?,?,0)`);
  ins.run(C1, "One", "explorer", 1, 3, DEPLOYER);
  ins.run(C2, null, "none", 0, 1, FACTORY);        // deployed by a contract: the creator stays a contract node
  ins.run(C3, null, "none", 0, 0, null);           // isolated: no calls, no known deployer
  ins.run(FACTORY, "Factory", "explorer", 1, 0, DEPLOYER);
  db.prepare(`INSERT INTO passports(address,token_id,owner,name,attested,claimed_at,revoked_at,revocation_count,last_synced_block,owner_verified)
              VALUES (?,'1',?,'one-named',0,1,NULL,0,950,1)`).run(C1, DEPLOYER);
  const tx = db.prepare("INSERT INTO txs(hash,block_number,tx_index,from_addr,to_addr,value_wei) VALUES (?,?,?,?,?,'0')");
  let h = 0;
  const add = (n: number, from: string, to: string | null) => tx.run("0x" + (++h).toString(16).padStart(64, "0"), n, h, from, to, );
  add(950, W1, C1); add(950, W1, C1); add(960, W1, C2); add(960, W2, C1);
  add(850, W2, C2);                                 // before the window: not a relationship
  add(960, W2, a("9"));                             // to an address that is not a contract: ignored
  add(960, W2, null);                               // a deployment tx: ignored
}

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "roski-atlas-"));
  db = openDb(join(dir, "t.db"));
  migrate(db);
  fixture();
  app = await buildServer({ db, windowHours: 72, logger: false });
});
afterEach(async () => { await app.close(); db.close(); rmSync(dir, { recursive: true, force: true }); });

const atlas = async () => (await app.inject({ method: "GET", url: "/api/v1/atlas" })).json();
const byId = (nodes: any[]) => Object.fromEntries(nodes.map((n) => [n.id, n]));

describe("GET /api/v1/atlas", () => {
  it("returns every contract and every wallet that called or deployed one, each once", async () => {
    const { data } = await atlas();
    const n = byId(data.nodes);
    expect(Object.keys(n).sort()).toEqual([C1, C2, C3, FACTORY, W1, W2, DEPLOYER].sort());
    expect([n[C1].kind, n[FACTORY].kind, n[W1].kind, n[DEPLOYER].kind]).toEqual(["contract", "contract", "wallet", "wallet"]);
  });

  it("aggregates calls inside the window into one weighted link per wallet and contract", async () => {
    const calls = (await atlas()).data.links.filter((l: any) => l.kind === "call");
    expect(calls).toEqual(expect.arrayContaining([
      { source: W1, target: C1, kind: "call", count: 2 },
      { source: W1, target: C2, kind: "call", count: 1 },
      { source: W2, target: C1, kind: "call", count: 1 },
    ]));
    expect(calls).toHaveLength(3);                  // the pre-window call, the non-contract target and the null target are absent
  });

  it("adds a deploy link from every known creator, including a contract that deploys contracts", async () => {
    const deploys = (await atlas()).data.links.filter((l: any) => l.kind === "deploy");
    expect(deploys).toEqual(expect.arrayContaining([
      { source: DEPLOYER, target: C1, kind: "deploy", count: 1 },
      { source: FACTORY, target: C2, kind: "deploy", count: 1 },
      { source: DEPLOYER, target: FACTORY, kind: "deploy", count: 1 },
    ]));
    expect(deploys).toHaveLength(3);
  });

  it("carries name, tier, source and activity on contracts, and calls sent and contracts deployed on wallets", async () => {
    const n = byId((await atlas()).data.nodes);
    expect(n[C1]).toEqual({ id: C1, kind: "contract", name: "one-named", tier: 2, tier_source: "passport", verified: true, tx: 3, deployed: 0 });
    expect(n[C3]).toMatchObject({ name: null, tier: null, tier_source: null, verified: false, tx: 0 });
    expect(n[W1]).toEqual({ id: W1, kind: "wallet", name: null, tier: null, tier_source: null, verified: false, tx: 3, deployed: 0 });
    expect(n[DEPLOYER]).toMatchObject({ kind: "wallet", tx: 0, deployed: 2 });
  });

  it("states its scope: window, indexed block and totals", async () => {
    const { data, meta } = await atlas();
    expect(data.window).toEqual({ start_block: 900, end_block: 995, hours: 72 });
    expect(data.totals).toEqual({ contracts: 4, wallets: 3, call_links: 3, deploy_links: 3, calls: 4 });
    expect(meta.indexed_block).toBe(995);
  });

  it("is listed in openapi.json", async () => {
    const doc = (await app.inject({ method: "GET", url: "/api/v1/openapi.json" })).json();
    expect(doc.paths["/api/v1/atlas"]).toBeDefined();
    expect(doc.components.schemas.Atlas.properties.links.type).toBe("array");
  });
});
