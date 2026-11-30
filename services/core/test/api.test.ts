import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Database from "better-sqlite3";
import type { FastifyInstance } from "fastify";
import { encodeFunctionResult, parseAbi, toFunctionSelector } from "viem";
import { openDb } from "../src/db/index.js";
import { migrate } from "../src/db/migrate.js";
import { buildServer } from "../src/api/server.js";
import { encodeCursor } from "../src/api/cursor.js";

const PASSPORT_ABI = parseAbi([
  "function resolve(address) view returns (bool claimed, address owner, bytes32 nameHash, bool attested, bool ownerVerified, uint64 claimedAt, bool revoked)",
  "function nameOf(address) view returns (string)",
]);

let dir: string, db: Database.Database, app: FastifyInstance;
const A = "0x" + "a".repeat(40), B = "0x" + "b".repeat(40), C = "0x" + "c".repeat(40), D = "0x" + "d".repeat(40);
const OWNER = "0x" + "e".repeat(40), PASSPORT = "0x" + "9".repeat(40);
const T0 = 1_800_000_000, STEP = 2700;          // 96 blocks x 2700 s = 72 h
const ts = (n: number) => T0 + (n - 900) * STEP;
const set = (k: string, v: string) =>
  db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(k, v);

function fixture() {
  set("window_start_block", "900"); set("indexed_through", "995"); set("head_block", "1000");
  set("seed_status", "complete"); set("seed_contract_count", "4"); set("seed_completed_at", "1799990000"); set("rpc_p95_ms", "537");
  const blk = db.prepare("INSERT INTO blocks(number,hash,parent_hash,timestamp,tx_count,indexed_at) VALUES (?,?,?,?,0,?)");
  for (let n = 900; n <= 995; n++) blk.run(n, "0x" + n.toString(16).padStart(64, "0"), "0x" + (n - 1).toString(16).padStart(64, "0"), ts(n), ts(n) + 1);
  const ins = db.prepare(`INSERT INTO contracts(address,display_name,name_source,is_verified,compiler_version,origin,tx_count_explorer,updated_at,creation_block,creator)
                          VALUES (?,?,?,?,?,?,?,0,?,?)`);
  ins.run(A, "Alpha", "explorer", 1, "v0.8.24", "seed_explorer", 500, 950, OWNER);
  ins.run(B, null, "none", 0, null, "indexer", null, 960, OWNER);
  ins.run(C, "Gamma", "explorer", 0, null, "both", 12, null, null);
  ins.run(D, "Delta", "explorer", 1, null, "seed_explorer", 0, null, null);
  const tx = db.prepare("INSERT INTO txs(hash,block_number,tx_index,from_addr,to_addr,value_wei) VALUES (?,?,?,?,?,?)");
  let h = 0;
  const add = (n: number, to: string) => tx.run("0x" + (++h).toString(16).padStart(64, "0"), n, h, OWNER, to, "1000");
  // A: 2 txs in the oldest 24h, 3 in the middle 24h, 6 in the newest 24h  -> trend up
  [905, 910].forEach((n) => add(n, A)); [935, 940, 945].forEach((n) => add(n, A)); [965, 970, 975, 980, 985, 990].forEach((n) => add(n, A));
  add(995, B);
  db.prepare("UPDATE contracts SET tx_count_indexed=(SELECT count(*) FROM txs WHERE to_addr=contracts.address AND block_number>=900), last_seen_block=(SELECT max(block_number) FROM txs WHERE to_addr=contracts.address)").run();
  const pp = db.prepare(`INSERT INTO passports(address,token_id,owner,name,attested,claimed_at,revoked_at,revocation_count,last_synced_block,owner_verified)
                         VALUES (?,?,?,?,?,?,?,?,?,?)`);
  pp.run(B, BigInt(B).toString(), OWNER, "bravo", 1, ts(960), null, 0, 960, 1);
  pp.run(C, BigInt(C).toString(), OWNER, null, 0, ts(930), ts(970), 0, 970, 0);   // revoked: owner kept
}

