import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { api } from "@/lib/api";
import { fmtInt, isAddress, shortAddr } from "@/lib/format";
import { TIER_STYLE, type LatticeTier } from "@/lib/lattice";
import { RoskiLattice } from "@/components/roski-lattice";
import { AtlasMap } from "@/components/atlas/atlas-map";
import { builderSubgraph } from "@/lib/atlas-subgraph";

export const revalidate = 60;
type Props = { params: Promise<{ address: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  if (!isAddress(address)) return { title: "Not a valid address" };
  const b = await api.builder(address);
  const title = { absolute: `Roski · ${shortAddr(address.toLowerCase())}` };
  if (!b.ok) return { title };
  const d = b.data;
  return { title, description: `${d.contracts_deployed} contract${d.contracts_deployed === 1 ? "" : "s"} deployed, ${d.source_verified} with published source, ${d.named} named on Roski.` };
}

const TIERS: LatticeTier[] = ["owner_verified", "self_declared", "unnamed"];

export default async function BuilderPage({ params }: Props) {
  const { address: raw } = await params;
  if (!isAddress(raw)) notFound();            // before any streaming, so the status is a real 404
  const address = raw.toLowerCase();
  return (
    <article className="pt-10 sm:pt-14">
      <p className="text-sm text-muted">Builder</p>
      <Suspense fallback={<BuilderSkeleton address={address} />}>
        <BuilderBody address={address} />
      </Suspense>
      <footer className="mt-10 space-y-1 border-t border-line pt-4 text-[13px] text-muted">
        <p>Tiers reflect the contract&apos;s own owner check at claim time. Nothing here is a rating.</p>
        <p>Deployers are known only for contracts our indexer saw being deployed; transactions are counted in our indexed window.</p>
      </footer>
    </article>
  );
}

/** Same footprint as BuilderBody: title row, stats row, a 640 x 700 lattice box. No layout shift when data arrives. */
function BuilderSkeleton({ address }: { address: string }) {
  return (
    <div aria-busy="true">
      <h1 className="display mt-2 font-mono text-[clamp(34px,5vw,60px)]" title={address}>{shortAddr(address)}</h1>
      <div className="shimmer mt-5 h-7 w-96 max-w-full" />
      <div className="mx-auto mt-10 aspect-[640/700] w-full max-w-[640px] rounded-[14px] border border-line" />
    </div>
  );
}

async function BuilderBody({ address }: { address: string }) {
  const [b, atlas] = await Promise.all([api.builder(address), api.atlas()]);
  const d = b.ok ? b.data : null;
  const near = atlas.ok ? builderSubgraph(atlas.data, address) : null;
  const stat = (v: number | undefined) => (v === undefined ? "—" : fmtInt(v));

  return (
    <>
      <header>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="display font-mono text-[clamp(34px,5vw,60px)]" title={address}>{shortAddr(address)}</h1>
          {d?.display_name && <span className="text-xl text-muted">{d.display_name}</span>}
        </div>
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-sm" aria-label="Builder totals">
          {([["Contracts deployed", d?.contracts_deployed], ["Source-verified", d?.source_verified], ["Named", d?.named]] as const).map(([l, v]) => (
            <div key={l} className="flex items-baseline gap-2"><dd className="font-mono text-lg text-text tabular">{stat(v)}</dd><dt className="text-muted">{l}</dt></div>
          ))}
        </dl>
        {d?.first_seen_block != null && (
          <p className="mt-2 text-[13px] text-muted">First contract seen in block <span className="font-mono">#{fmtInt(d.first_seen_block)}</span>{d.first_seen ? <> · {d.first_seen.replace("T", " ").replace("Z", " UTC")}</> : null}</p>
        )}
      </header>

      {!d ? (
        <section className="mt-10 rounded-[14px] border border-line p-6">
          <p className="text-text">This builder could not be loaded right now.</p>
          <Link href={`/builder/${address}`} className="mt-3 inline-block text-sm text-accent underline underline-offset-4">Try again</Link>
        </section>
      ) : (<>
        <section aria-labelledby="lattice-h" className="mt-10">
          <h2 id="lattice-h" className="sr-only">Lattice</h2>
          {d.contracts_deployed === 0 ? (
            <div className="rounded-[14px] border border-line p-4">
              <RoskiLattice address={address} contracts={[]} builderTier={d.builder_tier} />
              <p className="text-center text-sm text-muted">No contracts deployed by this address that Roski has seen.</p>
            </div>
          ) : (
            <RoskiLattice address={address} contracts={d.contracts} builderTier={d.builder_tier} />
          )}
          <p className="mt-2 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-muted">Lattice — six spokes, five rings, thirty slots</p>
          <ul className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[13px] text-muted" aria-label="Legend">
            {TIERS.map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span aria-hidden className="inline-block h-3 w-5 rounded-[2px] border" style={{ borderColor: TIER_STYLE[t].color, backgroundColor: `${TIER_STYLE[t].color}33` }} />
                {TIER_STYLE[t].label}
              </li>
            ))}
            <li className="flex items-center gap-2"><span aria-hidden className="inline-block h-3 w-5 rounded-[2px] border border-dashed border-muted" />Source not published</li>
            <li>Plate width = transactions</li>
          </ul>
        </section>

        {near && near.links.length > 0 && (
          <section aria-labelledby="atlas-h" className="mt-14">
            <h2 id="atlas-h" className="display text-[clamp(28px,3.4vw,42px)]">This builder on the Atlas</h2>
            <p className="mb-5 mt-2 max-w-[64ch] text-[14.5px] leading-7 text-muted">
              The builder, every contract it deployed, and every wallet that called them in our indexed window.
              Drag, zoom and click anything to follow the connections. The full map is on <Link href="/atlas" className="text-text underline underline-offset-4">the Atlas</Link>.
            </p>
            <AtlasMap data={near} initialSelected={address} />
          </section>
        )}

        {d.contracts.length > 0 && (
          <section aria-labelledby="contracts-h" className="mt-12">
            <h2 id="contracts-h" className="text-[13px] font-medium text-muted">Contracts{d.truncated ? ` — the ${d.contracts.length} most active of ${fmtInt(d.contracts_deployed)}` : ""}</h2>
            <div tabIndex={0} role="region" aria-label="Contracts table" className="mt-3 overflow-x-auto rounded-[14px] border border-line">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-surface-2 text-[12px] text-muted"><tr>
                  <th className="px-4 py-2.5 font-medium">Address</th><th className="px-4 py-2.5 font-medium">Name</th><th className="px-4 py-2.5 font-medium">Tier</th>
                  <th className="px-4 py-2.5 text-right font-medium">Transactions</th><th className="px-4 py-2.5 font-medium">Source</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {d.contracts.map((c) => (
                    <tr key={c.address}>
                      <td className="px-4 py-2.5 font-mono"><Link href={c.href} className="text-text underline-offset-4 hover:underline">{shortAddr(c.address)}</Link></td>
                      <td className="px-4 py-2.5">{c.name ?? "—"}</td>
                      <td className={`px-4 py-2.5 ${c.tier === "owner_verified" ? "text-ok" : c.tier === "self_declared" ? "text-warn" : "text-muted"}`}>{TIER_STYLE[c.tier].label}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular">{fmtInt(c.transactions)}</td>
                      <td className="px-4 py-2.5 text-muted">{c.source_verified ? "published" : "not published"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </>)}

    </>
  );
}
