import Link from "next/link";
import { api } from "@/lib/api";
import { fmtInt } from "@/lib/format";
import { Freshness, StaleBanner } from "@/components/freshness";

export const dynamic = "force-dynamic";

/** Minimal home for M9; the full §11 home (problem/solution, steps, preview, SDK snippet, motion) lands in M12. */
export default async function Home() {
  const s = await api.stats();
  const stat = (label: string, v: number | null | undefined) => (
    <div className="border-l border-line pl-4">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 font-mono text-2xl text-text tabular">{fmtInt(v)}</dd>
    </div>
  );
  return (
    <div className="pt-16 sm:pt-24">
      <h1 className="display max-w-4xl text-[clamp(40px,6vw,88px)]">A verifiable name and owner for every QIE contract.</h1>
      <p className="mt-6 max-w-xl text-muted">Roski is a registry: contracts on QIE mainnet, their activity, and an on-chain passport that says who stands behind them.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/explore" className="rounded-sm bg-accent px-4 py-2 text-sm font-medium text-bg">Explore the registry</Link>
      </div>
      <StaleBanner meta={s.ok ? s.meta : null} />
      {s.ok ? (
        <dl className="mt-16 grid grid-cols-2 gap-6 sm:grid-cols-4">
          {stat("Contracts in registry", s.data.contracts_total)}
          {stat("Source published", s.data.contracts_verified)}
          {stat("With a passport", s.data.contracts_with_passport)}
          {stat("Indexed block", s.data.indexed_through)}
        </dl>
      ) : <p className="mt-16 font-mono text-xs text-danger">stats unavailable: {s.code}</p>}
      <Freshness meta={s.ok ? s.meta : null} windowHours={s.ok ? s.data.window_hours : null} />
    </div>
  );
}
