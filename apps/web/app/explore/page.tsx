import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import { contractsQuery, exploreHref, exploreParams, type ExploreParams } from "@/lib/explore";
import { fmtInt, identityBadge, relTime, shortAddr, sourceBadge } from "@/lib/format";
import { Badge } from "@/components/badge";
import { Freshness, StaleBanner } from "@/components/freshness";
import { EmptyState, ErrorState } from "@/components/state";
import { SearchBox } from "@/components/search";
import { GlideList } from "@/components/fx/glide-list";

export const metadata: Metadata = { title: "Explore" };
export const dynamic = "force-dynamic";

const SORTS = [["activity", "Most active"], ["recent", "Recently active"], ["created", "Newest"], ["name", "Name"]] as const;
const IDS = [[undefined, "All"], ["claimed", "Passport"], ["unclaimed", "No passport"], ["revoked", "Revoked"]] as const;

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} aria-current={active ? "true" : undefined}
          className={`rounded-full border px-3 py-1 text-xs ${active ? "border-accent text-accent" : "border-line text-muted hover:border-muted hover:text-text"}`}>
      {children}
    </Link>
  );
}

export default async function Explore({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p: ExploreParams = exploreParams(await searchParams);
  const [list, stats] = await Promise.all([api.contracts(contractsQuery(p)), api.stats()]);
  const meta = list.ok ? list.meta : list.meta ?? (stats.ok ? stats.meta : null);
  const nowTs = stats.ok && stats.data.last_sync ? Math.floor(Date.parse(stats.data.last_sync) / 1000) : undefined;
  const filtered = Boolean(p.q || p.verified || p.identity);

  return (
    <div className="pt-10 sm:pt-14">
      <header className="flex flex-col gap-3">
        <h1 className="display text-[clamp(40px,6vw,72px)]">Explore</h1>
        <p className="max-w-2xl text-sm text-muted">
          {stats.ok ? <><span className="font-mono text-text tabular">{fmtInt(stats.data.contracts_total)}</span> QIE contracts in our registry, </> : null}
          ranked by transactions we indexed in the last {stats.ok ? stats.data.window_hours : 72} h. Source published and passport ownership are separate checks.
        </p>
        <p className="text-sm text-muted">Every contract has a deployer. <Link href="/directory?filter=all" className="text-text underline underline-offset-4">See builder profiles →</Link></p>
      </header>
      <StaleBanner meta={meta} />

      <section aria-label="Filters" className="mt-8 flex flex-col gap-4">
        <SearchBox initial={p.q ?? ""} hrefFor={{ base: exploreHref(p, { q: undefined }), empty: "/explore" }} />
        <div className="flex flex-wrap items-center gap-2">
          {IDS.map(([id, label]) => <Chip key={label} href={exploreHref(p, { identity: id })} active={p.identity === id}>{label}</Chip>)}
          <span className="mx-1 hidden h-4 w-px bg-line sm:block" aria-hidden />
          <Chip href={exploreHref(p, { verified: p.verified ? undefined : "1" })} active={!!p.verified}>Source published</Chip>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted" role="group" aria-label="Sort">
          <span>Sort</span>
          {SORTS.map(([s, label]) => (
            <Link key={s} href={exploreHref(p, { sort: s })} aria-current={p.sort === s ? "true" : undefined}
                  className={p.sort === s ? "text-text underline decoration-accent underline-offset-4" : "hover:text-text"}>{label}</Link>
          ))}
        </div>
      </section>

      <section aria-label="Contracts" className="mt-6">
        {!list.ok ? (
          list.code === "invalid_cursor"
            ? <EmptyState title="That page link has expired."><Link className="text-accent underline" href={exploreHref(p, {})}>Start from the first page</Link></EmptyState>
            : <ErrorState code={list.code} message={list.message} />
        ) : list.data.length === 0 ? (
          <EmptyState title={filtered ? "No contracts match." : "The registry is empty."}>
            {filtered ? <>Try a shorter name or address prefix, or <Link className="text-accent underline" href="/explore">clear the filters</Link>.</>
                      : "The seed has not written any contracts yet."}
          </EmptyState>
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(0,2.2fr)_1.3fr_0.8fr_0.9fr_1fr] gap-4 border-b border-line pb-2 text-[11px] font-medium text-muted md:grid">
              <span>Contract</span><span>Identity · source</span><span className="text-right">Txs ({stats.ok ? stats.data.window_hours : 72} h)</span>
              <span className="text-right" title="Lifetime count reported by the QIE explorer — a third-party figure">Explorer txs</span>
              <span className="text-right">Last active</span>
            </div>
            <GlideList className="divide-y divide-line" label="Contracts">
              {list.data.map((c) => {
                const id = identityBadge(c.identity_status), src = sourceBadge(c.is_verified);
                return (
                  <li key={c.address}>
                    <Link href={`/p/${c.address}`} className="grid grid-cols-2 gap-x-4 gap-y-2 py-4 md:grid-cols-[minmax(0,2.2fr)_1.3fr_0.8fr_0.9fr_1fr] md:items-center md:px-2">
                      <span className="col-span-2 min-w-0 md:col-span-1">
                        <span className="block truncate text-[15px] text-text">{c.name ?? <span className="text-muted">Unnamed contract</span>}</span>
                        <span className="block font-mono text-xs text-muted">{shortAddr(c.address)}</span>
                      </span>
                      <span className="col-span-2 flex flex-wrap gap-1.5 md:col-span-1">
                        <Badge {...id} title={c.ownership_verified ? "owner() matched the claimant at claim time" : undefined} />
                        {c.ownership_verified && <Badge label="owner-verified" tone="accent" />}
                        <Badge {...src} />
                      </span>
                      <span className="font-mono text-sm text-text tabular md:text-right"><span className="text-muted md:hidden">Txs </span>{fmtInt(c.tx_count_indexed)}</span>
                      <span className="font-mono text-sm text-muted tabular md:text-right" title="QIE explorer lifetime count (third party)">
                        <span className="md:hidden">Explorer </span>{fmtInt(c.tx_count_explorer)}
                      </span>
                      <span className="col-span-2 flex gap-2 whitespace-nowrap font-mono text-xs text-muted tabular md:col-span-1 md:flex-col md:items-end md:gap-0.5">
                        {c.last_active_block ? <><span className="text-text/80">{relTime(c.last_active_at, nowTs)}</span><span>#{fmtInt(c.last_active_block)}</span></> : <span>not active in window</span>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </GlideList>
            <nav aria-label="Pagination" className="mt-6 flex items-center justify-between text-sm">
              {p.cursor ? <Link href={exploreHref(p, {})} className="text-muted hover:text-text">← First page</Link> : <span />}
              {list.meta.cursor ? <Link href={exploreHref(p, { cursor: list.meta.cursor }, { keepCursor: true })} className="rounded-sm border border-line px-4 py-2 text-text hover:border-accent">Next page →</Link> : <span className="text-xs text-muted">End of results</span>}
            </nav>
          </>
        )}
        <Freshness meta={meta} windowHours={stats.ok ? stats.data.window_hours : null} />
      </section>
    </div>
  );
}
