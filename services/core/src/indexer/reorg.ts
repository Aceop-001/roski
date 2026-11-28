import type Database from "better-sqlite3";
import { recompute, windowStartOf } from "./commit.js";

/**
 * §9.4: starting below `failedBlock`, walk back until the stored hash equals the canonical hash; delete everything
 * above that ancestor (cascade removes txs), recompute touched counts, set indexed_through = ancestor, reorgs_24h++.
 * A walk deeper than maxDepth (1,000) halts instead of truncating.
 */
export async function rewind(db: Database.Database, canonicalHash: (n: number) => Promise<string>, failedBlock: number,
                             o: { now: number; maxDepth?: number }): Promise<number> {
  const maxDepth = o.maxDepth ?? 1000;
  const stored = db.prepare("SELECT hash FROM blocks WHERE number = ?").pluck();
  let m = failedBlock - 1, depth = 0;
  for (;;) {
    const h = stored.get(m) as string | undefined;
    if (h === undefined) throw new Error(`reorg: HALT — no stored block ${m} to compare (walked ${depth})`);
    if ((await canonicalHash(m)).toLowerCase() === h) break;
    m--; depth++;
    if (depth > maxDepth) throw new Error(`reorg: HALT — walk exceeded ${maxDepth} blocks below ${failedBlock}`);
  }
  db.transaction(() => {
    const touched = db.prepare("SELECT DISTINCT to_addr FROM txs WHERE block_number > ? AND to_addr IS NOT NULL").pluck().all(m) as string[];
    db.prepare("DELETE FROM blocks WHERE number > ?").run(m);
    recompute(db, touched, windowStartOf(db), o.now);
    const set = db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
    set.run("indexed_through", String(m));
    const prev = Number(db.prepare("SELECT value FROM sync_state WHERE key='reorgs_24h'").pluck().get() ?? "0");
    set.run("reorgs_24h", String(prev + 1));
  })();
  return m;
}
