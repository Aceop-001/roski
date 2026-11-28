import { shortAddr, type Tone } from "./format";

export const SAFETY_NOTE =
  "Verified source code means the source was published. It does not mean the owner controls this contract or that it is safe.";

type ResolveData = { claimed: boolean; revoked: boolean; owner: string | null; name: string | null; owner_verified: boolean };
export type Verdict = { kind: "found" | "none" | "revoked"; tone: Tone; title: string; summary: string };

/** One verdict per address (§11 /check): found, revoked, or none. "None" is never phrased as "unverified". */
export function verdictOf(r: ResolveData): Verdict {
  if (r.claimed && r.owner) {
    const how = r.owner_verified
      ? "The contract's owner() matched the claimant when the passport was claimed."
      : "Ownership is self-declared: the contract's owner() did not match the claimant at claim time.";
    return { kind: "found", tone: "accent", title: "Passport found",
      summary: `Registered as “${r.name ?? "(no name)"}” by ${shortAddr(r.owner)}. ${how}` };
  }
  if (r.revoked) {
    return { kind: "revoked", tone: "danger", title: "Passport revoked",
      summary: `A passport existed and was revoked. Last holder: ${r.owner ? shortAddr(r.owner) : "unknown"} — the only address allowed to re-claim it.` };
  }
  return { kind: "none", tone: "muted", title: "No passport",
    summary: "Nobody has claimed this contract on Roski. That says nothing about whether it is safe or who controls it." };
}
