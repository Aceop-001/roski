import type Database from "better-sqlite3";
import type { PageFetcher, SeedOpts } from "./addresses.js";

export type SmartContractRow = {
  address: { hash: string; proxy_type: string | null; name?: string | null };
  compiler_version: string | null;
  verified_at: string | null;
  transaction_count?: number | string | null;
};

/**
 * §8 second pass: cursor-walk /api/v2/smart-contracts. Fills compiler_version, verified_at, is_proxy where NULL.
 * D-011: a verified contract the /addresses walk never returned (that list omits zero-balance addresses) is inserted.
 */
export async function enrichVerified(db: Database.Database, fetchPage: PageFetcher<SmartContractRow>, o: SeedOpts = {}) {
  const now = o.now ?? (() => Math.floor(Date.now() / 1000)), log = o.log ?? console.log;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms))), maxFailures = o.maxFailures ?? 3;
  // Listed by /smart-contracts = source published: set is_verified even on rows the indexer found first (site fix
  // T7), and take the explorer's name only where none exists (a passport or earlier explorer name is never replaced).
  const upd = db.prepare(`UPDATE contracts SET
      is_verified      = 1,
      name_source      = CASE WHEN display_name IS NULL AND @name IS NOT NULL THEN 'explorer' ELSE name_source END,
      display_name     = COALESCE(display_name, @name),
      compiler_version = COALESCE(compiler_version, @cv),
      verified_at      = COALESCE(verified_at, @va),
      is_proxy         = COALESCE(is_proxy, @px),
      updated_at       = @now
    WHERE address = @address`);
  const ins = db.prepare(`INSERT INTO contracts(address, display_name, name_source, is_verified, compiler_version, verified_at,
      is_proxy, tx_count_explorer, origin, seeded_at, updated_at)
    VALUES (@address, @name, CASE WHEN @name IS NULL THEN 'none' ELSE 'explorer' END, 1, @cv, @va, @px, @txc,
      'seed_explorer', @now, @now)`);
  let cursor: Record<string, unknown> | null = null, pages = 0, rows = 0, updated = 0, inserted = 0, failures = 0;
  for (;;) {
    try {
      const page = await fetchPage(cursor);
      db.transaction(() => {
        for (const r of page.items) {
          rows++;
          const va = r.verified_at ? Math.floor(Date.parse(r.verified_at) / 1000) : null;
          const txc = r.transaction_count == null ? null : Number(r.transaction_count);
          const p = { address: r.address.hash.toLowerCase(), cv: r.compiler_version ?? null,
            va: Number.isFinite(va) ? va : null, px: r.address.proxy_type ? 1 : 0, now: now(), name: r.address.name ?? null };
          if (upd.run(p).changes) updated++;
          else { ins.run({ ...p, txc: Number.isFinite(txc) ? txc : null }); inserted++; }
        }
      })();
      failures = 0; pages++;
      if (!page.next_page_params) break;
      cursor = page.next_page_params;
    } catch (err) {
      failures++;
      log(`enrich: page failed (${failures}/${maxFailures}): ${(err as Error).message}`);
      if (failures >= maxFailures) throw err;
      await sleep(1000 * 2 ** (failures - 1));
    }
  }
  db.prepare("INSERT INTO sync_state(key,value) VALUES('seed_contract_count',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
    .run(String(db.prepare("SELECT count(*) FROM contracts").pluck().get()));
  return { pages, rows, updated, inserted };
}
