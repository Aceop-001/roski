import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import { EXPLORER_URL, explorerAddress, isAddress, shortAddr } from "@/lib/format";
import { SAFETY_NOTE, verdictOf } from "@/lib/verdict";
import { Badge, LinkBadge } from "@/components/badge";
import { CopyButton } from "@/components/copy";
import { Facts } from "@/components/facts";
import { ErrorState } from "@/components/state";
import { InvalidAddress } from "@/components/invalid";
import { CheckForm } from "@/components/check-form";
import { FIRST_COME, warningSentence } from "@/lib/warnings";
import { Decrypt } from "@/components/fx/decrypt";
import { Seal } from "@/components/fx/seal";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ address: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  return { title: isAddress(address) ? `Check ${shortAddr(address.toLowerCase())}` : "Check" };
}

const TONE_BORDER = { accent: "border-accent/50", danger: "border-danger/50", muted: "border-line", ok: "border-ok/50", warn: "border-warn/50" } as const;
const TONE_TEXT = { accent: "text-accent", danger: "text-danger", muted: "text-text", ok: "text-ok", warn: "text-warn" } as const;

export default async function Check({ params }: Props) {
  const { address: raw } = await params;
  if (!isAddress(raw)) return <InvalidAddress raw={raw} />;
  const address = raw.toLowerCase();
  const [r, inRegistry, chk] = await Promise.all([api.resolve(address), api.contract(address), api.check(address)]);
  const warnings = chk.ok ? chk.data.warnings : [];   // on failure render nothing: never a false "no issues"
  if (!r.ok) return <div className="pt-16"><ErrorState code={r.code} message={r.message} /></div>;
  const d = r.data, v = verdictOf(d);
  const date = (u: number | null) => (u === null ? "—" : new Date(u * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC");
  const sourceLabel = r.meta.source === "chain" ? "read live from the passport contract"
    : r.meta.source === "cache" ? "chain unreachable — last synced copy" : "registry copy (no passport contract on this network yet)";

  return (
    <div className="pt-10 sm:pt-14">
      <p className="text-sm text-muted">Passport check on QIE mainnet</p>
      <p className="mt-2 flex flex-wrap items-center gap-2 font-mono text-sm text-text"><Decrypt text={address} className="break-all" duration={1100} /><CopyButton value={address} label="Copy" /></p>

      {warnings.length > 0 && (
        <section aria-label="Name warnings" className="mt-6 rounded-md border border-warn/50 bg-surface p-5 sm:p-6">
          <h2 className="text-[13px] font-medium text-warn">Similar name{warnings.length > 1 ? "s" : ""} in Roski</h2>
          <ul className="mt-3 space-y-3">
            {warnings.map((w) => (
              <li key={`${w.kind}:${w.address}`} className="text-text">
                {warningSentence(w)[0]}<span className="whitespace-nowrap font-mono">{w.of}</span>{" "}
                (<span className="whitespace-nowrap font-mono">{shortAddr(w.address)}</span>){warningSentence(w)[1]}{" "}
                <Link className="whitespace-nowrap text-warn underline underline-offset-4" href={`/check/${w.address}`}>Check that address →</Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted">{FIRST_COME}</p>
        </section>
      )}

      <section aria-live="polite" aria-label="Verdict" className={`relative mt-6 grid gap-8 overflow-hidden rounded-[22px] border bg-surface p-6 sm:p-10 md:grid-cols-[1fr_auto] md:items-center ${TONE_BORDER[v.tone]}`}>
        <div aria-hidden="true" className="laser laser-once" />
        <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge label={v.kind === "found" ? "found" : v.kind} tone={v.tone} />
          {d.owner_verified && v.kind === "found" && <Badge label="owner-verified" tone="accent" />}
          {inRegistry.ok && inRegistry.data.is_verified && <LinkBadge label="source published" tone="ok" href={explorerAddress(address, EXPLORER_URL)} />}
          {r.meta.source === "cache" && <Badge label="cached answer" tone="warn" title="The chain did not answer in 5 s; this is the last synced copy" />}
        </div>
        <h1 className={`display mt-5 text-[clamp(42px,6.4vw,88px)] ${TONE_TEXT[v.tone]} ${v.kind === "revoked" ? "glitch" : ""}`} data-text={v.title}>{v.title}</h1>
        {v.kind === "found" && d.name && <p className="mt-4 font-mono text-[clamp(20px,2.6vw,30px)] text-text"><Decrypt text={d.name} delay={250} duration={800} /></p>}
        <p className="mt-4 max-w-2xl text-[15px] leading-7 text-text/85">{v.summary}</p>
        </div>
        <div className="justify-self-center md:justify-self-end">
          {v.kind === "found" && d.name ? <Seal name={d.name} verified={d.owner_verified} />
            : (
              <svg aria-hidden="true" width="168" height="168" viewBox="0 0 200 200" className="opacity-60">
                {[0, 1, 2].map((i) => <rect className="stroke-muted" key={i} x={14 + i * 14} y={14 + i * 14} width={172 - i * 28} height={172 - i * 28} rx={52 - i * 10} fill="none" strokeDasharray="4 5" />)}
                <text className="fill-muted" x="100" y="106" textAnchor="middle" fontSize="12" fontFamily="JetBrains Mono Variable, monospace">{v.kind === "revoked" ? "seal revoked" : "no seal"}</text>
              </svg>
            )}
        </div>
      </section>

      <section aria-labelledby="facts" className="mt-10">
        <h2 id="facts" className="text-[13px] font-medium text-muted">Facts</h2>
        <div className="mt-4">
          <Facts rows={[
            ["Claimed", d.claimed ? "yes" : "no"],
            ["Revoked", d.revoked ? "yes" : "no"],
            ["Name", d.name ?? "—"],
            ["Owner / last holder", d.owner ?? "—"],
            ["Owner check at claim", d.claimed ? (d.owner_verified ? "owner() matched the claimant" : "self-declared") : "—"],
            ["Attested by Roski", d.attested ? "yes" : "no"],
            ["Claimed at", date(d.claimed_at)],
            ["Name hash", <span key="h" className="break-all">{d.name_hash ?? "—"}</span>],
            ["Token id", <span key="t" className="break-all">{d.token_id}</span>],
            ["Answer source", sourceLabel],
          ]} />
        </div>
      </section>

      <p role="note" className="mt-8 rounded-sm border border-line bg-surface-2 px-4 py-3 text-sm text-text">{SAFETY_NOTE}</p>

      <div className="mt-10 flex flex-wrap gap-6 text-sm">
        {inRegistry.ok ? <Link className="text-accent underline-offset-4 hover:underline" href={`/p/${address}`}>Open the registry profile →</Link>
                       : <span className="text-muted">Not in the registry.</span>}
        {v.kind === "none" && <Link className="text-muted underline-offset-4 hover:text-text hover:underline" href={`/claim/${address}`}>Own this contract? Claim it →</Link>}
      </div>
      <div className="mt-12 border-t border-line pt-8"><CheckForm /></div>
    </div>
  );
}
