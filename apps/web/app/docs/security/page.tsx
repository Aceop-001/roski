import type { Metadata } from "next";
import { api } from "@/lib/api";
import { readSecurity } from "@/lib/chain";
import { buildGuards } from "@/lib/guards";
import { shortAddr } from "@/lib/format";
import { ROSKI_CONTRACTS } from "@/lib/contracts";
import { SAFETY_NOTE } from "@/lib/verdict";
import { DocShell, DocSection, Figure } from "@/components/doc-shell";
import { SecurityScan } from "@/components/fx/security-scan";
import { Flow } from "@/components/fx/flow";

export const revalidate = 60;   // cached; the evidence on this page names the block it was read at
export const metadata: Metadata = { title: "Security", description: "Roski's threat model, the measures at each layer, the evidence behind them, and live on-chain checks." };

const SECTIONS = [["scope", "What Roski claims"], ["live", "Live checks"], ["threats", "Threat model"], ["layers", "Measures by layer"],
  ["evidence", "Evidence"], ["limits", "Known limits"], ["report", "Reporting an issue"]] as const;

const THREATS = [
  ["Someone names a contract they don't control", "Anyone can claim, but at claim time the contract's own owner() is compared with the claimant. Only a match is owner-verified; anything else is labelled self-declared on every surface, and the admin role can revoke misleading names."],
  ["A signature is replayed, reused or relayed", "EIP-712 domain pins chain 1990 and the passport address; a per-wallet nonce is consumed; a 30-minute deadline; recover(sig) must equal msg.sender."],
  ["A look-alike name tricks a user", "Names are unique, lowercase, 1–64 of a–z 0–9 and inner hyphens. /check normalises look-alike characters and warns on near matches."],
  ["A passport is bought or moved to a scam contract", "Soulbound (ERC-5192): every wallet-to-wallet transfer reverts with Soulbound(). The token id is the contract address, so it can't point anywhere else."],
  ["A hostile owner() or dependency griefs the call", "Every external read is a staticcall capped at 30,000 gas; reverts, empty or malformed answers are treated as no match. RoskiGate never reverts."],
  ["An admin key is compromised", "The deployer renounced every role on chain. Admin, pauser and attestor sit with one owner wallet; pause stops new claims but cannot move or rewrite passports."],
  ["The API is flooded", "60 requests/min per IP, burst 20, with Retry-After; client IP is taken from the platform's trusted hop, not a forgeable header."],
  ["The indexer silently skips or double-counts blocks", "Checkpoint moves only over a contiguous run, one SQLite transaction per batch; reorgs are detected by parent hash and rolled back."],
] as const;

