import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Database from "better-sqlite3";
import { openDb } from "../src/db/index.js";
import { migrate } from "../src/db/migrate.js";
import { seedAddresses, type PageFetcher } from "../src/seed/addresses.js";
import { enrichVerified } from "../src/seed/contracts.js";

let dir: string;
let db: Database.Database;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "roski-seed-")); db = openDb(join(dir, "r.db")); migrate(db); });
afterEach(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });

const row = (n: number, isContract: boolean, extra: Record<string, unknown> = {}) =>
  ({ hash: "0x" + n.toString(16).padStart(40, "0").replace(/a/g, "A"), is_contract: isContract, is_verified: false,
     name: null, transaction_count: String(n), ...extra });

/** 3 pages: page1 -> cursor c1 -> page2 -> cursor c2 -> page3 -> end. */
function pages(): Record<string, { items: any[]; next_page_params: any }> {
  return {
    start: { items: [row(0xa1, true, { name: "Wrapped QIE" }), row(2, false)], next_page_params: { hash: "c1", items_count: 50 } },
    c1:    { items: [row(3, true, { is_verified: true }), row(4, false)], next_page_params: { hash: "c2", items_count: 100 } },
    c2:    { items: [row(5, true)], next_page_params: null },
  };
}
const key = (p: any) => (p ? p.hash : "start");
function fetcherFrom(book = pages(), failOn: Record<string, number> = {}): PageFetcher & { calls: string[] } {
  const calls: string[] = [];
  const f = (async (params: any) => {
    const k = key(params); calls.push(k);
    if ((failOn[k] ?? 0) > 0) { failOn[k]--; throw new Error(`boom ${k}`); }
    return book[k];
  }) as PageFetcher & { calls: string[] };
  f.calls = calls;
  return f;
}
const state = (k: string) => db.prepare("SELECT value FROM sync_state WHERE key=?").pluck().get(k) as string | undefined;
const opts = { now: () => 1_800_000_000, sleep: async () => {}, log: () => {} };