/** Fake chain for /resolve's live eth_call. */
function chainRpc(mode: "ok" | "hang" | "error") {
  return {
    async batch(calls: any[]) {
      if (mode === "hang") return new Promise<never>(() => {});
      if (mode === "error") throw new Error("node down");
      return calls.map((c) => {
        const data: string = c.params[0].data;
        if (data.startsWith(toFunctionSelector("resolve(address)")))
          return encodeFunctionResult({ abi: PASSPORT_ABI, functionName: "resolve",
            result: [true, OWNER as `0x${string}`, ("0x" + "1".repeat(64)) as `0x${string}`, true, true, BigInt(ts(960)), false] });
        return encodeFunctionResult({ abi: PASSPORT_ABI, functionName: "nameOf", result: "bravo-live" });
      });
    },
    call: async () => { throw new Error("unused"); },
  };
}

async function start(o: Partial<Parameters<typeof buildServer>[0]> = {}) {
  app = await buildServer({ db, windowHours: 72, passport: null, rpc: null, resolveTimeoutMs: 50, ...o });
}
beforeEach(async () => { dir = mkdtempSync(join(tmpdir(), "roski-api-")); db = openDb(join(dir, "r.db")); migrate(db); fixture(); await start(); });
afterEach(async () => { await app.close(); db.close(); rmSync(dir, { recursive: true, force: true }); });

const get = (url: string, headers: Record<string, string> = {}) => app.inject({ method: "GET", url, headers });
const body = (r: any) => JSON.parse(r.body);

describe("envelope + meta (§10)", () => {
  it("every enveloped response carries meta.indexed_block == sync_state.indexed_through at read time", async () => {
    for (const url of ["/api/v1/contracts", `/api/v1/contracts/${A}`, `/api/v1/contracts/${A}/transactions`, `/api/v1/resolve/${A}`, "/api/v1/stats"]) {
      const r = body(await get(url));
      expect(r.meta).toMatchObject({ source: expect.any(String), indexed_block: 995, stale: false, schema: "v1" });
      expect(r.error).toBeNull();
    }
    set("indexed_through", "996");                     // memoised data must not freeze meta
    expect(body(await get("/api/v1/contracts")).meta.indexed_block).toBe(996);
  });

  it("stale: true on all responses when head − indexed_through > 500", async () => {
    set("head_block", "1600");
    for (const url of ["/api/v1/contracts", `/api/v1/resolve/${A}`, "/api/v1/stats"]) expect(body(await get(url)).meta.stale).toBe(true);
  });

  it("partial: true when gaps exist or the seed is not complete", async () => {
    set("seed_status", "partial");
    expect(body(await get("/api/v1/stats")).meta.partial).toBe(true);
  });
});