export default async function Security() {
  const claimed = await api.contracts("identity=claimed&sort=recent&limit=100");
  const list = claimed.ok ? claimed.data : [];
  const first = list[0];
  const res = first ? await api.resolve(first.address, 60) : null;
  const latest = first && res?.ok && res.data.owner
    ? { address: first.address as `0x${string}`, name: first.name ?? "", owner: res.data.owner as `0x${string}`, ownerVerified: res.data.owner_verified } : null;
  const sec = await readSecurity(latest);
  const guards = buildGuards(sec, latest, list);

  return (
    <DocShell current="/docs/security" sections={SECTIONS}>
      <header>
        <p className="text-sm text-muted">Documentation</p>
        <h1 className="display mt-2 text-[clamp(42px,6vw,80px)]">Security</h1>
        <p className="mt-4 max-w-[64ch] text-[16px] leading-7 text-muted">What Roski protects, how, and the evidence. The live checks below are read from QIE mainnet each time this page renders.</p>
      </header>

      <DocSection id="scope" title="What Roski claims" lede="Roski answers one question: who named this contract, and does its owner() agree. It does not audit code and it does not rate risk.">
        <p className="max-w-[68ch] rounded-panel border border-warn/40 bg-warn/5 p-4 text-[14px] leading-6 text-text">{SAFETY_NOTE}</p>
      </DocSection>

      <DocSection id="live" title="Live checks" lede="The same eight guards as the home page, each with a value read from chain just now.">
        {sec.ok ? <SecurityScan guards={guards} block={`#${Number(sec.block).toLocaleString("en-US")}`} />
          : <p className="rounded-panel border border-danger/40 p-4 text-[14px] text-danger">Live read unavailable: {sec.reason}. Nothing is shown rather than a stale value.</p>}
      </DocSection>

      <DocSection id="threats" title="Threat model" lede="What could go wrong, and what stops it.">
        <ol className="grid gap-3 md:grid-cols-2">
          {THREATS.map(([t, m], i) => (
            <li key={t} className="rounded-panel border border-line bg-surface-a p-5">
              <p className="font-mono text-[12px] text-accent">T{i + 1}</p>
              <p className="mt-1 font-semibold">{t}</p>
              <p className="mt-2 text-[14px] leading-6 text-muted">{m}</p>
            </li>
          ))}
        </ol>
      </DocSection>

      <DocSection id="layers" title="Measures by layer" lede="Each layer only trusts what the layer below can prove.">
        <Figure caption={<>Contracts: BuildPassport {shortAddr(ROSKI_CONTRACTS[0].address)}, ValidatorNames {shortAddr(ROSKI_CONTRACTS[1].address)}, RoskiGate {shortAddr(ROSKI_CONTRACTS[2].address)} — all three source-verified on the QIE explorer.</>}>
          <Flow title="Security layers" width={760} height={250}
            nodes={[{ id: "web", x: 100, y: 70, w: 150, label: "Website", about: "shows the message and asks your wallet to sign; it holds no keys and sets no cookies.", sub: "no keys · no cookies" },
                    { id: "w", x: 310, y: 70, w: 150, label: "Your wallet", about: "signs and sends the claim itself; your keys never leave it.", sub: "keys never leave it", tone: "ok" },
                    { id: "c", x: 530, y: 70, w: 170, label: "BuildPassport", about: "checks domain, nonce, deadline and signer, then mints a soulbound passport.", sub: "EIP-712 · nonce · soulbound", tone: "accent" },
                    { id: "api", x: 100, y: 190, w: 150, label: "API", about: "read-only and rate-limited; it can't change anything on chain.", sub: "read-only · rate-limited" },
                    { id: "o", x: 530, y: 190, w: 150, label: "Your contract's owner()", about: "asked once at claim time, with a 30,000-gas cap.", sub: "staticcall · 30k gas cap" }]}
            edges={[{ from: "web", to: "w", dashed: true, label: "asks to sign" }, { from: "w", to: "c", label: "signs + submits" }, { from: "c", to: "o" }, { from: "api", to: "web", label: "reads" }]} />
        </Figure>
        <div className="grid gap-3 md:grid-cols-3">
          {[["Contracts", ["Solidity 0.8.24, OpenZeppelin v5.0.2", "Checks before effects; custom errors", "Role split: admin, pauser, attestor", "Pause blocks claims, never passports"]],
            ["API & indexer", ["Read-only: no write route is public", "Parameterised SQL only", "Per-IP rate limit with Retry-After", "Health tells the truth (503 when behind)"]],
            ["Website", ["Injected wallet only; Roski holds no key", "Server-side chain reads; no third-party scripts", "No analytics, no cookies", "Every number traceable to its source"]]].map(([h, items]) => (
            <div key={h as string} className="rounded-panel border border-line bg-surface-a p-5">
              <p className="font-semibold">{h as string}</p>
              <ul className="mt-3 space-y-2 text-[14px] text-muted">{(items as string[]).map((x) => <li key={x} className="flex gap-2"><span aria-hidden="true" className="text-ok">✓</span>{x}</li>)}</ul>
            </div>
          ))}
        </div>
      </DocSection>

      <DocSection id="evidence" title="Evidence" lede="Reproducible from the repository. Test counts are from a run on 2026-11-30; the full logs are in docs/AUDIT.md.">
        <div tabIndex={0} role="region" aria-label="Evidence table" className="overflow-x-auto rounded-panel border border-line">
          <table className="w-full min-w-[560px] text-left text-[14px]">
            <thead className="bg-surface-2 text-[12px] uppercase tracking-wide text-muted"><tr><th className="px-4 py-3">Check</th><th className="px-4 py-3">Command</th><th className="px-4 py-3">Result</th></tr></thead>
            <tbody className="divide-y divide-line">
              {[["Contract tests (unit, fuzz, gas)", "forge test", "141 passed, 0 failed"],
                ["BuildPassport coverage", "forge coverage", "lines 100 % (98/98), branches 94.74 %"],
                ["Static analysis", "slither . (0.11.6)", "0 High, 0 Medium"],
                ["Mutation checks", "edit → test → restore", "every listed mutation caught"],
                ["Indexer + API tests", "npm test -w @roski/core", "163 passed"],
                ["Website tests", "npm test -w @roski/web", "49 passed"],
                ["SDK + CLI tests", "npm test -w @roski/sdk -w @roski/cli", "7 + 6 passed"],
                ["End-to-end + accessibility", "Playwright + axe", "0 critical / serious"]].map(([a, b, c]) => (
                <tr key={a}><td className="px-4 py-3">{a}</td><td className="px-4 py-3 font-mono text-[12.5px] text-muted">{b}</td><td className="px-4 py-3 text-good">{c}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[13px] text-muted">No third-party audit has been done. The numbers above are our own test runs, not an audit.</p>
      </DocSection>

      <DocSection id="limits" title="Known limits" lede="Stated plainly, so nobody reads more into a passport than it says.">
        <ul className="max-w-[72ch] space-y-3 text-[14.5px] leading-6 text-muted">
          <li>• <span className="text-text">Self-declared is not owner-verified.</span> If the contract has no owner() or it differs, the claim stands but is labelled self-declared.</li>
          <li>• <span className="text-text">owner() is checked once, at claim time.</span> If ownership later changes, the passport keeps its original label until revoked.</li>
          <li>• <span className="text-text">Names are first-come.</span> Roski does not arbitrate trademarks; the look-alike warning is advice.</li>
          <li>• <span className="text-text">One admin wallet.</span> Admin, pauser and attestor are held by one EOA, not a multisig or timelock yet.</li>
          <li>• <span className="text-text">The indexer is a single process.</span> If it falls behind, /health returns 503 and the site says how far behind it is.</li>
        </ul>
      </DocSection>

      <DocSection id="report" title="Reporting an issue" lede="Found a bug or a way around a check? Please report it privately first.">
        <p className="max-w-[68ch] text-[14.5px] leading-6 text-muted">Open a private security advisory on the project&apos;s GitHub repository (Security → Report a vulnerability) with the steps to reproduce. Please don&apos;t test against passports or wallets that aren&apos;t yours. There is no bug bounty.</p>
      </DocSection>
    </DocShell>
  );
}
