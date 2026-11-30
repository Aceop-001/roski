import type { Metadata } from "next";
import { api } from "@/lib/api";
import { fmtInt, shortAddr } from "@/lib/format";
import { readSecurity } from "@/lib/chain";
import { ROSKI_CONTRACTS, ROSKI_ROLES } from "@/lib/contracts";
import { DocShell, DocSection, Figure } from "@/components/doc-shell";
import { Flow } from "@/components/fx/flow";
import { Frontier } from "@/components/fx/frontier";
import { Sequence } from "@/components/fx/sequence";
import { Seal } from "@/components/fx/seal";
import { Weigh } from "@/components/fx/weigh";
import { MAINNET_ENDORSE } from "@/lib/endorse";

export const revalidate = 60;   // cached; the caption names the block the live values were read at
export const metadata: Metadata = { title: "Architecture", description: "How Roski works: indexer, API, contracts, claim flow and deployment — each drawn live." };

const SECTIONS = [["system", "System map"], ["indexer", "Indexer frontier"], ["window", "Rolling 72 h window"], ["lifecycle", "Passport lifecycle"],
  ["claim", "Claim sequence"], ["gate", "RoskiGate tiers"], ["endorse", "Weighted endorsements"], ["names", "Name rules & look-alikes"], ["deploy", "Deployment & authority"]] as const;

/** Steps 2–3 of the look-alike engine's normalise() (services/core/src/identity/similarity.ts), for the worked example only. */
const swap = (s: string) => s.toLowerCase().replace(/[0135$]/g, (c) => ({ "0": "o", "1": "l", "3": "e", "5": "s", $: "s" })[c]!).replace(/rn/g, "m").replace(/vv/g, "w");

