import type { Metadata } from "next";
import Link from "next/link";
import { api, API_URL } from "@/lib/api";
import { fmtInt, identityBadge, relTime, shortAddr, sourceBadge } from "@/lib/format";
import { HeroFlow, type HeroEdge, type HeroNode } from "@/components/fx/hero-flow";
import { CountUp } from "@/components/fx/count-up";
import { Badge } from "@/components/badge";
import { Code } from "@/components/code";
import { Freshness } from "@/components/freshness";
import { ROSKI_CONTRACTS } from "@/lib/contracts";
import { ScanBox } from "@/components/fx/scan-box";
import { LiveBlock } from "@/components/fx/live-block";
import { Beam } from "@/components/fx/beam";
import { SectionHead, I } from "@/components/section-head";
import { CheckForm } from "@/components/check-form";
import { Mark } from "@/components/nav";
import { Tabs } from "@/components/fx/tabs";
import { Terminal } from "@/components/fx/terminal";
import { Decrypt } from "@/components/fx/decrypt";
import { SigningDesk } from "@/components/fx/signing-desk";
import { buildGuards } from "@/lib/guards";
import { AtlasMap } from "@/components/atlas/atlas-map";
import { GlideList } from "@/components/fx/glide-list";
import { readSecurity } from "@/lib/chain";

// Rendered in the background at most every 15 s and served from the cache, so the chain reads below never hold a
// visitor up. Every figure on the page says which block it reflects.
export const revalidate = 15;
export const metadata: Metadata = {
  title: { absolute: "Roski — verifiable names for QIE contracts" },
  description: "A registry that gives every deployed QIE smart contract a verifiable name and owner: live activity, on-chain passports, an API, SDK and CLI.",
};

const FLOW_EDGES: HeroEdge[] = [{ from: "chain", to: "core", label: "blocks" }, { from: "explorer", to: "core", label: "seed" }, { from: "core", to: "db" },
  { from: "core", to: "web" }, { from: "core", to: "sdk" }, { from: "core", to: "badge" }, { from: "web", to: "you" }, { from: "sdk", to: "you" }, { from: "badge", to: "you" }];

const SAFETY = "Verified source code means the source was published. It does not mean the owner controls this contract or that it is safe.";

