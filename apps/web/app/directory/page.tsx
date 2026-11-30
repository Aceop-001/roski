import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import { directoryName, fmtInt, relTime, shortAddr } from "@/lib/format";
import { TierChip } from "@/components/tier-chip";
import { Segmented } from "@/components/segmented";
import { GlideList } from "@/components/fx/glide-list";
import { MotionNumber } from "@/components/fx/motion-number";
import { Freshness } from "@/components/freshness";
import { EmptyState, ErrorState } from "@/components/state";
import { REFERENCE_CONTRACTS, isReference, REFERENCE_NOTE } from "@/lib/reference";

export const metadata: Metadata = { title: "Directory", description: "Every QIE contract Roski knows, with its name, tier, where the name comes from, and its endorsements." };
export const dynamic = "force-dynamic";

const FILTERS = [["named", "Named"], ["verified", "Owner-verified"], ["endorsed", "Most endorsed"], ["all", "All contracts"]] as const;
const COLS = "md:grid-cols-[minmax(0,2fr)_1.2fr_0.7fr_0.7fr_0.9fr_0.6fr]";
type Filter = (typeof FILTERS)[number][0];

export default async function Directory({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const filter: Filter = FILTERS.some(([f]) => f === sp.filter) ? (sp.filter as Filter) : "named";
  const cursor = typeof sp.cursor === "string" ? sp.cursor : undefined;
  const q = new URLSearchParams({ filter, limit: "50", ...(cursor ? { cursor } : {}) });
  const [list, sum, stats] = await Promise.all([api.directory(q.toString()), api.summary(), api.stats()]);
  const nowTs = stats.ok && stats.data.last_sync ? Math.floor(Date.parse(stats.data.last_sync) / 1000) : undefined;
  const href = (f: Filter, c?: string) => `/directory?filter=${f}${c ? `&cursor=${encodeURIComponent(c)}` : ""}`;

  return (
    <div className="pt-10 sm:pt-14">
      <header className="flex flex-col gap-3">
        <h1 className="display text-[clamp(40px,6vw,72px)]">Directory</h1>
        <p className="max-w-2xl text-sm text-muted">Every contract Roski knows, with its name, its tier, where that name comes from, and how many wallets endorse it. <span className="text-text">Most endorsed</span> ranks by endorsers who have their own on-chain activity, so a batch of fresh wallets doesn&apos;t move it. An endorsement is a signal from a wallet, not a safety rating.</p>
        {sum.ok && (
          <dl className="mt-2 flex flex-wrap gap-x-8 gap-y-3" aria-label="Directory totals">
            {([["Known", sum.data.known], ["Named", sum.data.named], ["Owner-verified", sum.data.owner_verified], ["Endorsements", sum.data.endorsements_total]] as const).map(([l, v]) => (
              <div key={l} className="flex items-baseline gap-2">
                <dd className="font-mono text-2xl text-text"><MotionNumber value={v} /></dd>
                <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">{l}</dt>
              </div>
            ))}
          </dl>
        )}
        {sum.ok && (
          <p className="text-[12.5px] text-muted" data-testid="reference-totals">Named and owner-verified include {REFERENCE_CONTRACTS.size} Roski reference contracts, deployed by the team to show naming end to end. They are marked <span className="font-mono uppercase tracking-[0.06em]">reference</span> below and are not third-party adoption.</p>
        )}
      </header>

      <div className="mt-8"><Segmented label="Filter" items={FILTERS.map(([f, label]) => ({ href: href(f), label, active: filter === f }))} /></div>

      <section aria-label="Contracts" className="mt-6">
        {!list.ok ? (
          list.code === "invalid_cursor"
            ? <EmptyState title="That page link has expired."><Link className="text-accent underline" href={href(filter)}>Start from the first page</Link></EmptyState>
            : <ErrorState code={list.code} message={list.message} />
        ) : list.data.length === 0 ? (
          filter === "endorsed" ? (
            <EmptyState title="No endorsements yet.">
              Open any contract from this directory or from <Link className="text-accent underline" href="/explore">explore</Link>, connect a browser
              wallet on QIE, and press Endorse. Any wallet can endorse a contract once; endorsers with their own on-chain activity count toward the ranking.
            </EmptyState>
          ) : <EmptyState title="Nothing here yet.">{filter === "verified" ? "No owner-verified names yet." : "No named contracts yet."}</EmptyState>
        ) : (<>
          <div className={`hidden gap-4 border-b border-line pb-2 text-[11px] font-medium text-muted md:grid ${COLS}`}>
            <span>Name · address</span><span>Tier · source</span><span className="text-right">Endorsed</span><span className="text-right">Txs ({stats.ok ? stats.data.window_hours : 72} h)</span>
            <span className="text-right">Last active</span><span />
          </div>
          <GlideList className="divide-y divide-line" label="Directory" testId="directory-rows">
            {list.data.map((c) => {
              const name = directoryName(c.name, c.tier_source);
              const claimable = c.tier === 0 || c.tier === null;
              return (
                <li key={c.address} data-tier={c.tier ?? "none"} className={`grid grid-cols-2 items-center gap-x-4 gap-y-2 py-4 ${COLS} md:px-2`}>
                  <Link href={`/p/${c.address}`} className="col-span-2 min-w-0 hover:underline md:col-span-1">
                    <span className={`block truncate text-[15px] ${c.tier === null ? "italic text-muted" : c.tier === 0 ? "text-muted" : "text-text"}`}>
                      {name ?? "Unnamed contract"}
                    </span>
                    <span className="block font-mono text-xs text-muted">{shortAddr(c.address)}</span>
                  </Link>
                  {c.creator && (
                    <Link href={`/builder/${c.creator}`} className="col-span-2 -mt-1 font-mono text-[11px] text-muted underline-offset-4 hover:text-text hover:underline md:col-span-1 md:col-start-1 md:row-start-2">
                      by {shortAddr(c.creator)}
                    </Link>
                  )}
                  <span className="col-span-2 flex flex-wrap items-center gap-2 md:col-span-1">
                    <TierChip tier={c.tier} source={c.tier_source} />
                    {c.tier_source && <span className="text-[11px] text-muted">{c.tier_source === "derived" ? "explorer name" : c.tier_source}</span>}
                    {isReference(c.address) && <span data-testid="reference-chip" title={REFERENCE_NOTE} className="inline-flex items-center whitespace-nowrap rounded-full border border-dashed border-line-strong px-2 py-0.5 font-mono text-[11px] uppercase leading-4 tracking-[0.06em] text-muted">reference</span>}
                  </span>
                  <span className="font-mono text-sm text-text tabular md:text-right" data-testid="row-endorsements"
                        title={`${c.endorsements_weighted} of ${c.endorsements} from wallets with their own indexed activity`}>
                    <span className="text-muted md:hidden">Endorsed </span>{fmtInt(c.endorsements)}
                  </span>
                  <span className="font-mono text-sm text-text tabular md:text-right"><span className="text-muted md:hidden">Txs </span>{fmtInt(c.tx_count_indexed)}</span>
                  <span className="font-mono text-xs text-muted tabular md:text-right">{c.last_active_at ? relTime(c.last_active_at, nowTs) : "—"}</span>
                  <span className="text-right">
                    {claimable && <Link href={`/claim/${c.address}`} data-testid="claim-cta" className="text-xs text-accent hover:underline">Claim →</Link>}
                  </span>
                </li>
              );
            })}
          </GlideList>
          <p className="mt-4 text-[12.5px] text-muted">
            Proposed names are community suggestions, not claims. Only owner-verified names are attested on-chain. Names marked ~ come from the
            QIE explorer and are not claims either.
          </p>
          <nav aria-label="Pagination" className="mt-6 flex items-center justify-between text-sm">
            {cursor ? <Link href={href(filter)} className="text-muted hover:text-text">← First page</Link> : <span />}
            {list.meta.cursor ? <Link href={href(filter, list.meta.cursor)} className="rounded-sm border border-line px-4 py-2 text-text hover:border-accent">Next page →</Link>
              : <span className="text-xs text-muted">End of results</span>}
          </nav>
        </>)}
        <Freshness meta={list.ok ? list.meta : null} windowHours={stats.ok ? stats.data.window_hours : null} />
      </section>
    </div>
  );
}