describe("GET /api/v1/contracts", () => {
  it("lists with the §10 field set; name = passport name when claimed, else display_name", async () => {
    const r = body(await get("/api/v1/contracts?limit=10"));
    expect(r.data.map((x: any) => x.address)).toEqual([A, B, C, D]);   // activity desc, then address
    expect(r.data[0]).toEqual({ address: A, name: "Alpha", is_verified: true, identity_status: "unclaimed", ownership_verified: false,
      tx_count_indexed: 11, tx_count_explorer: 500, last_active_block: 990, last_active_at: ts(990), origin: "seed_explorer",
      tier: null, tier_source: "derived" });   // directory fields are additive (D-030)
    expect(r.data[1]).toMatchObject({ address: B, name: "bravo", identity_status: "claimed", ownership_verified: true });
    expect(r.data[2]).toMatchObject({ address: C, name: "Gamma", identity_status: "revoked", ownership_verified: false });
    expect(r.meta.cursor).toBeNull();
  });

  it("cursor round-trip: pages of 1 visit every row exactly once (keyset, never offset)", async () => {
    for (const sort of ["activity", "recent", "name", "created"]) {
      const seen: string[] = []; let cursor: string | null = null;
      do {
        const r = body(await get(`/api/v1/contracts?limit=1&sort=${sort}${cursor ? `&cursor=${cursor}` : ""}`));
        seen.push(...r.data.map((x: any) => x.address)); cursor = r.meta.cursor;
      } while (cursor);
      expect(new Set(seen).size, sort).toBe(4);
      expect(seen.length, sort).toBe(4);
    }
  });

  it("sort orders: name puts unnamed last; created puts unknown creation last", async () => {
    expect(body(await get("/api/v1/contracts?sort=name")).data.map((x: any) => x.name)).toEqual(["Alpha", "bravo", "Delta", "Gamma"]);
    expect(body(await get("/api/v1/contracts?sort=created")).data.map((x: any) => x.address)).toEqual([B, A, C, D]);
    expect(body(await get("/api/v1/contracts?sort=recent")).data.map((x: any) => x.address)).toEqual([B, A, C, D]);
  });

  it("filters: q by address prefix or name, verified, identity", async () => {
    expect(body(await get("/api/v1/contracts?q=0xaaaa")).data.map((x: any) => x.address)).toEqual([A]);
    expect(body(await get("/api/v1/contracts?q=delt")).data.map((x: any) => x.address)).toEqual([D]);
    expect(body(await get("/api/v1/contracts?q=brav")).data.map((x: any) => x.address)).toEqual([B]);
    expect(body(await get("/api/v1/contracts?q=%25")).data).toEqual([]);           // LIKE wildcards are escaped
    expect(body(await get("/api/v1/contracts?verified=1")).data.map((x: any) => x.address)).toEqual([A, D]);
    expect(body(await get("/api/v1/contracts?identity=revoked")).data.map((x: any) => x.address)).toEqual([C]);
    expect(body(await get("/api/v1/contracts?identity=unclaimed")).data.map((x: any) => x.address)).toEqual([A, D]);
  });

  it("400 invalid_cursor for a garbage or mismatched cursor; 400 invalid_query for limit=0", async () => {
    let r = await get("/api/v1/contracts?cursor=not-base64-json");
    expect(r.statusCode).toBe(400); expect(body(r).error).toEqual({ code: "invalid_cursor", message: expect.any(String), retryable: false });
    r = await get(`/api/v1/contracts?sort=name&cursor=${encodeCursor({ k: 5, i: A })}`);   // numeric key for a text sort
    expect(r.statusCode).toBe(400); expect(body(r).error.code).toBe("invalid_cursor");
    r = await get("/api/v1/contracts?limit=0");
    expect(r.statusCode).toBe(400); expect(body(r).error.code).toBe("invalid_query");
  });
});

describe("GET /api/v1/contracts/:address", () => {
  it("profile with activity (24h/72h computed, trend), identity, provenance", async () => {
    const r = body(await get(`/api/v1/contracts/${A.toUpperCase().replace("0X", "0x")}`));   // case-insensitive input
    expect(r.data.address).toBe(A);
    expect(r.data.activity).toEqual({ tx_count_indexed: 11, tx_count_24h: 6, tx_count_72h: 11, last_active_at: ts(990),
      trend: { direction: "up", last_24h: 6, prev_24h: 3 }, window_start_block: 900 });
    expect(r.data.identity).toMatchObject({ status: "unclaimed", owner: null, attested: false, revocation_count: 0 });
    expect(r.data.provenance).toMatchObject({ origin: "seed_explorer", name_source: "explorer", compiler_version: "v0.8.24", creator: OWNER, creation_block: 950 });
    const b = body(await get(`/api/v1/contracts/${C}`));
    expect(b.data.identity).toMatchObject({ status: "revoked", owner: OWNER, name: null, revoked_at: ts(970) });
  });

  it("trend is null unless both 24 h windows are inside the indexed range", async () => {
    db.prepare("UPDATE sync_state SET value='950' WHERE key='window_start_block'").run();
    expect(body(await get(`/api/v1/contracts/${A}`)).data.activity.trend).toBeNull();
  });

  it("400 invalid_address, 404 not_found", async () => {
    let r = await get("/api/v1/contracts/0x123");
    expect(r.statusCode).toBe(400); expect(body(r).error.code).toBe("invalid_address");
    r = await get(`/api/v1/contracts/0x${"1".repeat(40)}`);
    expect(r.statusCode).toBe(404); expect(body(r)).toMatchObject({ data: null, error: { code: "not_found" } });
  });
});