export default async function Home() {
  const passport = ROSKI_CONTRACTS[0].address;
  const [s, top, claimed, demo, sum, atlas] = await Promise.all([
    api.stats(), api.contracts("sort=activity&limit=6"), api.contracts("identity=claimed&sort=recent&limit=12"), api.resolve(passport, 15),
    api.summary(), api.atlas(),
  ]);
  const latestItem = claimed.ok ? claimed.data[0] : undefined;
  const latestRes = latestItem ? await api.resolve(latestItem.address, 15) : null;
  const latest = latestItem && latestRes?.ok && latestRes.data.owner
    ? { address: latestItem.address as `0x${string}`, name: latestItem.name ?? "", owner: latestRes.data.owner as `0x${string}`, ownerVerified: latestRes.data.owner_verified } : null;
  const sec = await readSecurity(latest);
  const claimedList = claimed.ok ? claimed.data : [];
  const guards = buildGuards(sec, latest, claimedList);
  const meta = s.ok ? s.meta : top.ok ? top.meta : null;
  const nowTs = s.ok && s.data.last_sync ? Math.floor(Date.parse(s.data.last_sync) / 1000) : undefined;
  const names = claimed.ok ? claimed.data.map((c) => c.name).filter((n): n is string => !!n) : [];
  // the CLI's exact `roski check` output, built from the live resolve answer
  const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
  // hero system map: the nodes and edges of /docs/architecture (System map); details quote that page and the docs
  const st = s.ok ? s.data : null;
  const flowNodes: HeroNode[] = [
    // layout after the reference card: the source sits at mid-height and pokes past the card's left edge
    { id: "chain", x: 40, y: 170, label: "QIE mainnet", sub: `chain ${st?.chain_id ?? 1990}`, tone: "accent",
      detail: "Passports live on chain. The indexer reads their events, and every check also reads the passport live with resolve()." },
    { id: "explorer", x: 120, y: 256, label: "QIE explorer", sub: "seed + verified",
      detail: "Seeds the registry with known contracts and reports which ones have published source code." },
    { id: "core", x: 310, y: 150, w: 150, label: "Indexer + API", sub: st ? `#${fmtInt(st.indexed_through)}` : "indexer",
      detail: "One process indexes QIE mainnet into SQLite and serves the API. Blocks arrive in batches of five; the checkpoint only moves over a contiguous run." },
    { id: "db", x: 310, y: 262, label: "SQLite (WAL)", sub: "Railway volume",
      detail: "Holds exactly the last 72 hours of activity. Each commit moves the window start and prunes older blocks in the same transaction." },
    { id: "web", x: 530, y: 60, label: "Website", sub: "Next.js · Vercel", detail: "This site. It reads the same API as everyone else." },
    { id: "sdk", x: 530, y: 150, label: "SDK + CLI", sub: "from a clone", detail: "A TypeScript SDK and a CLI over the API. The CLI runs from a clone of the repo; it is not on npm yet." },
    { id: "badge", x: 530, y: 240, label: "Badge + REST", sub: "/api/v1", detail: "A public REST API and an SVG badge. Unclaimed contracts answer claimed: false with HTTP 200." },
    { id: "you", x: 690, y: 150, w: 100, label: "You", sub: "read-only", detail: "Checking a contract needs no wallet. Only claiming a name takes a signature." },
  ];
  const termOut = !demo.ok ? [`error: ${demo.message}`]
    : demo.data.claimed && demo.data.owner
      ? [`Passport found — “${demo.data.name}” held by ${short(demo.data.owner)} (${demo.data.owner_verified ? "owner() matched at claim" : "self-declared"})`, SAFETY]
      : ["No passport — nobody has claimed this contract on Roski. That says nothing about whether it is safe.", SAFETY];


  return (
    <div>
      {/* Hero: the scan is the point of the page */}
      <section aria-labelledby="hero" className="relative -mx-4 px-4 pb-16 pt-14 sm:-mx-6 sm:px-6 sm:pt-24 lg:-mx-10 lg:px-10">
        <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0" />
        <div className="relative grid gap-12 lg:grid-cols-[1.05fr_1fr] lg:items-center">
          <div>
            <Link href="/status" className="eyebrow hover:border-text" data-live={s.ok ? "" : undefined}>{s.ok ? "Live on QIE mainnet" : "QIE mainnet"} · chain 1990</Link>
            <h1 id="hero" className="display h1 mt-7">
              <span className="block overflow-hidden pb-[0.08em]"><span className="hero-line block">Every QIE contract</span></span>
              <span className="block overflow-hidden pb-[0.12em]"><span className="hero-line hero-line-2 block">deserves a name you</span></span>
              <span className="block overflow-hidden pb-[0.12em]"><span className="hero-line hero-line-3 block">can <I>verify.</I></span></span>
            </h1>
            <p className="lede on-field mt-7 max-w-[48ch]">
              Roski gives a deployed contract an on-chain passport: a unique name, who claimed it, and whether the contract&apos;s own <span className="font-mono text-[15px] text-text">owner()</span> agreed.
            </p>
            {/* The contract check sits where the reference puts its call to action: the first thing to do here */}
            <div className="mt-8 max-w-xl"><ScanBox names={names} /></div>
            <p className="mono-label on-field mt-5 !text-muted">no wallet needed to check / free API / MIT licensed / <Link href="/atlas" className="text-muted underline underline-offset-4 hover:text-text">open the atlas</Link></p>
          </div>
          <div className="min-w-0">
            <HeroFlow title="How Roski reads QIE" meta={`${flowNodes.length} steps / 3 readers`} nodes={flowNodes} edges={FLOW_EDGES}
              live={s.ok} status={s.ok ? { node: "core", text: `lag ${fmtInt(s.data.lag_blocks)} blocks` } : undefined}
              runs={top.ok ? top.data.slice(0, 3).map((c) => ({
                id: c.address,
                time: c.last_active_at ? new Date(c.last_active_at * 1000).toISOString().slice(11, 19) : "—",
                label: c.name ?? shortAddr(c.address),
                right: `${c.tx_count_indexed.toLocaleString("en-US")} txs`,
                href: `/p/${c.address}`,
              })) : []}
              caption={s.ok
                ? <>Live: head <span className="font-mono text-text">#{fmtInt(s.data.head_block)}</span>, lag <span className="font-mono text-text">{fmtInt(s.data.lag_blocks)}</span> blocks, <span className="font-mono text-text">{fmtInt(s.data.contracts_total)}</span> contracts, <span className="font-mono text-text">{fmtInt(s.data.contracts_with_passport)}</span> passports. Drag the map, or hover a step.</>
                : <>The live figures are unavailable right now. Hover a step to read what it does.</>} />
          </div>
        </div>
        {/* Roski's own contracts, as the strip of things it connects */}
        <ul aria-label="Roski contracts on QIE mainnet" className="relative mt-16 grid gap-3 border-t border-line pt-6 sm:grid-cols-3">
          {ROSKI_CONTRACTS.map((c) => (
            <li key={c.address}>
              <Link href={`/check/${c.address}`} className="group flex items-baseline justify-between gap-3 rounded-panel px-1 py-1.5">
                <span className="text-[15px] font-medium text-text group-hover:text-accent">{c.name}</span>
                <span className="font-mono text-[13px] text-faint">{shortAddr(c.address)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Live figures */}
      <section aria-labelledby="figures" className="pt-[var(--space-section)]">
        <SectionHead id="figures" eyebrow="live registry"
          title={<>Counted from the chain, <I>not</I> estimated.</>}
          lede="Read from the Roski indexer on every request. If the API is down this section says so and shows nothing in place of the numbers." />
        {s.ok && sum.ok ? (
          <div className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
            {/* Three numbers, three meanings. The server renders the real values; CountUp only replays them on screen. */}
            {([["known", sum.data.known, "contracts in the registry, from the QIE explorer and our indexer", "/directory?filter=all"],
               ["named", sum.data.named, "have a passport or a proposed name in RoskiDirectory", "/directory"],
               ["owner-verified", sum.data.owner_verified, "passports whose owner() matched the claimant", "/directory?filter=verified"]] as const).map(([l, v, n, h], i) => (
              <Link key={l} href={h} className={`group block reveal ${i === 1 ? "reveal-2" : i === 2 ? "reveal-3" : ""}`}>
                <p className="mono-label">{l}</p>
                <p className="mt-4 text-[clamp(44px,5vw,64px)] font-semibold leading-none tracking-[-0.04em] text-text tabular group-hover:text-accent"><CountUp value={v} delay={i * 150} testId={`summary-${l}`} /></p>
                <p className="mt-4 max-w-[30ch] font-mono text-[13px] leading-5 text-muted">{n}</p>
              </Link>
            ))}
            <div className="card reveal reveal-3 p-5">
              <p className="mono-label">indexed through block</p>
              <p className="mt-4 font-mono text-[26px] leading-none tracking-[-0.02em] text-accent"><LiveBlock initial={s.meta.indexed_block} /></p>
              <p className="mt-4 font-mono text-[13px] leading-5 text-muted">updates every few seconds from the indexer</p>
            </div>
          </div>
        ) : (
          <p className="py-12 text-sm text-muted">Live figures are unavailable right now; nothing is shown in their place. <Link href="/status" className="underline underline-offset-4">See status</Link></p>
        )}
      </section>

      {/* Accent interlude: the one distinction the whole product exists for */}
      <section aria-label="What a check tells you" className="interlude py-[var(--space-section)]">
        <div className="interlude-panel flex min-h-[46vh] flex-col items-center justify-center px-6 py-16 text-center">
          <div className="interlude-copy">
            <p className="font-mono text-[13px] opacity-90">the distinction roski keeps</p>
            <p className="display mx-auto mt-4 max-w-[22ch] text-[clamp(30px,4.4vw,56px)]">Published source is <I>not</I> a known owner.</p>
            <p className="mx-auto mt-5 max-w-[52ch] text-[16px] leading-7 opacity-85">An explorer badge says the code was uploaded. Roski records who claimed the contract and whether its own owner() agreed. Neither one means it is safe.</p>
          </div>
        </div>
      </section>

      {/* Roski Atlas — the live relationship map */}
      {atlas.ok && (
        <section aria-labelledby="atlas">
          <SectionHead id="atlas" eyebrow="roski atlas"
            title={<>Every wallet and contract on QIE, <I>mapped.</I></>}
            lede={<>{atlas.data.totals.contracts.toLocaleString("en-US")} contracts, {atlas.data.totals.wallets.toLocaleString("en-US")} wallets and every call and deployment between them. Contracts are living cells, wallets are rectangles. Drag them, zoom in, follow a deployer to everything it shipped.</>}
            action={<Link href="/atlas" className="btn-line"><span className="roll" data-label="Open the full map →"><span>Open the full map →</span></span></Link>} />
          <div className="card reveal mt-10 overflow-hidden p-2 sm:p-3"><AtlasMap data={atlas.data} compact /></div>
        </section>
      )}

      {/* How a check works */}
      <section aria-labelledby="how" className="pt-[var(--space-section)]">
        <SectionHead id="how" eyebrow="how a check works"
          title={<>One verdict, read <I>back</I> from chain.</>}
          lede={<>A claim binds one name to one address with a signed message. At claim time Roski calls the contract&apos;s own <span className="font-mono text-[15px] text-text">owner()</span>: a match is owner-verified, anything else is self-declared. A check reads both back.</>} />
        <div className="card reveal mt-10 p-4 sm:p-8"><Beam /></div>
      </section>

      {/* Signing security, read live from the passport contract */}
      <section aria-labelledby="sec" className="pt-[var(--space-section)]">
        <div className="mb-10">
          <SectionHead id="sec" eyebrow="signing security"
            title={<>One signature, <I>one</I> claim.</>}
            lede="Claiming a name takes one signed message and one transaction from the same wallet. This is the message a wallet shows for the next claim, filled with real values from QIE mainnet. Pick any protection to see which part of the message it guards." />
        </div>
        {sec.ok ? (
          <SigningDesk block={`#${Number(sec.block).toLocaleString("en-US")}`} separator={sec.separator}
            domain={[
              { key: "d.name", label: "name", value: `"${sec.domain.name}"` },
              { key: "d.version", label: "version", value: `"${sec.domain.version}"` },
              { key: "d.chainId", label: "chainId", value: String(sec.domain.chainId), note: "QIE mainnet" },
              { key: "d.contract", label: "verifyingContract", value: shortAddr(sec.domain.verifyingContract), note: "BuildPassport" },
            ]}
            message={[
              { key: "m.contract", label: "contractAddr", value: latest ? shortAddr(latest.address) : "0x…", note: latest ? `(${latest.name})` : undefined },
              { key: "m.claimant", label: "claimant", value: latest ? shortAddr(latest.owner) : "your wallet" },
              { key: "m.name", label: "name", value: '"the name you type"' },
              { key: "m.commit", label: "commitHash", value: "optional build commit" },
              { key: "m.nonce", label: "nonce", value: sec.nonce === null ? "—" : String(sec.nonce) },
              { key: "m.deadline", label: "deadline", value: "now + 30 minutes" },
            ]}
            guards={guards.map((g, i) => ({ ...g, fields: [
              ["d.name", "d.version", "d.chainId", "d.contract"],
              ["d.name", "d.version", "d.chainId", "d.contract", "m.contract", "m.claimant", "m.name", "m.commit", "m.nonce", "m.deadline"],
              ["m.nonce"], ["m.deadline"], ["m.claimant"], ["m.contract", "m.claimant"], ["m.contract"], ["d.contract"],
            ][i] ?? [] }))} />
        ) : <p className="text-sm text-muted">The live check couldn&apos;t run: {sec.reason}. Nothing is shown in its place.</p>}
      </section>

      {/* Most active */}
      <section aria-labelledby="active" className="pt-[var(--space-section)]">
        <SectionHead id="active" eyebrow="last 72 hours"
          title={<>Most <I>active</I> right now.</>}
          lede="Ranked by transactions in the indexed window. A name here is a claim, not an endorsement."
          action={<Link href="/explore" className="btn-line"><span className="roll" data-label="Open the registry"><span>Open the registry</span></span></Link>} />
        {top.ok && top.data.length ? (
          <GlideList className="card mt-10 overflow-hidden p-1" label="Most active contracts">
            {top.data.map((c, i) => (
              <li key={c.address} className={i ? "border-t border-line" : undefined}>
                <Link href={`/p/${c.address}`} className="group grid grid-cols-[2rem_1fr_auto] items-center gap-3 px-4 py-4 sm:px-6">
                  <span className="font-mono text-[13px] text-faint tabular">{String(i + 1).padStart(2, "0")}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-medium text-text group-hover:text-accent">{c.name ?? <span className="text-muted">Unnamed contract</span>}</span>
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
      <section aria-labelledby="dev" className="pt-[var(--space-section)]">
        <SectionHead id="dev" eyebrow="for developers"
          title={<>One call from <I>your</I> code.</>}
          lede={<>A REST API, a TypeScript SDK, a CLI and an SVG badge. Unclaimed contracts answer <span className="font-mono text-[15px] text-text">claimed: false</span> with HTTP 200, so you can ask about any address.</>}
          action={<Link href="/docs" className="btn-line"><span className="roll" data-label="Read the docs"><span>Read the docs</span></span></Link>} />
        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.6fr]">
          <p className="reveal max-w-[40ch] text-[15px] leading-7 text-muted">The terminal shows the real answer for BuildPassport, <Decrypt text={shortAddr(passport)} className="font-mono text-text" delay={400} />. The CLI and SDK run from a clone of the repo (<span className="font-mono text-[13px] text-text">git clone https://github.com/Aceop-001/roski &amp;&amp; cd roski &amp;&amp; npm ci</span>); they are not on npm yet.</p>
          <div className="reveal reveal-2 min-w-0">
            <Tabs label="Ways to check a contract" tabs={[
              { id: "cli", title: "CLI", body: <Terminal command={`node packages/cli/bin/roski.mjs check ${passport}`} output={termOut} /> },
              { id: "sdk", title: "SDK", body: <Code label="TypeScript" code={'// inside a clone of the repo: @roski/sdk is a workspace package, not on npm yet\nimport { resolve } from "@roski/sdk";\n\nconst p = await resolve("' + passport + '");\nif (p.claimed) console.log(p.name, p.owner, p.owner_verified);'} /> },
              { id: "api", title: "API", body: <Code label="curl" code={`curl -s ${API_URL}/resolve/${passport}`} /> },
            ]} />
          </div>
        </div>
      </section>

      {/* Closing: brand card beside the accent call to action */}
      <section aria-labelledby="close" className="grid grid-cols-1 gap-4 pt-[var(--space-section)] lg:grid-cols-[5fr_7fr]">
        <div className="card relative flex min-h-[300px] min-w-0 flex-col justify-between overflow-hidden p-7">
          <svg aria-hidden="true" viewBox="0 0 26 26" className="pointer-events-none absolute -right-10 -top-8 h-64 w-64 text-text opacity-[.07]">
            <rect x="1" y="1" width="24" height="24" rx="7" fill="none" stroke="currentColor" strokeWidth="1.4" /><rect x="7.5" y="7.5" width="11" height="11" rx="3" fill="none" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          <p className="flex items-center gap-2.5 text-[19px] font-semibold tracking-[-0.03em]"><Mark />Roski</p>
          <div>
            <p className="max-w-[30ch] text-[19px] leading-7 text-text">Names and owners for the contracts on QIE, with the proof kept on chain.</p>
            <p className="mono-label mt-6 border-t border-line pt-4">{ROSKI_CONTRACTS.length} roski contracts on mainnet, source published</p>
          </div>
        </div>
        <div className="interlude-panel on-accent flex min-w-0 flex-col justify-between p-7 sm:p-10">
          <p className="font-mono text-[13px] opacity-90">before you send funds</p>
          <div className="mt-6">
            <h2 id="close" className="display text-[clamp(32px,4vw,50px)]">Check the contract you <I>trust</I> least.</h2>
            <p className="mt-4 max-w-[52ch] text-[16px] leading-7 opacity-85">Paste any QIE address. You get one verdict: passport found, revoked, or none, plus whether the owner was verified.</p>
            <div className="mt-8 max-w-xl"><CheckForm /></div>
          </div>
        </div>
      </section>

      <Freshness meta={meta} windowHours={s.ok ? s.data.window_hours : null} quiet />
    </div>
  );
}
