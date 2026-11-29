import type Database from "better-sqlite3";
import type { Page } from "./explorer.js";

/** One row of /api/v2/addresses (only the fields we read). */
export type AddressRow = {
  hash: string; is_contract: boolean; is_verified: boolean | null; name: string | null; transaction_count: string | null;
};
export type PageFetcher<T = AddressRow> = (cursor: Record<string, unknown> | null) => Promise<Page<T>>;
export type SeedOpts = { now?: () => number; sleep?: (ms: number) => Promise<void>; log?: (msg: string) => void; maxFailures?: number };

const unix = () => Math.floor(Date.now() / 1000);
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * §8 seed walk. Resumes from sync_state.seed_cursor. Each page's upserts and the next cursor commit in ONE
 * transaction, so a crash can only cost a replay of one page. 6 consecutive failures (backoff 1+2+4+8+16 s) -> seed_status='failed'.
 */
export async function seedAddresses(db: Database.Database, fetchPage: PageFetcher, o: SeedOpts = {}) {
  const now = o.now ?? unix, sleep = o.sleep ?? wait, log = o.log ?? console.log, maxFailures = o.maxFailures ?? 6;
  const setState = db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
  const getState = db.prepare("SELECT value FROM sync_state WHERE key=?").pluck();
  const upsert = db.prepare(`
    INSERT INTO contracts(address, display_name, name_source, is_verified, tx_count_explorer, origin, seeded_at, updated_at)
    VALUES (@address, @name, CASE WHEN @name IS NULL THEN 'none' ELSE 'explorer' END, @verified, @txc, 'seed_explorer', @now, @now)
    ON CONFLICT(address) DO UPDATE SET
      is_verified       = excluded.is_verified,
      tx_count_explorer = excluded.tx_count_explorer,
      seeded_at         = excluded.seeded_at,
      updated_at        = excluded.updated_at,
      origin            = CASE WHEN contracts.origin = 'indexer' THEN 'both' ELSE contracts.origin END,
      -- an explorer name never replaces a passport or token name
      display_name      = CASE WHEN contracts.name_source IN ('passport','token') THEN contracts.display_name
                               ELSE COALESCE(excluded.display_name, contracts.display_name) END,
      name_source       = CASE WHEN contracts.name_source IN ('passport','token') THEN contracts.name_source
                               WHEN excluded.display_name IS NOT NULL THEN 'explorer' ELSE contracts.name_source END`);

  const commitPage = db.transaction((items: AddressRow[], next: Page<AddressRow>["next_page_params"]) => {
    const t = now();
    for (const r of items) {
      if (!r.is_contract) continue;
      const txc = r.transaction_count == null ? null : Number(r.transaction_count);
      upsert.run({ address: r.hash.toLowerCase(), name: r.name ?? null, verified: r.is_verified ? 1 : 0,
                   txc: Number.isFinite(txc) ? txc : null, now: t });
    }
    if (next) { setState.run("seed_cursor", JSON.stringify(next)); setState.run("seed_status", "partial"); }
    else {
      db.prepare("DELETE FROM sync_state WHERE key='seed_cursor'").run();
      setState.run("seed_status", "complete");
      setState.run("seed_completed_at", String(t));
      setState.run("seed_contract_count", String(db.prepare("SELECT count(*) FROM contracts").pluck().get()));
    }
  });

  const saved = getState.get("seed_cursor") as string | undefined;
  let cursor: Record<string, unknown> | null = saved ? JSON.parse(saved) : null;
  if (saved) log(`seed: resuming from cursor ${saved}`);
  let pages = 0, failures = 0;

  for (;;) {
    try {
      const page = await fetchPage(cursor);
      commitPage(page.items, page.next_page_params);
      failures = 0; pages++;
      if (pages % 50 === 0) log(`seed: ${pages} pages, ${db.prepare("SELECT count(*) FROM contracts").pluck().get()} contracts`);
      if (!page.next_page_params) break;
      cursor = page.next_page_params;
    } catch (err) {
      failures++;
      log(`seed: page failed (${failures}/${maxFailures}) at cursor ${JSON.stringify(cursor)}: ${(err as Error).message}`);
      if (failures >= maxFailures) {
        setState.run("seed_status", "failed");     // cursor is left where it was: the next run resumes there
        return { status: "failed" as const, pages, contracts: db.prepare("SELECT count(*) FROM contracts").pluck().get() as number };
      }
      await sleep(1000 * 2 ** (failures - 1));
    }
  }
  return { status: "complete" as const, pages, contracts: db.prepare("SELECT count(*) FROM contracts").pluck().get() as number };
}
