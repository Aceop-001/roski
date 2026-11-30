import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Database from "better-sqlite3";
import { openDb } from "../src/db/index.js";
import { migrate } from "../src/db/migrate.js";
import { backup } from "../src/db/backup.js";

let dir: string;
let db: Database.Database;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "roski-db-"));
  db = openDb(join(dir, "roski.db"));
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

const A = "0x" + "a".repeat(40);
const B = "0x" + "b".repeat(40);
const C = "0x" + "c".repeat(40);
const now = 1_800_000_000;

function block(n: number) {
  db.prepare("INSERT INTO blocks(number,hash,parent_hash,timestamp,tx_count,indexed_at) VALUES (?,?,?,?,?,?)")
    .run(n, "0x" + n.toString(16).padStart(64, "0"), "0x" + (n - 1).toString(16).padStart(64, "0"), now + n, 0, now);
}
function tx(hash: string, n: number, idx: number, to: string | null) {
  db.prepare("INSERT INTO txs(hash,block_number,tx_index,from_addr,to_addr) VALUES (?,?,?,?,?)")
    .run(hash, n, idx, B, to);
}
function contract(addr: string, extra: Record<string, unknown> = {}) {
  const row = { address: addr, origin: "seed_explorer", updated_at: now, display_name: null, is_verified: 0, ...extra };
  const cols = Object.keys(row);
  db.prepare(`INSERT INTO contracts(${cols.join(",")}) VALUES (${cols.map((c) => "@" + c).join(",")})`).run(row);
}
function setWindow(start: number) {
  db.prepare("INSERT INTO sync_state(key,value) VALUES('window_start_block',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
    .run(String(start));
}

describe("openDb", () => {
  it("sets the four §7 pragmas", () => {
    expect(db.pragma("journal_mode", { simple: true })).toBe("wal");
    expect(db.pragma("synchronous", { simple: true })).toBe(1); // NORMAL
    expect(db.pragma("busy_timeout", { simple: true })).toBe(5000);
    expect(db.pragma("foreign_keys", { simple: true })).toBe(1);
  });
});

describe("migrate", () => {
  it("runs twice with no error and applies each migration once (M4 acceptance)", () => {
    const first = migrate(db);
    const second = migrate(db);
    expect(first.applied).toEqual(["001_init", "002_views", "003_directory", "004_endorse"]);
    expect(second.applied).toEqual([]);
    const versions = db.prepare("SELECT version FROM schema_migrations ORDER BY version").pluck().all();
    expect(versions).toEqual(["001_init", "002_views", "003_directory", "004_endorse"]);
  });

  it("creates every §7 table, index and view", () => {
    migrate(db);
    const names = (type: string) =>
      db.prepare("SELECT name FROM sqlite_master WHERE type=? AND name NOT LIKE 'sqlite_%' ORDER BY name").pluck().all(type);
    expect(names("table")).toEqual(
      ["blocks", "contracts", "endorsements", "gaps", "passports", "proposals", "schema_migrations", "sync_state", "txs"]);
    expect(names("index")).toEqual(
      ["idx_contracts_active", "idx_contracts_verified", "idx_endorsements_endorser", "idx_endorsements_target_active", "idx_passports_owner", "idx_txs_from", "idx_txs_to"]);
    expect(names("view")).toEqual(["v_activity", "v_contract_full", "v_endorse_counts", "v_endorsement_weighted"]);
  });

  it("seeds only the sync_state keys that have a true initial value", () => {
    migrate(db);
    const kv = Object.fromEntries(db.prepare("SELECT key,value FROM sync_state").all()
      .map((r: any) => [r.key, r.value]));
    expect(kv).toEqual({ schema_version: "004_endorse", seed_status: "pending", gaps: "0", reorgs_24h: "0" });
  });

  it("rolls back a failing migration entirely", () => {
    migrate(db);
    expect(() => db.transaction(() => {
      db.exec("CREATE TABLE should_vanish(x)");
      throw new Error("boom");
    })()).toThrow("boom");
    expect(db.prepare("SELECT count(*) FROM sqlite_master WHERE name='should_vanish'").pluck().get()).toBe(0);
  });
});

describe("constraints", () => {
  beforeEach(() => migrate(db));

  it("rejects non-lowercase or wrong-length contract addresses", () => {
    expect(() => contract("0x" + "A".repeat(40))).toThrow(/CHECK/);
    expect(() => contract("0x" + "a".repeat(39))).toThrow(/CHECK/);
    contract(A);
  });

  it("deleting a block cascades to its txs (pruning)", () => {
    block(100); tx("0x01", 100, 0, A);
    db.prepare("DELETE FROM blocks WHERE number < ?").run(101);
    expect(db.prepare("SELECT count(*) FROM txs").pluck().get()).toBe(0);
  });

  it("records a gap", () => {
    db.prepare("INSERT INTO gaps(from_block,to_block,reason,created_at) VALUES (?,?,?,?)").run(10, 20, "poison", now);
    expect(db.prepare("SELECT from_block,to_block,reason FROM gaps").get()).toEqual({ from_block: 10, to_block: 20, reason: "poison" });
  });
});

describe("v_activity", () => {
  beforeEach(() => migrate(db));

  it("counts only txs at or after window_start_block, per to_addr", () => {
    for (const n of [99, 100, 101, 102]) block(n);
    tx("0x01", 99, 0, A);   // before window: excluded
    tx("0x02", 100, 0, A);  // window start: included
    tx("0x03", 102, 0, A);
    tx("0x04", 101, 0, C);
    tx("0x05", 101, 1, null); // contract creation: no to_addr
    setWindow(100);
    const rows = db.prepare("SELECT * FROM v_activity ORDER BY address").all();
    expect(rows).toEqual([
      { address: A, tx_count_window: 2, last_active_block: 102, last_active_at: now + 102, first_indexed_block: 100 },
      { address: C, tx_count_window: 1, last_active_block: 101, last_active_at: now + 101, first_indexed_block: 101 },
    ]);
  });

  it("is empty when window_start_block is not set yet", () => {
    block(100); tx("0x01", 100, 0, A);
    expect(db.prepare("SELECT count(*) FROM v_activity").pluck().get()).toBe(0);
  });
});

describe("v_contract_full", () => {
  beforeEach(() => migrate(db));

  function passport(addr: string, p: Record<string, unknown>) {
    const row = { address: addr, token_id: BigInt(addr).toString(), owner: B, name: "x", attested: 0,
      claimed_at: now, revoked_at: null, revocation_count: 0, last_synced_block: 1, owner_verified: null, ...p };
    const cols = Object.keys(row);
    db.prepare(`INSERT INTO passports(${cols.join(",")}) VALUES (${cols.map((c) => "@" + c).join(",")})`).run(row);
  }
  const full = (addr: string) => db.prepare("SELECT * FROM v_contract_full WHERE address=?").get(addr) as any;

  it("unclaimed contract: no passport", () => {
    contract(A);
    expect(full(A)).toMatchObject({ identity_status: "unclaimed", ownership_verified: 0, metadata_status: "none" });
  });

  it("claimed + owner-verified, revoked, re-claimed", () => {
    contract(A, { is_verified: 1, display_name: "Alpha" });
    contract(B, { display_name: "Beta" });
    contract(C);
    passport(A, { owner_verified: 1, name: "alpha" });
    passport(B, { owner_verified: 1, revoked_at: now + 5, revocation_count: 0 });  // revoked: verification no longer shown
    passport(C, { owner_verified: 0, revocation_count: 1, revoked_at: null });      // re-claimed, self-declared
    expect(full(A)).toMatchObject({ identity_status: "claimed", ownership_verified: 1, metadata_status: "verified",
      passport_name: "alpha", passport_owner: B });
    expect(full(B)).toMatchObject({ identity_status: "revoked", ownership_verified: 0, metadata_status: "named",
      passport_owner: B });
    expect(full(C)).toMatchObject({ identity_status: "claimed", ownership_verified: 0, metadata_status: "none",
      revocation_count: 1 });
  });

  it("ownership_verified is 0 when owner_verified is unknown (NULL)", () => {
    contract(A);
    passport(A, { owner_verified: null });
    expect(full(A).ownership_verified).toBe(0);
  });
});

describe("backup", () => {
  it("writes backups/roski-YYYY-MM-DD.db via better-sqlite3", async () => {
    migrate(db);
    const out = await backup(db, join(dir, "backups"), new Date("2026-11-28T12:00:00Z"));
    expect(out).toBe(join(dir, "backups", "roski-2026-11-28.db"));
    expect(existsSync(out)).toBe(true);
    const copy = openDb(out);
    expect(copy.prepare("SELECT count(*) FROM schema_migrations").pluck().get()).toBe(4);
    copy.close();
  });
});
