import type Database from "better-sqlite3";
import type { Rpc } from "../rpc/client.js";

export type ApiDeps = {
  db: Database.Database;
  windowHours: number;
  passport: string | null;          // passport contract on the RPC's chain; null = not deployed on this chain yet
  rpc: Pick<Rpc, "batch"> | null;
  resolveTimeoutMs?: number;        // §14.6: 5 s
  internalToken?: string | null;    // D-020: shared secret for the web app's server-side calls
};

/** Reads sync_state fresh on every call — meta must reflect indexed_through at read time (§10). */
export function syncState(db: Database.Database) {
  const rows = db.prepare("SELECT key, value FROM sync_state").all() as { key: string; value: string }[];
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const num = (k: string) => (s[k] === undefined ? null : Number(s[k]));
  return { raw: s, num };
}

export function meta(db: Database.Database, o: { source?: "indexer" | "chain" | "cache"; cursor?: string | null; stale?: boolean } = {}) {
  const { raw, num } = syncState(db);
  const through = num("indexed_through"), head = num("head_block");
  const at = through === null ? null
    : (db.prepare("SELECT indexed_at FROM blocks WHERE number = ?").pluck().get(through) as number | undefined) ?? null;
  return {
    source: o.source ?? "indexer",
    indexed_block: through,
    indexed_at: at === null ? null : new Date(at * 1000).toISOString(),
    stale: (o.stale ?? false) || (head !== null && through !== null && head - through > 500),
    partial: Number(raw.gaps ?? 0) > 0 || (raw.seed_status ?? "pending") !== "complete",
    schema: "v1" as const,
    cursor: o.cursor ?? null,
  };
}

/** Tiny TTL memo for data (never for meta). */
export function memo<T>(ttlMs: number) {
  const m = new Map<string, { at: number; v: T }>();
  return (key: string, f: () => T): T => {
    const hit = m.get(key), t = Date.now();
    if (hit && t - hit.at < ttlMs) return hit.v;
    const v = f(); m.set(key, { at: t, v });
    if (m.size > 2000) m.clear();
    return v;
  };
}
