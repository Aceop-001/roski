import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import { fmtInt, identityBadge, relTime, shortAddr, sourceBadge } from "@/lib/format";
import { Badge } from "@/components/badge";
import { Code } from "@/components/code";
import { Freshness } from "@/components/freshness";
import { ROSKI_CONTRACTS } from "@/lib/contracts";
import { HomeMotion } from "@/components/home-motion";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Roski — verifiable names for QIE contracts" },
  description: "A registry that gives every deployed QIE smart contract a verifiable name and owner: live activity, on-chain passports, an API, SDK and CLI.",
};

const STEPS = [
  ["Claim", "The deployer signs one EIP-712 message and sends one transaction. The passport is a soulbound token whose id is the contract address itself."],
  ["Verify", "At claim time Roski calls the contract’s own owner(). A match is recorded as owner-verified; anything else is self-declared. Both are shown, never blurred."],
  ["Resolve", "Anyone reads the name and owner from chain — through the API, the SDK, the CLI or a badge — and gets one honest verdict: found, revoked or none."],
] as const;

export default async function Home() {
  const [s, top] = await Promise.all([api.stats(), api.contracts("sort=activity&limit=5")]);
  const meta = s.ok ? s.meta : top.ok ? top.meta : null;
  const nowTs = s.ok && s.data.last_sync ? Math.floor(Date.parse(s.data.last_sync) / 1000) : undefined;
  const stat = (label: string, v: string, note: string) => (
    <div className="border-l border-line pl-4">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 font-mono text-2xl text-text tabular sm:text-3xl">{v}</dd>
      <dd className="mt-1 text-[11px] text-muted">{note}</dd>
    </div>
  );

  return (
    <div>
      <HomeMotion />
      <section className="pt-16 sm:pt-28" aria-labelledby="hero">
        <Link href="/status" className="mb-8 inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm text-text hover:border-muted">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-ok" />Live on QIE mainnet · chain 1990
        </Link>
        <h1 id="hero" className="display text-[clamp(44px,7.4vw,104px)]">
          <span className="block overflow-hidden"><span data-hero-line className="hero-line block">Every QIE contract</span></span>
          <span className="block overflow-hidden"><span data-hero-line className="hero-line hero-line-2 block">deserves a name</span></span>
          <span className="block overflow-hidden"><span data-hero-line className="hero-line hero-line-3 block text-accent">you can verify.</span></span>
        </h1>
        <p className="mt-8 max-w-xl text-base text-muted sm:text-lg">
          Roski is a registry for QIE mainnet: every contract we can find, what it has been doing, and an on-chain passport that says who stands behind it.
        </p>
        <ul aria-label="Roski contracts on QIE mainnet" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 font-mono text-xs">
          {ROSKI_CONTRACTS.map((c) => (
            <li key={c.address}><Link href={`/check/${c.address}`} className="text-muted hover:text-text">
              <span className="text-text">{c.name}</span> {shortAddr(c.address)}</Link></li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/explore" className="rounded-sm bg-accent px-5 py-2.5 text-sm font-medium text-bg hover:bg-accent/90">Explore the registry</Link>
          <Link href="/check" className="rounded-sm border border-line px-5 py-2.5 text-sm text-text hover:border-muted">Check a contract</Link>
        </div>
      </section>

      <section aria-label="Live registry figures" className="mt-16 border-y border-line py-8 sm:mt-24">
        {s.ok ? (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-3">
            {stat("Contracts in registry", fmtInt(s.data.contracts_total), "from the QIE explorer + our indexer")}
            {stat("Source published", fmtInt(s.data.contracts_verified), "per the QIE explorer")}
            {stat("With a passport", fmtInt(s.data.contracts_with_passport), "live passports on this network")}
          </dl>
        ) : <p className="font-mono text-xs text-muted">Live figures are unavailable right now; nothing is shown in their place. <Link href="/status" className="underline underline-offset-4">Status →</Link></p>}
      </section>

      <section aria-labelledby="why" className="mt-20 grid gap-10 sm:mt-28 lg:grid-cols-2">
        <div>
          <h2 id="why" className="text-xs uppercase tracking-wider text-muted">The problem</h2>
          <p className="display mt-4 text-[clamp(30px,3.6vw,48px)]">A contract address is a 40‑character string. It does not say who deployed it, or whether they still stand behind it.</p>
        </div>
        <div className="lg:pt-10">
          <h2 className="text-xs uppercase tracking-wider text-muted">What Roski adds</h2>
          <ul className="mt-4 space-y-4 text-[15px] text-text/90">
            <li className="border-l border-accent/60 pl-4">A unique, human name bound to the address on-chain — not a label in someone’s database.</li>
            <li className="border-l border-accent/60 pl-4">An honest ownership signal: owner-verified when the contract’s <span className="font-mono text-sm">owner()</span> matched the claimant, self-declared otherwise.</li>
            <li className="border-l border-line pl-4 text-muted">Published source is a separate check. It never stands in for ownership, and Roski never calls a contract “unverified”.</li>
          </ul>
        </div>
      </section>

      <section aria-labelledby="how" data-pin className="mt-20 sm:mt-28">
        <h2 id="how" className="text-xs uppercase tracking-wider text-muted">How it works</h2>
        <ol className="mt-6 grid gap-px overflow-hidden rounded-md border border-line bg-line lg:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <li key={t} data-step className="bg-bg p-6 sm:p-8">
              <span className="font-mono text-xs text-accent">0{i + 1}</span>
              <h3 className="display mt-3 text-4xl">{t}</h3>
              <p className="mt-3 text-sm leading-6 text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="active" className="mt-20 sm:mt-28">
        <div className="flex items-end justify-between gap-4">
          <h2 id="active" className="display text-[clamp(30px,3.6vw,48px)]">Most active right now</h2>
          <Link href="/explore" className="shrink-0 text-sm text-muted hover:text-text">All contracts →</Link>
        </div>
        {top.ok && top.data.length ? (
          <ol className="mt-6 divide-y divide-line border-y border-line">
            {top.data.map((c) => (
              <li key={c.address}>
                <Link href={`/p/${c.address}`} className="grid grid-cols-[1fr_auto] items-center gap-4 py-4 hover:bg-surface sm:px-2">
                  <span className="min-w-0">
                    <span className="block truncate text-text">{c.name ?? <span className="text-muted">Unnamed contract</span>}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5"><span className="font-mono text-xs text-muted">{shortAddr(c.address)}</span>
                      <Badge {...identityBadge(c.identity_status)} /><Badge {...sourceBadge(c.is_verified)} /></span>
                  </span>
                  <span className="text-right font-mono text-sm text-text tabular">{fmtInt(c.tx_count_indexed)}
                    <span className="block text-[11px] text-muted">txs · {relTime(c.last_active_at, nowTs)}</span></span>
                </Link>
              </li>
            ))}
          </ol>
        ) : <p className="mt-6 text-sm text-muted">No activity to show{top.ok ? " in the indexed window." : ` (${top.code}).`}</p>}
      </section>

      <section aria-labelledby="dev" className="mt-20 grid gap-8 sm:mt-28 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <h2 id="dev" className="display text-[clamp(30px,3.6vw,48px)]">One call from your code.</h2>
          <p className="mt-4 max-w-md text-sm leading-6 text-muted">REST API v1, a TypeScript SDK, a CLI and an SVG badge. Unclaimed contracts resolve with <span className="font-mono">claimed: false</span> and HTTP 200 — never a 404.</p>
          <Link href="/docs" className="mt-6 inline-block text-sm text-accent underline-offset-4 hover:underline">Read the docs →</Link>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Code label="CLI" code={"npx roski resolve 0x…\nnpx roski check 0x…"} />
          <Code label="TypeScript" code={'import { resolve } from "@roski/sdk";\n\nconst p = await resolve("0x…");\nif (p.claimed) console.log(p.name, p.owner, p.owner_verified);'} />
        </div>
      </section>

      <Freshness meta={meta} windowHours={s.ok ? s.data.window_hours : null} quiet />
    </div>
  );
}
