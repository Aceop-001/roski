import type { Metadata } from "next";
import Link from "next/link";
import { api, API_URL } from "@/lib/api";
import { identityBadge, relTime, shortAddr, sourceBadge } from "@/lib/format";
import { Badge } from "@/components/badge";
import { Code } from "@/components/code";
import { Freshness } from "@/components/freshness";
import { ROSKI_CONTRACTS } from "@/lib/contracts";
import { GlyphRain } from "@/components/fx/glyph-rain";
import { ScanBox } from "@/components/fx/scan-box";
import { LiveBlock } from "@/components/fx/live-block";
import { Spotlight } from "@/components/fx/spotlight";
import { Beam } from "@/components/fx/beam";
import { ScrollMarquee } from "@/components/fx/marquee";
import { Tabs } from "@/components/fx/tabs";
import { Terminal } from "@/components/fx/terminal";
import { Decrypt } from "@/components/fx/decrypt";
import { SecurityScan } from "@/components/fx/security-scan";
import { buildGuards } from "@/lib/guards";
import { AtlasMap } from "@/components/atlas/atlas-map";
import { GlideList } from "@/components/fx/glide-list";
import { MotionNumber } from "@/components/fx/motion-number";
import { readSecurity } from "@/lib/chain";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { absolute: "Roski — verifiable names for QIE contracts" },
  description: "A registry that gives every deployed QIE smart contract a verifiable name and owner: live activity, on-chain passports, an API, SDK and CLI.",
};

const SAFETY = "Verified source code means the source was published. It does not mean the owner controls this contract or that it is safe.";