describe("GET /api/v1/contracts/:address/transactions", () => {
  it("returns txs newest first with null status + status_note, and paginates by cursor", async () => {
    const r1 = body(await get(`/api/v1/contracts/${A}/transactions?limit=4`));
    expect(r1.data.length).toBe(4);
    expect(r1.data[0]).toEqual({ hash: expect.stringMatching(/^0x/), block_number: 990, tx_index: expect.any(Number), from: OWNER, to: A,
      value_wei: "1000", status: null, timestamp: ts(990), status_note: expect.stringContaining("not fetched") });
    const all: number[] = []; let cursor: string | null = null;
    do { const r = body(await get(`/api/v1/contracts/${A}/transactions?limit=4${cursor ? `&cursor=${cursor}` : ""}`));
         all.push(...r.data.map((t: any) => t.block_number)); cursor = r.meta.cursor; } while (cursor);
    expect(all).toEqual([990, 985, 980, 975, 970, 965, 945, 940, 935, 910, 905]);
  });
});

describe("GET /api/v1/resolve/:address", () => {
  it("unclaimed: 200 with claimed:false, never 404 — even for an address we have never seen", async () => {
    const r = await get(`/api/v1/resolve/0x${"1".repeat(40)}`);
    expect(r.statusCode).toBe(200);
    expect(body(r).data).toMatchObject({ claimed: false, revoked: false, owner: null, token_id: BigInt("0x" + "1".repeat(40)).toString() });
    expect(r.headers["cache-control"]).toBe("no-store");
  });

  it("revoked resolves with the last holder (from cache when no passport is configured)", async () => {
    const r = body(await get(`/api/v1/resolve/${C}`));
    expect(r.data).toMatchObject({ claimed: false, revoked: true, owner: OWNER, name: null });
    expect(r.meta.source).toBe("indexer");
  });

  it("live eth_call when a passport is configured (source: chain)", async () => {
    await app.close(); await start({ passport: PASSPORT, rpc: chainRpc("ok") as any });
    const r = body(await get(`/api/v1/resolve/${B}`));
    expect(r.meta).toMatchObject({ source: "chain", stale: false });
    expect(r.data).toMatchObject({ claimed: true, owner: OWNER, name: "bravo-live", attested: true, owner_verified: true, claimed_at: ts(960), revoked: false });
  });

  it("eth_call timeout or error falls back to the cached passport row with stale: true (§14.6)", async () => {
    for (const mode of ["hang", "error"] as const) {
      await app.close(); await start({ passport: PASSPORT, rpc: chainRpc(mode) as any });
      const t = Date.now();
      const r = body(await get(`/api/v1/resolve/${B}`));
      expect(Date.now() - t).toBeLessThan(2000);
      expect(r.meta).toMatchObject({ source: "cache", stale: true });
      expect(r.data).toMatchObject({ claimed: true, owner: OWNER, name: "bravo" });
    }
  });
});