export default async function Architecture() {
  const [s, claimed, revoked, sum, endorsed] = await Promise.all([api.stats(), api.contracts("identity=claimed&limit=100"), api.contracts("identity=revoked&limit=100"),
    api.summary(), api.directory("filter=endorsed&limit=100")]);
  const eTotal = sum.ok ? sum.data.endorsements_total : null, eWallets = sum.ok ? sum.data.endorsers_distinct : null;
  const eWeighted = endorsed.ok ? endorsed.data.reduce((n, r) => n + r.endorsements_weighted, 0) : null;
  const sec = await readSecurity(null);
  const st = s.ok ? s.data : null;
  const live = (v: string | number | null | undefined) => (v === null || v === undefined ? "—" : typeof v === "number" ? fmtInt(v) : v);
  const nClaimed = claimed.ok ? claimed.data.length : null, nRevoked = revoked.ok ? revoked.data.length : null;
  const nVerified = claimed.ok ? claimed.data.filter((c) => c.ownership_verified).length : null;
  const example = claimed.ok && claimed.data[0]?.name ? claimed.data[0].name : "roski-demo";

  return (
    <DocShell current="/docs/architecture" sections={SECTIONS}>
      <header>
        <p className="text-sm text-muted">Documentation</p>
        <h1 className="display mt-2 text-[clamp(42px,6vw,80px)]">Architecture</h1>
        <p className="mt-4 max-w-[64ch] text-[16px] leading-7 text-muted">
          Every diagram on this page is drawn from the running system: the numbers in them were read from our indexer and from QIE mainnet when this page was rendered
          {st ? <> (indexed through block <span className="font-mono text-text">#{live(st.indexed_through)}</span>).</> : "."}
        </p>
      </header>

      <DocSection id="system" title="System map" lede="One process indexes QIE mainnet into SQLite and serves the API; the website, SDK, CLI and badge all read that API. Passports live on chain and are read both by the indexer (events) and live (resolve).">
        <Figure caption={<>Live: head <span className="font-mono">#{live(st?.head_block)}</span>, lag <span className="font-mono">{live(st?.lag_blocks)}</span> blocks, <span className="font-mono">{live(st?.contracts_total)}</span> contracts, <span className="font-mono">{live(st?.contracts_with_passport)}</span> passports, RPC p95 <span className="font-mono">{live(st?.rpc_p95_ms)} ms</span>.</>}>
          <Flow title="System map" width={760} height={300}
            nodes={[
              { id: "chain", x: 80, y: 80, label: "QIE mainnet", about: "the chain itself; every block is read from it, nothing is written to it by the indexer.", sub: `chain ${st?.chain_id ?? 1990}`, tone: "accent" },
              { id: "explorer", x: 80, y: 220, label: "QIE explorer", about: "seeds the registry with known contracts and tells us which have published source.", sub: "seed + verified" },
              { id: "core", x: 300, y: 150, w: 150, label: "Indexer + API", about: "one process: follows blocks in order, keeps 72 hours of activity, and answers every API call.", sub: `#${live(st?.indexed_through)}` },
              { id: "db", x: 300, y: 260, label: "SQLite (WAL)", about: "the indexer's database on a persistent Railway volume; it survives restarts.", sub: "Railway volume" },
              { id: "web", x: 530, y: 60, label: "Website", about: "this site; it reads the API on the server, so your browser never talks to the indexer directly.", sub: "Next.js · Vercel" },
              { id: "sdk", x: 530, y: 150, label: "SDK + CLI", about: "the same answers for code and terminals: resolve, check and list.", sub: "from a clone" },
              { id: "badge", x: 530, y: 240, label: "Badge + REST", about: "embeddable SVG badges and the public JSON API.", sub: "/api/v1" },
              { id: "you", x: 690, y: 150, w: 100, label: "You", about: "everything you see is read-only; claiming is done by your own wallet.", sub: "read-only" },
            ]}
            edges={[{ from: "chain", to: "core", label: "blocks" }, { from: "explorer", to: "core", label: "seed" }, { from: "core", to: "db" },
                    { from: "core", to: "web" }, { from: "core", to: "sdk" }, { from: "core", to: "badge" }, { from: "web", to: "you" }, { from: "sdk", to: "you" }, { from: "badge", to: "you" }]} />
        </Figure>
      </DocSection>

      <DocSection id="indexer" title="Indexer frontier" lede="Blocks are fetched in batches of five, many in parallel, through a QIE RPC that caps JSON-RPC batches at five. Batches finish in any order; the checkpoint only moves over a contiguous run, inside one SQLite transaction per batch, so a slow or failed batch can never be skipped silently.">
        <Figure caption={<>Simulation of the rule (random completion order). Live: the real checkpoint is block <span className="font-mono">#{live(st?.indexed_through)}</span>; {live(st?.gaps)} gaps and {live(st?.reorgs_24h)} reorgs recorded in 24 h.</>}>
          <Frontier />
        </Figure>
      </DocSection>

      <DocSection id="window" title="Rolling 72 h window" lede="Activity counts cover exactly the last 72 hours: 71,681 blocks at QIE's measured 3.616 s block time. Each commit moves the window start and prunes older blocks in the same transaction, then recounts the affected contracts.">
        <Figure caption={<>Live: blocks <span className="font-mono">#{live(st?.window_start_block)}</span> → <span className="font-mono">#{live(st?.indexed_through)}</span> = <span className="font-mono">{live(st?.window_blocks)}</span> blocks held.</>}>
          <div aria-hidden="true" className="relative h-16 overflow-hidden rounded-lg border border-line bg-surface-2">
            <div className="absolute inset-y-0 left-[12%] right-[4%] rounded-md border border-accent bg-accent/10" />
            <div className="window-slide absolute inset-y-0 w-full" style={{ backgroundImage: "repeating-linear-gradient(90deg, transparent 0 11px, var(--line) 11px 12px)" }} />
            <span className="absolute left-[12%] top-1 ml-2 font-mono text-[11px] text-accent">#{live(st?.window_start_block)}</span>
            <span className="absolute right-[4%] bottom-1 mr-2 font-mono text-[11px] text-accent">#{live(st?.indexed_through)}</span>
            <span className="absolute left-2 bottom-1 font-mono text-[11px] text-muted">pruned</span>
          </div>
        </Figure>
      </DocSection>

      <DocSection id="lifecycle" title="Passport lifecycle" lede="A passport's token id is the contract address itself, so a contract has at most one. It is soulbound. Revoking burns it and frees the name; only the last holder can re-claim, which re-mints the same id.">
        <Figure caption={<>Live from the registry: {live(nClaimed)} claimed ({live(nVerified)} owner-verified), {live(nRevoked)} revoked.</>}>
          <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
            <Flow title="Passport lifecycle" width={600} height={200}
              nodes={[{ id: "u", x: 70, y: 100, w: 110, label: "Unclaimed", about: "no passport yet; anyone who controls a wallet can claim a name for it.", sub: "no passport" },
                      { id: "v", x: 280, y: 45, w: 150, label: "Owner-verified", about: "the contract's owner() matched the wallet that claimed it.", sub: "owner() == claimant", tone: "accent" },
                      { id: "s", x: 280, y: 155, w: 150, label: "Self-declared", about: "claimed, but owner() didn't match (or doesn't exist); labelled honestly.", sub: "owner() differs", tone: "accent" },
                      { id: "r", x: 510, y: 100, w: 120, label: "Revoked", about: "burned by the holder or the admin; the name is free again and only the last holder can re-claim.", sub: "name freed" }]}
              edges={[{ from: "u", to: "v", label: "claim" }, { from: "u", to: "s", label: "claim" }, { from: "v", to: "r" }, { from: "s", to: "r" }, { from: "r", to: "s", dashed: true, label: "re-claim" }]} />
            <div className="flex gap-3 justify-self-center"><Seal name="owner-verified" verified size={96} /><Seal name="self-declared" verified={false} size={96} /></div>
          </div>
        </Figure>
      </DocSection>

      <DocSection id="claim" title="Claim sequence" lede="One signature and one transaction, both from your own wallet. Roski never holds a key and never relays a signature. Whether that wallet is the contract's owner() decides owner-verified or self-declared.">
        <Figure caption="The eight steps light up in order. Steps 3–7 happen inside one transaction; any failed check reverts all of it.">
          <Sequence />
        </Figure>
      </DocSection>

      <DocSection id="gate" title="RoskiGate tiers" lede="A read-only contract other protocols call: isEligible(who, tier). Every dependency call is a 30,000-gas staticcall; reverts, empty or malformed answers count as false, and the gate itself never reverts.">
        <Figure caption={<>Live wiring: passport {shortAddr(ROSKI_CONTRACTS[0].address)}, validators {shortAddr(ROSKI_CONTRACTS[1].address)}, gate {shortAddr(ROSKI_CONTRACTS[2].address)}, QUSDC 0x3F43…5DA5 (6 decimals), QIE ID reverse resolver 0x76ec…171e.</>}>
          <Flow title="RoskiGate tiers" width={760} height={250}
            nodes={[{ id: "t1", x: 110, y: 70, w: 170, label: "Tier 1 · Named", about: "has a Roski passport name or a validator name.", sub: "passport or validator name" },
                    { id: "t2", x: 380, y: 70, w: 170, label: "Tier 2 · Pro", about: "Tier 1, and holds at least 25 QUSDC.", sub: "named + ≥ 25 QUSDC", tone: "accent" },
                    { id: "t3", x: 650, y: 70, w: 170, label: "Tier 3 · Protocol", about: "Tier 2, and has a QIE ID or a validator name.", sub: "Pro + QIE ID or validator", tone: "accent" },
                    { id: "q", x: 380, y: 190, w: 150, label: "QUSDC.balanceOf", about: "the balance read RoskiGate makes, capped at 30,000 gas.", sub: "30k gas cap" },
                    { id: "id", x: 650, y: 190, w: 150, label: "QIE ID resolve()", about: "the QIE ID reverse lookup, capped at 30,000 gas.", sub: "30k gas cap" }]}
            edges={[{ from: "t1", to: "t2", label: "and" }, { from: "t2", to: "t3", label: "and" }, { from: "q", to: "t2" }, { from: "id", to: "t3" }]} />
        </Figure>
      </DocSection>

      <DocSection id="endorse" title="Weighted endorsements" lede="Any wallet can endorse a contract once on RoskiEndorse, and revoke it later. Every endorsement counts in the total. Only endorsers with their own history on QIE count in the weighted number that ranks the directory, so a batch of brand-new wallets adds to the total but doesn't move the ranking.">
        <Figure caption={<>Live: {live(eTotal)} endorsements from {live(eWallets)} wallets, {live(eWeighted)} weighted, read from the indexer when this page was rendered. RoskiEndorse {shortAddr(MAINNET_ENDORSE.toLowerCase())}.</>}>
          <Flow title="Weighted endorsements" width={760} height={260}
            nodes={[{ id: "w", x: 90, y: 70, w: 130, label: "Any wallet", about: "connects on the contract's page and presses Endorse; one endorsement per wallet per contract.", sub: "endorse(target)" },
                    { id: "e", x: 290, y: 70, w: 150, label: "RoskiEndorse", about: "stores who endorsed what and emits Endorsed / EndorsementRevoked. No owner, no fees, no admin.", sub: shortAddr(MAINNET_ENDORSE.toLowerCase()), tone: "accent" },
                    { id: "i", x: 500, y: 70, w: 150, label: "Indexer", about: "reads both events in 10,000-block chunks and keeps one row per endorser and contract; a revoke switches the row off.", sub: `${live(eTotal)} active` },
                    { id: "t", x: 470, y: 200, w: 250, label: "Own history on QIE?", about: "the endorser has an indexed transaction of its own that calls or deploys a contract in the registry. Calls to RoskiEndorse don't count.", sub: "calls or deploys a registry contract" },
                    { id: "c", x: 690, y: 70, w: 120, label: "Total", about: "every active endorsement.", sub: live(eTotal) },
                    { id: "g", x: 690, y: 200, w: 120, label: "Weighted", about: "endorsements from wallets with their own history; this ranks the directory's Most endorsed view.", sub: live(eWeighted), tone: "ok" }]}
            edges={[{ from: "w", to: "e", label: "tx" }, { from: "e", to: "i", label: "events" }, { from: "i", to: "c" }, { from: "i", to: "t", label: "per endorser" }, { from: "t", to: "g", label: "yes" }]} />
        </Figure>
        <Figure caption={<>The four endorsers from the test suite (services/core/test/endorse.test.ts), weighed by the same rule the indexer runs. Pick one.</>}>
          <Weigh />
        </Figure>
        <p className="max-w-[68ch] text-[14px] leading-7 text-muted">
          <span className="text-text">What it does not do:</span> it can&apos;t tell a person from a script. Any wallet with real activity counts, including
          wallets a team controls. Our own ten algorithm wallets each deployed a contract, so they would count as weighted. None of them endorses anything.
          The rule filters out throwaway wallets and makes faking the ranking cost real activity; it is not proof of personhood.
          The flag is fixed when an endorsement is indexed, so it doesn&apos;t fade when the 72 h activity window moves on.
        </p>
      </DocSection>

      <DocSection id="names" title="Name rules & look-alikes" lede="Names are 1–64 characters of a–z, 0–9 and inner hyphens, unique across Roski. Because names are first-come, /check warns when a live name is close to another: it normalises look-alike characters, then compares.">
        <Figure caption={<>Worked example on a live name. The warning is advice, never a block.</>}>
          <ol className="grid gap-3 font-mono text-[13px] sm:grid-cols-4">
            {[["name", example], ["lowercase", example.toLowerCase()], ["0→o 1→l 3→e 5→s, rn→m vv→w", swap(example)], ["strip to a–z 0–9", swap(example).replace(/[^a-z0-9]/g, "")]].map(([k, v], i) => (
              <li key={k} className="rounded-lg border border-line bg-bg p-3"><p className="font-sans text-[12px] text-muted">{i + 1}. {k}</p><p className="mt-1 break-all text-text">{v}</p></li>
            ))}
          </ol>
          <p className="mt-4 text-[13px] text-muted">Then, against every other live name: a digit swap, a hyphen-only difference, a prefix or suffix, or an edit distance of at most 2 raises one amber warning on /check.</p>
        </Figure>
      </DocSection>

      <DocSection id="deploy" title="Deployment & authority" lede="The website runs on Vercel, the indexer and API on Railway with a persistent volume, and the contracts on QIE mainnet. The throwaway deployer handed every role to the owner's wallet and renounced its own.">
        <Figure caption={sec.ok
          ? <>Read from chain at block <span className="font-mono">#{fmtInt(Number(sec.block))}</span>: deployer {shortAddr(ROSKI_ROLES.deployer)} admin = <span className="font-mono">{String(sec.deployerIsAdmin)}</span>; owner {shortAddr(ROSKI_ROLES.owner)} admin = <span className="font-mono">{String(sec.ownerIsAdmin)}</span>; {String(sec.totalClaims)} claims in total.</>
          : <>Live role read unavailable: {sec.reason}.</>}>
          <Flow title="Deployment and authority" width={760} height={250}
            nodes={[{ id: "v", x: 100, y: 70, label: "Vercel", about: "hosts the website.", sub: "website" }, { id: "r", x: 100, y: 180, label: "Railway", about: "hosts the indexer, the API and its database volume.", sub: "API + indexer + volume" },
                    { id: "bp", x: 400, y: 60, w: 150, label: "BuildPassport", about: "the soulbound passport contract; source verified on the explorer.", sub: shortAddr(ROSKI_CONTRACTS[0].address), tone: "accent" },
                    { id: "vn", x: 400, y: 125, w: 150, label: "ValidatorNames", about: "lets a validator name its own signing key.", sub: shortAddr(ROSKI_CONTRACTS[1].address) },
                    { id: "g", x: 400, y: 190, w: 150, label: "RoskiGate", about: "a read-only contract other protocols call to gate access by identity.", sub: shortAddr(ROSKI_CONTRACTS[2].address) },
                    { id: "o", x: 660, y: 60, w: 150, label: "Owner wallet", about: "holds the admin, pauser and attestor roles.", sub: `${shortAddr(ROSKI_ROLES.owner)} · admin`, tone: "ok" },
                    { id: "d", x: 660, y: 180, w: 150, label: "Deployer", about: "a throwaway key that deployed the contracts and then gave up every role.", sub: `${shortAddr(ROSKI_ROLES.deployer)} · no role` }]}
            edges={[{ from: "v", to: "r", label: "server-side reads" }, { from: "r", to: "bp", label: "events + reads" }, { from: "r", to: "vn" }, { from: "o", to: "bp", label: "admin · pause · attest" }, { from: "d", to: "g", dashed: true, label: "deployed, then renounced" }]} />
        </Figure>
      </DocSection>
    </DocShell>
  );
}
