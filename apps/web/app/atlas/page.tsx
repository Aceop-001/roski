import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import { AtlasMap } from "@/components/atlas/atlas-map";
import { MotionNumber } from "@/components/fx/motion-number";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Atlas",
  description: "Roski Atlas: every QIE contract and the wallets that call and deploy them, as a live, zoomable map.",
};

export default async function AtlasPage() {
  const a = await api.atlas();
  return (
    <div className="pt-10 sm:pt-14">
      <header className="mb-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Roski Atlas</p>
        <h1 className="display mt-2 text-[clamp(38px,5.5vw,72px)]">The QIE contract map</h1>
        <p className="mt-3 max-w-[70ch] text-[15px] leading-7 text-muted">
          Every contract Roski knows, every wallet that called or deployed one, and the line between them. Contracts are living cells and wallets are rectangles; bigger shapes saw more
          activity, colour marks a cluster linked together, and the kind of cell is the contract&apos;s Roski tier. It shows who is connected to what — not who is trustworthy.
        </p>
        {a.ok && (
          <dl className="mt-4 flex flex-wrap gap-x-7 gap-y-2 text-sm" aria-label="Atlas totals">
            {([["Contracts", a.data.totals.contracts], ["Wallets", a.data.totals.wallets], ["Call links", a.data.totals.call_links],
               ["Deploy links", a.data.totals.deploy_links], ["Calls in window", a.data.totals.calls]] as const).map(([l, v]) => (
              <div key={l} className="flex items-baseline gap-2"><dd className="font-mono text-lg text-text"><MotionNumber value={v} /></dd><dt className="text-muted">{l}</dt></div>
            ))}
          </dl>
        )}
      </header>
      {a.ok ? <AtlasMap data={a.data} /> : (
        <div className="rounded-[14px] border border-line p-6">
          <p className="text-text">The map could not be loaded right now.</p>
          <Link href="/atlas" className="mt-3 inline-block text-sm text-accent underline underline-offset-4">Try again</Link>
        </div>
      )}
    </div>
  );
}