describe("GET /api/v1/badge/:address(.svg)", () => {
  const E = "0x" + "1e".repeat(20), F = "0x" + "2f".repeat(20);
  const setup = () => {
    const ins = db.prepare("INSERT INTO contracts(address,name_source,origin,updated_at) VALUES (?, 'none', 'indexer', 0) ON CONFLICT(address) DO NOTHING");
    [B, C, E, F].forEach((a) => ins.run(a));
    db.prepare(`INSERT INTO passports(address,token_id,owner,name,attested,claimed_at,revoked_at,revocation_count,last_synced_block,owner_verified)
                VALUES (?,?,?,?,0,1,NULL,0,960,0)`).run(E, BigInt(E).toString(), OWNER, "a-really-long-contract-name-over-limit");
    // a self-proposal is tier 1 and its label is free text: it must come out escaped
    db.prepare("INSERT INTO proposals(address,label,proposer,proposed_at,block) VALUES (?,?,?,1,960)").run(F, `<script>&"x'`, F);
  };
  const badge = async (path: string) => { const r = await get(path); return { r, body: r.body as string }; };

  it("names the tier in the brief's colours, for claimed and unclaimed alike, with the cache header", async () => {
    setup();
    const cases: [string, string, string][] = [
      [B, "bravo · owner-verified", "#1F7A4D"], [E, "a-really-long-contrac… · self-declared", "#94590A"],
      [C, "unnamed", "#6B6B6B"], [A, "unnamed", "#6B6B6B"], ["0x" + "7".repeat(40), "unnamed", "#6B6B6B"],
    ];
    for (const [addr, text, color] of cases) {
      const { r, body } = await badge(`/api/v1/badge/${addr}.svg`);
      expect(r.statusCode).toBe(200);
      expect(r.headers["content-type"]).toMatch(/^image\/svg\+xml/);
      expect(r.headers["cache-control"]).toBe("public, max-age=60, s-maxage=300");
      expect(body.startsWith("<svg")).toBe(true);
      expect(body).toContain(`>${text}</text>`);
      expect(body).toContain(`fill="${color}"`);
      expect(body).toContain(">Roski</text>");
      expect(body).not.toMatch(/gradient|filter|<image/i);       // flat, vector only
    }
  });

  it("escapes user-derived names and answers without the .svg suffix too", async () => {
    setup();
    const { body } = await badge(`/api/v1/badge/${F}`);
    expect(body).toContain("&lt;script&gt;&amp;&quot;x&apos; · self-declared");
    expect(body).not.toContain("<script>");
    expect((await get("/api/v1/badge/0xzz.svg")).statusCode).toBe(400);
  });
});

describe("GET /api/v1/stats, /health, /openapi.json", () => {
  it("stats: every §10 field, counts from our tables", async () => {
    const r = body(await get("/api/v1/stats"));
    expect(r.data).toEqual({ head_block: 1000, indexed_through: 995, lag_blocks: 5, window_start_block: 900, window_blocks: 96, window_hours: 72, chain_id: null,
      contracts_total: 4, contracts_verified: 2, contracts_with_passport: 1, seed_status: "complete", seed_contract_count: 4,
      seed_completed_at: 1799990000, gaps: 0, reorgs_24h: 0, rpc_p95_ms: 537, last_sync: new Date((ts(995) + 1) * 1000).toISOString() });
  });

  it("stats: chain_id is the value the indexer confirmed with eth_chainId (null before the first boot)", async () => {
    set("chain_id", "1990");
    expect(body(await get("/api/v1/stats")).data.chain_id).toBe(1990);
  });

  it("health: 200 ok without envelope; 503 when the indexer is >500 behind or never ran", async () => {
    let r = await get("/api/v1/health");
    expect(r.statusCode).toBe(200); expect(body(r)).toEqual({ status: "ok", lag_blocks: 5 });
    set("head_block", "2000");
    r = await get("/api/v1/health");
    expect(r.statusCode).toBe(503); expect(body(r)).toEqual({ status: "degraded", lag_blocks: 1005 });
    db.prepare("DELETE FROM sync_state WHERE key='indexed_through'").run();
    expect((await get("/api/v1/health")).statusCode).toBe(503);
  });

  it("503 indexer_unavailable on data routes before the indexer has committed anything", async () => {
    db.prepare("DELETE FROM sync_state WHERE key='indexed_through'").run();
    const r = await get("/api/v1/contracts");
    expect(r.statusCode).toBe(503); expect(body(r).error).toMatchObject({ code: "indexer_unavailable", retryable: true });
  });

  it("openapi.json lists all 15 routes, generated from the Zod schemas", async () => {
    const r = await get("/api/v1/openapi.json");
    expect(r.statusCode).toBe(200);
    const doc = body(r);
    expect(doc.openapi).toMatch(/^3\./);
    expect(Object.keys(doc.paths).sort()).toEqual([
      "/api/v1/atlas", "/api/v1/badge/{address}.svg", "/api/v1/builder/{address}", "/api/v1/check/{address}", "/api/v1/contracts", "/api/v1/contracts/{address}", "/api/v1/contracts/{address}/transactions",
      "/api/v1/directory", "/api/v1/endorsements/{address}", "/api/v1/health", "/api/v1/leaderboard", "/api/v1/openapi.json", "/api/v1/resolve/{address}", "/api/v1/stats", "/api/v1/summary"]);
    expect(doc.components.schemas.Resolve.properties.claimed.type).toBe("boolean");
    expect(r.headers["cache-control"]).toBe("public, max-age=3600");
  });
});

