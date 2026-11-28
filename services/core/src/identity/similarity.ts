/** Name-impersonation warnings for /check (v3 P7). Advice only: nothing here blocks a claim. */

export type Warning =
  | { kind: "lookalike"; of: string; address: string; distance: number }
  | { kind: "contains"; of: string; address: string }
  | { kind: "digit_swap"; of: string; address: string }
  | { kind: "hyphen_variant"; of: string; address: string };

const DIGIT_LOOKALIKE: Record<string, string> = { "0": "o", "1": "l", "3": "e", "5": "s" };

/** lowercase → homoglyphs (0→o 1→l 3→e 5→s $→s, then rn→m vv→w) → strip everything outside [a-z0-9]. */
export function normalise(name: string): string {
  return name.toLowerCase()
    .replace(/[0135$]/g, (c) => (c === "$" ? "s" : DIGIT_LOOKALIKE[c]!))
    .replace(/rn/g, "m").replace(/vv/g, "w")
    .replace(/[^a-z0-9]/g, "");
}

export function levenshtein(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length]!;
}

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Same length; every differing position is a digit in `name` where `other` has that digit's look-alike letter. */
function isDigitSwap(name: string, other: string): boolean {
  const a = plain(name), b = plain(other);
  if (a.length !== b.length || a === b) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && DIGIT_LOOKALIKE[a[i]!] !== b[i]) return false;
  return true;
}

/**
 * Warnings for `name` (held by `address`) against live names held by other addresses.
 * At most one warning per existing name, the most specific: digit_swap > hyphen_variant > contains > lookalike (D-025).
 * A lookalike also needs distance < the shorter normalised length, so two unrelated short names never match (D-025).
 */
export function warningsFor(name: string, existing: { name: string; address: string }[], address: string): Warning[] {
  const self = address.toLowerCase(), raw = name.toLowerCase(), n = normalise(name);
  const out: Warning[] = [];
  for (const e of existing) {
    const otherRaw = e.name.toLowerCase();
    if (e.address.toLowerCase() === self || otherRaw === raw) continue;
    const o = normalise(e.name), base = { of: e.name, address: e.address };
    if (isDigitSwap(raw, otherRaw)) { out.push({ kind: "digit_swap", ...base }); continue; }
    if (raw.replace(/-/g, "") === otherRaw.replace(/-/g, "")) { out.push({ kind: "hyphen_variant", ...base }); continue; }
    if (o.length >= 4 && n !== o && (n.startsWith(o) || n.endsWith(o))) { out.push({ kind: "contains", ...base }); continue; }
    const d = levenshtein(n, o);
    if (d <= 2 && d < Math.min(n.length, o.length)) out.push({ kind: "lookalike", ...base, distance: d });
  }
  return out;
}
