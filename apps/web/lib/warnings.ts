import type { Warning } from "@roski/shared";
import { shortAddr } from "./format";

/** Closing line of every warnings block (v3 P7 wording). */
export const FIRST_COME = "Names are first-come — check the address, not the name.";

const DIST = ["", "one character", "two characters"] as const;

/** Text before and after the other name in one advisory sentence (lets the page set the name in monospace). */
export function warningSentence(w: Warning): [string, string] {
  switch (w.kind) {
    case "lookalike":
      return w.distance === 0 ? ["This name reads the same as ", " once look-alike characters are swapped."]
                              : [`This name is ${DIST[w.distance] ?? `${w.distance} characters`} away from `, "."];
    case "contains": return ["This name contains ", "."];
    case "digit_swap": return ["This name swaps letters of ", " for look-alike digits."];
    case "hyphen_variant": return ["This name differs from ", " only in hyphens."];
  }
}

/** One advisory sentence per warning. Amber advice, never a block (v3 P7). */
export function warningText(w: Warning): string {
  const [before, after] = warningSentence(w);
  return `${before}${w.of} (${shortAddr(w.address)})${after}`;
}