describe("security (§10, §14)", () => {
  it("rate limit: burst 20 then 429 rate_limited with Retry-After and X-RateLimit-Remaining", async () => {
    let last: any;
    for (let i = 0; i < 20; i++) { last = await get("/api/v1/health"); expect(last.statusCode).toBe(200); }
    expect(last.headers["x-ratelimit-remaining"]).toBe("0");
    const r = await get("/api/v1/health");
    expect(r.statusCode).toBe(429);
    expect(Number(r.headers["retry-after"])).toBeGreaterThanOrEqual(1);
    expect(body(r).error).toMatchObject({ code: "rate_limited", retryable: true });
  });

  it("forged x-forwarded-for prefixes from one socket share a bucket (trustProxy: 1)", async () => {
    // Railway appends the real client IP; the caller controls everything to its left.
    for (let i = 0; i < 20; i++) expect((await get("/api/v1/health", { "x-forwarded-for": `10.0.0.${i}, 203.0.113.7` })).statusCode).toBe(200);
    expect((await get("/api/v1/health", { "x-forwarded-for": "1.2.3.4, 203.0.113.7" })).statusCode).toBe(429);
    // a genuinely different client (different appended hop) has its own bucket
    expect((await get("/api/v1/health", { "x-forwarded-for": "203.0.113.8" })).statusCode).toBe(200);
  });

  it("without x-forwarded-for, a direct client is keyed by its socket address", async () => {
    for (let i = 0; i < 20; i++) await get("/api/v1/health");
    expect((await get("/api/v1/health")).statusCode).toBe(429);                         // socket 127.0.0.1 exhausted
    expect((await get("/api/v1/health", { "x-forwarded-for": "198.51.100.1" })).statusCode).toBe(200); // proxied client: own bucket
  });

  it("server-to-server: the web app's internal token bypasses the per-IP bucket; a wrong token does not (D-020)", async () => {
    await app.close(); await start({ internalToken: "s3cret-token-for-tests" });
    for (let i = 0; i < 30; i++)
      expect((await get("/api/v1/health", { "x-roski-internal": "s3cret-token-for-tests" })).statusCode).toBe(200);
    for (let i = 0; i < 20; i++) await get("/api/v1/health", { "x-roski-internal": "wrong-token-of-same-size" });
    expect((await get("/api/v1/health", { "x-roski-internal": "wrong-token-of-same-size" })).statusCode).toBe(429);
    expect((await get("/api/v1/health", { "x-roski-internal": "s3cret-token-for-tests" })).statusCode).toBe(200);
  });

  it("no internal token configured: the header grants nothing", async () => {
    for (let i = 0; i < 20; i++) await get("/api/v1/health", { "x-roski-internal": "" });
    expect((await get("/api/v1/health", { "x-roski-internal": "" })).statusCode).toBe(429);
  });

  it("CORS allowlist incl. vercel previews, credentials off; body limit 64 KB", async () => {
    const ok = await get("/api/v1/stats", { origin: "https://roski-git-main.vercel.app" });
    expect(ok.headers["access-control-allow-origin"]).toBe("https://roski-git-main.vercel.app");
    expect(ok.headers["access-control-allow-credentials"]).toBeUndefined();
    const bad = await get("/api/v1/stats", { origin: "https://evil.example" });
    expect(bad.headers["access-control-allow-origin"]).toBeUndefined();
    expect(app.initialConfig.bodyLimit).toBe(65536);
  });
});