describe("seedAddresses (§8)", () => {
  it("walks every page via next_page_params and stores only contracts, lowercased", async () => {
    const f = fetcherFrom();
    const r = await seedAddresses(db, f, opts);
    expect(f.calls).toEqual(["start", "c1", "c2"]);
    expect(r).toEqual({ status: "complete", pages: 3, contracts: 3 });
    const rows = db.prepare("SELECT address,origin,is_verified,display_name,name_source,tx_count_explorer,seeded_at FROM contracts ORDER BY address").all();
    expect(rows).toEqual([
      { address: "0x" + "3".padStart(40, "0"), origin: "seed_explorer", is_verified: 1, display_name: null, name_source: "none", tx_count_explorer: 3, seeded_at: 1_800_000_000 },
      { address: "0x" + "5".padStart(40, "0"), origin: "seed_explorer", is_verified: 0, display_name: null, name_source: "none", tx_count_explorer: 5, seeded_at: 1_800_000_000 },
      { address: "0x" + "a1".padStart(40, "0"), origin: "seed_explorer", is_verified: 0, display_name: "Wrapped QIE", name_source: "explorer", tx_count_explorer: 161, seeded_at: 1_800_000_000 },
    ]);
    expect(state("seed_status")).toBe("complete");
    expect(state("seed_contract_count")).toBe("3");
    expect(state("seed_completed_at")).toBe("1800000000");
  });

  it("persists the cursor with each page and resumes from it", async () => {
    // fail page c2 six times (the default limit) -> failed, cursor points at c2, pages 1-2 committed
    const r1 = await seedAddresses(db, fetcherFrom(pages(), { c2: 6 }), opts);
    expect(r1.status).toBe("failed");
    expect(state("seed_status")).toBe("failed");
    expect(JSON.parse(state("seed_cursor")!)).toEqual({ hash: "c2", items_count: 100 });
    expect(db.prepare("SELECT count(*) FROM contracts").pluck().get()).toBe(2);
    // resume: starts at c2, not at the beginning
    const f = fetcherFrom();
    const r2 = await seedAddresses(db, f, opts);
    expect(f.calls).toEqual(["c2"]);
    expect(r2).toEqual({ status: "complete", pages: 1, contracts: 3 });
  });

  it("retries a page: fewer than 6 consecutive failures still completes", async () => {
    const r = await seedAddresses(db, fetcherFrom(pages(), { c1: 2 }), opts);
    expect(r.status).toBe("complete");
  });

  it("rides out a ~30 s explorer outage: 5 failures back off 1,2,4,8,16 s, then the page succeeds (mainnet push T1)", async () => {
    const slept: number[] = [];
    const r = await seedAddresses(db, fetcherFrom(pages(), { c1: 5 }), { ...opts, sleep: async (ms: number) => { slept.push(ms); } });
    expect(r.status).toBe("complete");
    expect(slept).toEqual([1000, 2000, 4000, 8000, 16000]);
  });

  it("cursor and rows commit atomically: a DB error on a page leaves neither", async () => {
    const book = pages();
    book.c1.items.push({ hash: "0xnot-an-address", is_contract: true, is_verified: false, name: null, transaction_count: "1" });
    const r = await seedAddresses(db, fetcherFrom(book), opts);
    expect(r.status).toBe("failed");
    expect(JSON.parse(state("seed_cursor")!)).toEqual({ hash: "c1", items_count: 50 }); // still points at c1
    expect(db.prepare("SELECT count(*) FROM contracts").pluck().get()).toBe(1);        // only page 1's contract
  });

  it("re-running after completion is idempotent and keeps indexer-origin rows as 'both'", async () => {
    await seedAddresses(db, fetcherFrom(), opts);
    db.prepare("UPDATE contracts SET origin='indexer' WHERE address=?").run("0x" + "5".padStart(40, "0"));
    db.prepare("DELETE FROM sync_state WHERE key='seed_cursor'").run();
    await seedAddresses(db, fetcherFrom(), opts);
    expect(db.prepare("SELECT count(*) FROM contracts").pluck().get()).toBe(3);
    expect(db.prepare("SELECT origin FROM contracts WHERE address=?").pluck().get("0x" + "5".padStart(40, "0"))).toBe("both");
  });

  it("does not overwrite a passport-sourced name with the explorer's", async () => {
    await seedAddresses(db, fetcherFrom(), opts);
    db.prepare("UPDATE contracts SET display_name='mine', name_source='passport' WHERE address=?").run("0x" + "a1".padStart(40, "0"));
    db.prepare("DELETE FROM sync_state WHERE key='seed_cursor'").run();
    await seedAddresses(db, fetcherFrom(), opts);
    expect(db.prepare("SELECT display_name,name_source FROM contracts WHERE address=?").get("0x" + "a1".padStart(40, "0")))
      .toEqual({ display_name: "mine", name_source: "passport" });
  });
});

