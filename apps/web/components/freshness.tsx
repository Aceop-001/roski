import { fmtInt } from "@/lib/format";

type Meta = { indexed_block: number | null; indexed_at: string | null; stale: boolean; partial: boolean };

/** §11 rule 1: every page with an activity number prints "indexed through block N". */
/** `quiet` (home page only): keep the block + time, leave the operational flags to /status. */
export function Freshness({ meta, windowHours, quiet = false }: { meta: Meta | null; windowHours?: number | null; quiet?: boolean }) {
  if (!meta) return null;
  const at = meta.indexed_at ? new Date(meta.indexed_at) : null;
  return (
    <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-4 font-mono text-xs text-muted tabular">
      <span>indexed through block <span className="text-text">{fmtInt(meta.indexed_block)}</span></span>
      {at && <time dateTime={meta.indexed_at!}>{at.toISOString().replace("T", " ").slice(0, 19)} UTC</time>}
      {windowHours ? <span>activity window {windowHours} h</span> : null}
      {!quiet && meta.partial && <span className="text-warn">partial seed / gaps recorded</span>}
      {!quiet && meta.stale && <span className="text-warn">stale</span>}
    </p>
  );
}

export function StaleBanner({ meta }: { meta: Meta | null }) {
  if (!meta?.stale) return null;
  return (
    <div role="status" className="mt-4 rounded-sm border border-warn/40 bg-warn/5 px-4 py-3 text-sm text-warn">
      The indexer is more than 500 blocks behind the chain head. Activity figures below are older than usual.
    </div>
  );
}
