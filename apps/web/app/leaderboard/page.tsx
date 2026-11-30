import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import { directoryName, fmtInt, relTime, shortAddr } from "@/lib/format";
import { TierChip } from "@/components/tier-chip";
import { GlideList } from "@/components/fx/glide-list";
import { Freshness } from "@/components/freshness";
import { EmptyState, ErrorState } from "@/components/state";

export const metadata: Metadata = { title: "Leaderboard", description: "QIE contracts ranked by on-chain endorsements from wallets with their own activity." };
export const dynamic = "force-dynamic";

const COLS = "md:grid-cols-[3rem_minmax(0,2fr)_1.1fr_0.8fr_0.7fr_0.9fr_auto]";

export default async function Leaderboard() {
  const [list, sum, stats] = await Promise.all([api.leaderboard(50), api.summary(), api.stats()]);
  const nowTs = stats.ok && stats.data.last_sync ? Math.floor(Date.parse(stats.data.last_sync) / 1000) : undefined;

  return (
    <div className="pt-10 sm:pt-14">
      <header className="flex flex-col gap-3">
        <h1 className="display text-[clamp(40px,6vw,72px)]">Leaderboard</h1>
        <p className="max-w-2xl text-sm text-muted">
          Contracts ranked by endorsements on RoskiEndorse. Weighted counts only endorsers who have their own indexed transaction on a
          QIE contract, so a batch of fresh wallets doesn&apos;t move the ranking. An endorsement is a signal from a wallet, not a safety rating.
        </p>
        {sum.ok && (
          <p className="font-mono text-[12px] text-muted">
            <span className="text-text">{fmtInt(sum.data.endorsements_total)}</span> endorsements from <span className="text-text">{fmtInt(sum.data.endorsers_distinct)}</span> wallets
          </p>
        )}
      </header>

      <section aria-label="Ranking" className="mt-8">
        {!list.ok ? <ErrorState code={list.code} message={list.message} />
          : list.data.length === 0 ? (
            <EmptyState title="No endorsements yet.">
              To get a contract on the board, open it from the <Link className="text-accent underline" href="/directory">directory</Link> or{" "}
              <Link className="text-accent underline" href="/explore">explore</Link>, connect a browser wallet on QIE, and press Endorse.
              Any wallet can endorse any contract once; endorsers with their own on-chain activity count toward the weighted rank.
            </EmptyState>
          ) : (<>
            <div className={`hidden gap-4 border-b border-line pb-2 text-[11px] font-medium text-muted md:grid ${COLS}`}>
              <span>#</span><span>Name · address</span><span>Tier</span><span className="text-right">Weighted</span>
              <span className="text-right">Total</span><span className="text-right">Last active</span><span />
            </div>
            <GlideList className="divide-y divide-line" label="Leaderboard" testId="leaderboard-rows">
              {list.data.map((r) => {
                const name = directoryName(r.name, r.tier_source);
                return (
                  <li key={r.address} className={`grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-4 ${COLS} md:px-2`}>
                    <span className="font-mono text-sm text-muted tabular">{r.rank}</span>
                    <Link href={`/p/${r.address}`} className="min-w-0 hover:underline">
                      <span className={`block truncate text-[15px] ${r.tier === null ? "italic text-muted" : "text-text"}`}>{name ?? "Unnamed contract"}</span>
                      <span className="block font-mono text-xs text-muted">{shortAddr(r.address)}</span>
                    </Link>
                    <span className="justify-self-end md:justify-self-start"><TierChip tier={r.tier} source={r.tier_source} /></span>
                    <span className="col-start-2 font-mono text-sm text-text tabular md:col-start-auto md:text-right">
                      {fmtInt(r.endorsements_weighted)}<span className="text-muted md:hidden"> weighted</span>
                    </span>
                    <span className="font-mono text-sm text-muted tabular md:text-right">{fmtInt(r.endorsements)}<span className="md:hidden"> total</span></span>
                    <span className="col-start-2 font-mono text-xs text-muted tabular md:col-start-auto md:text-right">
                      <span className="md:hidden">active </span>{r.last_active_at ? relTime(r.last_active_at, nowTs) : "—"}
                    </span>
                    <Link href={`/p/${r.address}`} className="hidden text-xs text-accent hover:underline md:inline">Open →</Link>
                  </li>
                );
              })}
            </GlideList>
          </>)}
        <Freshness meta={list.ok ? list.meta : null} windowHours={stats.ok ? stats.data.window_hours : null} />
      </section>
    </div>
  );
}