describe("enrichVerified (§8 second pass)", () => {
  it("fills compiler_version, verified_at, is_proxy only where null", async () => {
    await seedAddresses(db, fetcherFrom(), opts);
    const A3 = "0x" + "3".padStart(40, "0"), A5 = "0x" + "5".padStart(40, "0");
    db.prepare("UPDATE contracts SET compiler_version='keep-me' WHERE address=?").run(A5);
    const sc = {
      start: { items: [
        { address: { hash: A3.toUpperCase().replace("0X", "0x"), proxy_type: "eip1967" }, compiler_version: "v0.8.24+commit.e11b9ed9", verified_at: "2026-01-02T03:04:05.000000Z" },
        { address: { hash: A5, proxy_type: null }, compiler_version: "v0.8.20", verified_at: "2026-01-01T00:00:00Z" },
        { address: { hash: "0x" + "9".padStart(40, "0"), proxy_type: null }, compiler_version: "v0.8.1", verified_at: null },
      ], next_page_params: null },
    };
    const r = await enrichVerified(db, fetcherFrom(sc as any), opts);
    expect(r).toEqual({ pages: 1, rows: 3, updated: 2, inserted: 1 });
    expect(db.prepare("SELECT compiler_version,verified_at,is_proxy FROM contracts WHERE address=?").get(A3))
      .toEqual({ compiler_version: "v0.8.24+commit.e11b9ed9", verified_at: 1767323045, is_proxy: 1 });
    expect(db.prepare("SELECT compiler_version,verified_at,is_proxy FROM contracts WHERE address=?").get(A5))
      .toEqual({ compiler_version: "keep-me", verified_at: 1767225600, is_proxy: 0 });
  });

  it("marks indexer-found contracts verified and names them; a passport name is never replaced (site fix T7)", async () => {
    const BP = "0x3c70e3ae2fc985bd41d47249a4668c8bc612b8c7", MINE = "0x" + "7".padStart(40, "0");
    const add = db.prepare("INSERT INTO contracts(address, origin, name_source, is_verified, display_name, updated_at) VALUES (?, 'indexer', ?, 0, ?, 0)");
    add.run(BP, "none", null);
    add.run(MINE, "passport", "mine");
    const sc = { start: { items: [
      { address: { hash: BP, proxy_type: null, name: "BuildPassport" }, compiler_version: "v0.8.24+commit.e11b9ed9", verified_at: "2026-11-29T03:04:00Z" },
      { address: { hash: MINE, proxy_type: null, name: "SomethingElse" }, compiler_version: "v0.8.24", verified_at: "2026-11-29T03:04:00Z" },
    ], next_page_params: null } };
    const r = await enrichVerified(db, fetcherFrom(sc as any), opts);
    expect(r).toMatchObject({ updated: 2, inserted: 0 });
    const q = db.prepare("SELECT is_verified, display_name, name_source, origin FROM contracts WHERE address=?");
    expect(q.get(BP)).toEqual({ is_verified: 1, display_name: "BuildPassport", name_source: "explorer", origin: "indexer" });
    expect(q.get(MINE)).toEqual({ is_verified: 1, display_name: "mine", name_source: "passport", origin: "indexer" });
  });

  it("inserts verified contracts the /addresses walk cannot see (zero balance) and refreshes seed_contract_count (D-011)", async () => {
    await seedAddresses(db, fetcherFrom(), opts);
    const Z = "0x" + "9".padStart(40, "0");
    const sc = { start: { items: [
      { address: { hash: Z.replace("0x", "0x"), proxy_type: null, name: "PolicyGuard" }, compiler_version: "v0.8.1",
        verified_at: "2026-01-01T00:00:00Z", transaction_count: 7 },
    ], next_page_params: null } };
    const r = await enrichVerified(db, fetcherFrom(sc as any), opts);
    expect(r).toEqual({ pages: 1, rows: 1, updated: 0, inserted: 1 });
    expect(db.prepare("SELECT address,origin,is_verified,display_name,name_source,compiler_version,verified_at,is_proxy,tx_count_explorer,seeded_at FROM contracts WHERE address=?").get(Z))
      .toEqual({ address: Z, origin: "seed_explorer", is_verified: 1, display_name: "PolicyGuard", name_source: "explorer",
                 compiler_version: "v0.8.1", verified_at: 1767225600, is_proxy: 0, tx_count_explorer: 7, seeded_at: 1_800_000_000 });
    expect(state("seed_contract_count")).toBe("4");
    // idempotent: a second pass inserts nothing
    const r2 = await enrichVerified(db, fetcherFrom(sc as any), opts);
    expect(r2.inserted).toBe(0);
    expect(db.prepare("SELECT count(*) FROM contracts").pluck().get()).toBe(4);
  });
});
