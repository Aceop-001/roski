export type Tone = "accent" | "ok" | "muted" | "danger" | "warn";

export const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** Missing numbers render as an em dash — never as a fabricated 0 (§0.6). */
export const fmtInt = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString("en-US"));

export function relTime(unix: number | null | undefined, nowUnix = Math.floor(Date.now() / 1000)) {
  if (unix === null || unix === undefined) return "—";
  const s = Math.max(0, nowUnix - unix);
  if (s < 5) return "just now";
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/** Ownership axis (§11 rule 2): a contract without a passport is "no passport", never "unverified". */
export function identityBadge(status: "claimed" | "unclaimed" | "revoked"): { label: string; tone: Tone } {
  return status === "claimed" ? { label: "passport", tone: "accent" }
    : status === "revoked" ? { label: "revoked", tone: "danger" }
    : { label: "no passport", tone: "muted" };
}

/** Source axis: published source code on the explorer. Styled neutral, apart from the red identity seal (§13). */
export function sourceBadge(isVerified: boolean): { label: string; tone: Tone } {
  return isVerified ? { label: "source published", tone: "ok" } : { label: "source not published", tone: "muted" };
}

export const isAddress = (a: string) => /^0x[0-9a-fA-F]{40}$/.test(a);

/** Exact wei → QIE (18 decimals) with no float rounding; thousands separators on the integer part. */
export function fmtQie(wei: string) {
  const v = BigInt(wei), base = BigInt(10) ** BigInt(18);
  const int = (v / base).toLocaleString("en-US");
  const frac = (v % base).toString().padStart(18, "0").replace(/0+$/, "");
  return `${int}${frac ? "." + frac : ""} QIE`;
}

const trim = (u: string) => u.replace(/\/$/, "");
export const explorerTx = (hash: string, base: string) => `${trim(base)}/tx/${hash}`;
export const explorerAddress = (a: string, base: string) => `${trim(base)}/address/${a}`;
export const EXPLORER_URL = process.env["NEXT_PUBLIC_EXPLORER_URL"] ?? "https://mainnet.qie.digital";   // runtime on the server (D-016)

export const fmtBlocks = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${fmtInt(n)} ${n === 1 ? "block" : "blocks"}`);

export type TierSource = "passport" | "proposal" | "derived" | null;
export type TierChip = { label: string; kind: "filled" | "outline-ok" | "outline-muted" | "plain" | "italic"; verified: boolean };

/** Directory tier → chip. Only tiers 2 and 3 are verified; proposals and derived names never look like claims. */
export function tierChip(tier: number | null, source: TierSource): TierChip {
  if (tier === 3) return { label: "attested", kind: "filled", verified: true };
  if (tier === 2) return { label: "owner-verified", kind: "outline-ok", verified: true };
  if (tier === 1) return { label: "self-declared", kind: "outline-muted", verified: false };
  if (tier === 0) return { label: "proposed", kind: "plain", verified: false };
  return { label: source === "derived" ? "derived" : "unnamed", kind: "italic", verified: false };
}

/** Derived (explorer) names carry a "~" so they are never read as a claimed name. */
export const directoryName = (name: string | null, source: TierSource) => (name && source === "derived" ? `~${name}` : name);