export default async function Home() {
  const passport = ROSKI_CONTRACTS[0].address;
  const [s, top, claimed, demo, sum, atlas] = await Promise.all([
    api.stats(), api.contracts("sort=activity&limit=6"), api.contracts("identity=claimed&sort=recent&limit=12"), api.resolve(passport),
    api.summary(), api.atlas(),
  ]);
  const latestItem = claimed.ok ? claimed.data[0] : undefined;
  const [seedTx, latestRes] = await Promise.all([
    top.ok && top.data[0] ? api.transactions(top.data[0].address, 40) : Promise.resolve(null),
    latestItem ? api.resolve(latestItem.address) : Promise.resolve(null),
  ]);
  const latest = latestItem && latestRes?.ok && latestRes.data.owner
    ? { address: latestItem.address as `0x${string}`, name: latestItem.name ?? "", owner: latestRes.data.owner as `0x${string}`, ownerVerified: latestRes.data.owner_verified } : null;
  const sec = await readSecurity(latest);
  const claimedList = claimed.ok ? claimed.data : [];
  const guards = buildGuards(sec, latest, claimedList);
  const meta = s.ok ? s.meta : top.ok ? top.meta : null;
  const nowTs = s.ok && s.data.last_sync ? Math.floor(Date.parse(s.data.last_sync) / 1000) : undefined;
  // glyph rain streams: real tx hashes from the indexed window, then registry addresses
  const seeds = [...(seedTx?.ok ? seedTx.data.map((t) => t.hash) : []), ...(top.ok ? top.data.map((c) => c.address) : [])];
  const names = claimed.ok ? claimed.data.map((c) => c.name).filter((n): n is string => !!n) : [];
  // the CLI's exact `roski check` output, built from the live resolve answer
  const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
  const termOut = !demo.ok ? [`error: ${demo.message}`]
    : demo.data.claimed && demo.data.owner
      ? [`Passport found — “${demo.data.name}” held by ${short(demo.data.owner)} (${demo.data.owner_verified ? "owner() matched at claim" : "self-declared"})`, SAFETY]
      : ["No passport — nobody has claimed this contract on Roski. That says nothing about whether it is safe.", SAFETY];

  return (
    <div>
      {/* Hero: the scan is the point of the page */}
      <section aria-labelledby="hero" className="relative -mx-4 overflow-hidden px-4 pb-14 pt-12 sm:-mx-6 sm:px-6 sm:pt-20">
        <GlyphRain seeds={seeds} className="pointer-events-none absolute inset-0 h-full w-full [mask-image:linear-gradient(180deg,black,transparent_85%)]" />
        <div className="relative">
            <Link href="/status" className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[13px] text-text hover:border-text">
              <span aria-hidden="true" className="relative flex h-2 w-2"><span className="absolute inset-0 rounded-full bg-ok motion-safe:animate-ping" /><span className="relative h-2 w-2 rounded-full bg-ok" /></span>
              Live on QIE mainnet · chain 1990
            </Link>
            <h1 id="hero" className="display mt-7 text-[clamp(46px,8.4vw,116px)]">
              <span className="block overflow-hidden"><span className="hero-line block">Every QIE contract</span></span>
              <span className="block overflow-hidden"><span className="hero-line hero-line-2 block">deserves a name</span></span>
              <span className="block overflow-hidden"><span className="hero-line hero-line-3 block">you can verify.</span></span>
            </h1>
        </div>
        <div className="relative mt-10 grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-start">
          <div>
            <p className=" max-w-[52ch] text-[17px] leading-7 text-muted">
              Roski gives a deployed contract an on-chain passport: a unique name, who claimed it, and whether the contract&apos;s own <span className="font-mono text-[15px] text-text">owner()</span> agreed.
            </p>
            <ul aria-label="Roski contracts on QIE mainnet" className="mt-6 flex flex-wrap gap-2">
              {ROSKI_CONTRACTS.map((c) => (
                <li key={c.address}>
                  <Link href={`/check/${c.address}`} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] hover:border-text">
                    <span className="font-medium text-text">{c.name}</span><span className="font-mono text-xs text-muted">{shortAddr(c.address)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <ScanBox names={names} />
        </div>
      </section>

      <div className="hatch -mx-4 sm:-mx-6" />

      {/* Live figures */}
      <section aria-label="Live registry figures" className="grid gap-3 py-10 sm:grid-cols-2 lg:grid-cols-4">
        {s.ok && sum.ok ? (<>
          {/* Three numbers, three meanings; rendered static (no count-up) so the first paint is already correct. */}
          {([["Known", sum.data.known, "Contracts in the registry, from the QIE explorer and our indexer.", "/directory?filter=all"],
             ["Named", sum.data.named, "Have a passport or a proposed name in RoskiDirectory.", "/directory"],
             ["Owner-verified", sum.data.owner_verified, "Passports whose owner() matched the claimant.", "/directory?filter=verified"]] as const).map(([l, v, n, h]) => (
            <Spotlight key={l} className="rounded-[18px] border border-line bg-surface p-5">
              <Link href={h} className="block">
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">{l}</p>
                <p className="mt-3 text-[44px] font-bold leading-none tracking-[-0.04em] text-text tabular"><MotionNumber value={v} testId={`summary-${l.toLowerCase()}`} /></p>
                <p className="mt-3 text-[12px] text-muted">{n}</p>
              </Link>
            </Spotlight>
          ))}
          <Spotlight className="rounded-[18px] border border-text bg-text p-5 text-bg">
            <p className="text-[13px] text-bg/70">Indexed through block</p>
            <p className="mt-3 font-mono text-[28px] leading-none tracking-[-0.02em]"><LiveBlock initial={s.meta.indexed_block} /></p>
            <p className="mt-3 text-[12px] text-bg/70">Updates every few seconds from our indexer.</p>
          </Spotlight>
        </>) : (
          <p className="text-sm text-muted sm:col-span-4">Live figures are unavailable right now; nothing is shown in their place. <Link href="/status" className="underline underline-offset-4">See status</Link></p>
        )}
      </section>

      {/* Roski Atlas — the live relationship map */}
      {atlas.ok && (
        <section aria-labelledby="atlas" className="border-t border-line py-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Roski Atlas</p>
              <h2 id="atlas" className="display mt-2 text-[clamp(34px,4.2vw,56px)]">Every wallet and contract on QIE, mapped.</h2>
              <p className="mt-3 max-w-[62ch] text-[15px] leading-7 text-muted">
                {atlas.data.totals.contracts.toLocaleString("en-US")} contracts, {atlas.data.totals.wallets.toLocaleString("en-US")} wallets
                and every call and deployment between them. Contracts are living cells, wallets are rectangles. Drag them, zoom in, follow a deployer to everything it shipped.
              </p>
            </div>
            <Link href="/atlas" className="btn-ink">Open the full map →</Link>
          </div>
          <AtlasMap data={atlas.data} compact />
        </section>
      )}

      {/* How a check works */}
      <section aria-labelledby="how" className="border-t border-line py-16">
        <div className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:items-center">
          <div>
            <h2 id="how" className="display text-[clamp(34px,4.2vw,56px)]">How a check works</h2>
            <p className="mt-4 max-w-[42ch] text-[15px] leading-7 text-muted">
              A claim binds one name to one address with a signed message. At claim time Roski calls the contract&apos;s own <span className="font-mono text-[13px]">owner()</span>: a match is owner-verified, anything else is self-declared. A check reads both back and returns one verdict.
            </p>
          </div>
          <div className="rounded-[22px] border border-line bg-surface p-4 sm:p-6"><Beam /></div>
        </div>
      </section>

      {/* Signing security, read live from the passport contract */}
      <section aria-labelledby="sec" className="border-t border-line py-16">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr]">
          <div className="min-w-0">
            <h2 id="sec" className="display text-[clamp(34px,4.2vw,56px)]">One signature, one claim</h2>
            <p className="mt-4 max-w-[46ch] text-[15px] leading-7 text-muted">
              Claiming a name takes one signed message and one transaction from the same wallet. This is the exact message a wallet shows for the next claim from the latest claimant, with real values from QIE mainnet.
            </p>
            {sec.ok ? (
              <div className="mt-6 overflow-hidden rounded-[18px] border border-line bg-surface font-mono text-[12.5px] leading-6">
                <div className="flex items-center justify-between border-b border-line px-4 py-2.5 font-sans text-[13px]"><span className="font-medium text-text">Signature request</span><span className="text-muted">EIP-712</span></div>
                <pre tabIndex={0} aria-label="EIP-712 typed data the wallet displays" className="overflow-x-auto px-4 py-3 text-text">{[
                  `domain   name             "${sec.domain.name}"`,
                  `         version          "${sec.domain.version}"`,
                  `         chainId          ${sec.domain.chainId}`,
                  `         verifyingContract ${shortAddr(sec.domain.verifyingContract)}`,
                  ...(latest ? [
                  `message  contractAddr     ${shortAddr(latest.address)}   (${latest.name})`,
                  `         claimant         ${shortAddr(latest.owner)}`,
                  `         name             "<the name you type>"`,
                  `         commitHash       <optional build commit>`,
                  `         nonce            ${sec.nonce}`,
                  `         deadline         now + 1800 s`] : []),
                ].join("\n")}</pre>
                <div className="border-t border-line px-4 py-3 text-[12px]">
                  <span className="font-sans text-muted">Domain separator, recomputed here and checked against the contract: </span>
                  <span className="break-all text-text"><Decrypt text={sec.separator} duration={1400} /></span>
                </div>
              </div>
            ) : <p className="mt-6 text-sm text-muted">The live check couldn&apos;t run: {sec.reason}. Nothing is shown in its place.</p>}
          </div>
          {sec.ok && <SecurityScan guards={guards} block={`#${Number(sec.block).toLocaleString("en-US")}`} />}
        </div>
      </section>

      <ScrollMarquee words={["Claim", "Verify", "Resolve"]} className="-mx-4 border-y border-line py-6 text-[clamp(64px,11vw,160px)] text-text sm:-mx-6" />

      {/* Most active */}
      <section aria-labelledby="active" className="py-16">
        <div className="flex items-end justify-between gap-4">
          <h2 id="active" className="display text-[clamp(34px,4.2vw,56px)]">Most active right now</h2>
          <Link href="/explore" className="btn-line shrink-0">Open the registry</Link>
        </div>
        {top.ok && top.data.length ? (
          <GlideList className="mt-8 overflow-hidden rounded-[18px] border border-line bg-surface p-1" label="Most active contracts">
            {top.data.map((c, i) => (
              <li key={c.address} className={i ? "border-t border-line" : undefined}>
                <Link href={`/p/${c.address}`} className="group grid grid-cols-[1fr_auto] items-center gap-4 px-4 py-4 sm:px-6">
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-medium text-text group-hover:underline group-hover:underline-offset-4">{c.name ?? <span className="text-muted">Unnamed contract</span>}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-1.5"><span className="font-mono text-xs text-muted">{shortAddr(c.address)}</span>
                      <Badge {...identityBadge(c.identity_status)} /><Badge {...sourceBadge(c.is_verified)} /></span>
                  </span>
                  <span className="text-right font-mono text-sm text-text tabular">{c.tx_count_indexed.toLocaleString("en-US")}
                    <span className="block text-[11px] text-muted">txs, 72 h · {relTime(c.last_active_at, nowTs)}</span></span>
                </Link>
              </li>
            ))}
          </GlideList>
        ) : <p className="mt-6 text-sm text-muted">No activity to show{top.ok ? " in the indexed window." : ` (${top.code}).`}</p>}
      </section>

      {/* Developers */}
      <section aria-labelledby="dev" className="grid gap-10 border-t border-line py-16 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 id="dev" className="display text-[clamp(34px,4.2vw,56px)]">One call from your code</h2>
          <p className="mt-4 max-w-[44ch] text-[15px] leading-7 text-muted">
            A REST API, a TypeScript SDK, a CLI and an SVG badge. Unclaimed contracts answer <span className="font-mono text-[13px]">claimed: false</span> with HTTP 200, so you can ask about any address.
          </p>
          <p className="mt-5 text-[13px] text-muted">The terminal shows the real answer for BuildPassport, <Decrypt text={shortAddr(passport)} className="font-mono text-text" delay={400} />. The CLI runs from a clone of the repo; it is not on npm yet.</p>
          <Link href="/docs" className="btn-line mt-6">Read the docs</Link>
        </div>
        <div className="min-w-0">
          <Tabs label="Ways to check a contract" tabs={[
            { id: "cli", title: "CLI", body: <Terminal command={`npx roski check ${passport}`} output={termOut} /> },
            { id: "sdk", title: "SDK", body: <Code label="TypeScript" code={'import { resolve } from "@roski/sdk";\n\nconst p = await resolve("' + passport + '");\nif (p.claimed) console.log(p.name, p.owner, p.owner_verified);'} /> },
            { id: "api", title: "API", body: <Code label="curl" code={`curl -s ${API_URL}/resolve/${passport}`} /> },
          ]} />
        </div>
      </section>

      <Freshness meta={meta} windowHours={s.ok ? s.data.window_hours : null} quiet />
    </div>
  );
}
