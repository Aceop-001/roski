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
      <p className="text-xs uppercase tracking-wider text-muted">Passport check</p>
      <p className="mt-2 flex flex-wrap items-center gap-2 font-mono text-sm text-muted"><span className="break-all">{address}</span><CopyButton value={address} label="Copy" /></p>

      {warnings.length > 0 && (
        <section aria-label="Name warnings" className="mt-6 rounded-md border border-warn/50 bg-surface p-5 sm:p-6">
          <h2 className="text-xs uppercase tracking-wider text-warn">Similar name{warnings.length > 1 ? "s" : ""} in Roski</h2>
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

      <section aria-live="polite" aria-label="Verdict" className={`mt-6 rounded-md border bg-surface p-6 sm:p-8 ${TONE_BORDER[v.tone]}`}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge label={v.kind === "found" ? "found" : v.kind} tone={v.tone} />
          {d.owner_verified && v.kind === "found" && <Badge label="owner-verified" tone="accent" />}
          {inRegistry.ok && inRegistry.data.is_verified && <LinkBadge label="source published" tone="ok" href={explorerAddress(address, EXPLORER_URL)} />}
          {r.meta.source === "cache" && <Badge label="cached answer" tone="warn" title="The chain did not answer in 5 s; this is the last synced copy" />}
        </div>
        <h1 className={`display mt-4 text-[clamp(40px,6vw,80px)] ${TONE_TEXT[v.tone]}`}>{v.title}</h1>
        <p className="mt-4 max-w-2xl text-text/90">{v.summary}</p>
      </section>

      <section aria-labelledby="facts" className="mt-10">
        <h2 id="facts" className="text-xs uppercase tracking-wider text-muted">Facts</h2>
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