describe("GET /api/v1/check/:address (v3 P7)", () => {
  const addPassport = (addr: string, name: string, ownerVerified: number) =>
    db.prepare(`INSERT INTO passports(address,token_id,owner,name,attested,claimed_at,revoked_at,revocation_count,last_synced_block,owner_verified)
                VALUES (?,?,?,?,0,?,NULL,0,990,?)`).run(addr, BigInt(addr).toString(), OWNER, name, ts(990), ownerVerified);

  it("claimed + owner-verified, warned about a live look-alike held by another address", async () => {
    addPassport(D, "brav0", 0);
    const r = body(await get(`/api/v1/check/${B.toUpperCase().replace("0X", "0x")}`));
    expect(r.error).toBeNull();
    expect(r.data).toEqual({ address: B, verdict: "claimed", name: "bravo", attestation: "owner-verified",
      warnings: [{ kind: "lookalike", of: "brav0", address: D, distance: 0 }], indexed_block: 995 });
    expect(r.meta.indexed_block).toBe(995);
  });

  it("the look-alike side gets digit_swap and self-declared", async () => {
    addPassport(D, "brav0", 0);
    const r = body(await get(`/api/v1/check/${D}`));
    expect(r.data).toMatchObject({ verdict: "claimed", name: "brav0", attestation: "self-declared",
      warnings: [{ kind: "digit_swap", of: "bravo", address: B }] });
  });

  it("revoked and unknown addresses: no name, no attestation, no warnings", async () => {
    addPassport(D, "brav0", 0);
    expect(body(await get(`/api/v1/check/${C}`)).data).toEqual({ address: C, verdict: "revoked", name: null,
      attestation: "none", warnings: [], indexed_block: 995 });
    expect(body(await get(`/api/v1/check/${A}`)).data).toEqual({ address: A, verdict: "none", name: null,
      attestation: "none", warnings: [], indexed_block: 995 });
  });

  it("revoked names are not 'live': they never produce a warning", async () => {
    db.prepare("UPDATE passports SET name='charlie' WHERE address=?").run(C);     // revoked row keeps a name
    addPassport(D, "charl1e", 0);                                                 // resembles only the revoked name
    expect(body(await get(`/api/v1/check/${D}`)).data.warnings).toEqual([]);
    db.prepare("UPDATE passports SET revoked_at=NULL WHERE address=?").run(C);    // control: live again -> warns
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 2_001);
    expect(body(await get(`/api/v1/check/${D}`)).data.warnings).toEqual([{ kind: "lookalike", of: "charlie", address: C, distance: 1 }]);
    vi.restoreAllMocks();
  });

  it("2 s memo per address for warnings; indexed_block stays fresh", async () => {
    expect(body(await get(`/api/v1/check/${B}`)).data.warnings).toEqual([]);
    addPassport(D, "brav0", 0);
    set("indexed_through", "996");
    const r = body(await get(`/api/v1/check/${B}`));
    expect(r.data.warnings).toEqual([]);                               // memoised
    expect(r.data.indexed_block).toBe(996);                            // not memoised
    const t = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(t + 2_001);
    expect(body(await get(`/api/v1/check/${B}`)).data.warnings).toHaveLength(1);
    vi.restoreAllMocks();
  });

  it("400 on a bad address; listed in OpenAPI", async () => {
    expect((await get("/api/v1/check/0x12")).statusCode).toBe(400);
    const doc = body(await get("/api/v1/openapi.json"));
    expect(doc.paths["/api/v1/check/{address}"].get.responses[200]).toBeTruthy();
    expect(doc.components.schemas.Check).toBeTruthy();
  });
});
