import { describe, expect, it } from "vitest";
import { levenshtein, normalise, warningsFor, type Warning } from "../src/identity/similarity.js";

const X = "0x3f43000000000000000000000000000000005da5";   // "the other contract"
const ME = "0x1111111111111111111111111111111111111111";

describe("normalise (v3 P7)", () => {
  it("lowercases, maps homoglyphs, strips everything outside [a-z0-9]", () => {
    expect(normalise("QU5DC")).toBe("qusdc");
    expect(normalise("pay-pa1")).toBe("paypal");
    expect(normalise("r3$")).toBe("res");
    expect(normalise("rnodern")).toBe("modem");      // rn -> m, both occurrences
    expect(normalise("vvallet")).toBe("wallet");
    expect(normalise("s0-lana_!")).toBe("solana");
  });

  it("levenshtein", () => {
    expect(levenshtein("kitten", "sitting")).toBe(3);
    expect(levenshtein("", "abc")).toBe(3);
    expect(levenshtein("abc", "abc")).toBe(0);
  });
});

// The prompt's acceptance table: 20 pairs (checked name, existing name) -> expected warning (or none).
const TABLE: [string, string, Warning["kind"] | null, number?][] = [
  ["qu5dc", "qusdc", "digit_swap"],
  ["paypa1", "paypal", "digit_swap"],
  ["s0lana", "solana", "digit_swap"],
  ["5afe", "safe", "digit_swap"],
  ["qie-node", "qienode", "hyphen_variant"],
  ["qie--node", "qie-node", "hyphen_variant"],
  ["qusdc-official", "qusdc", "contains"],
  ["official-qusdc", "qusdc", "contains"],
  ["aave-v3", "aave", "contains"],
  ["bridge-v2", "bridge", "contains"],               // also distance 2: the more specific kind wins
  ["roski-demo-2", "roski-demo-3", "lookalike", 1],
  ["uniswap", "unlswap", "lookalike", 1],
  ["un1swap", "uniswap", "lookalike", 1],            // 1 -> l, not i: not a digit swap of "uniswap"
  ["rnodern", "modern", "lookalike", 0],             // identical once rn -> m
  ["vvallet", "wallet", "lookalike", 0],
  ["abc", "abd", "lookalike", 1],
  ["qie-x", "qie", "lookalike", 1],                  // "qie" is too short (< 4) for contains
  ["alpha", "beta", null],
  ["ab", "cd", null],                                // distance 2 = whole name replaced: no resemblance (D-025)
  ["my-qusdc-app", "qusdc", null],                   // contains is prefix/suffix only
];

describe("warningsFor: 20-pair table (v3 P7 acceptance)", () => {
  it.each(TABLE)("%s vs %s -> %s", (name, other, kind, distance) => {
    const w = warningsFor(name, [{ name: other, address: X }], ME);
    if (kind === null) expect(w).toEqual([]);
    else {
      expect(w).toHaveLength(1);
      expect(w[0]).toMatchObject({ kind, of: other, address: X });
      if (kind === "lookalike") expect(w[0]).toMatchObject({ distance });
    }
  });

  it("has exactly 20 rows", () => expect(TABLE).toHaveLength(20));
});

describe("warningsFor: ownership and identity", () => {
  it("never warns against a name held by the same address (re-claim of its own revoked name)", () => {
    expect(warningsFor("roski-demo-1b", [{ name: "roski-demo-1", address: ME }], ME)).toEqual([]);
    expect(warningsFor("roski-demo-1b", [{ name: "roski-demo-1", address: ME.toUpperCase().replace("0X", "0x") }], ME)).toEqual([]);
  });

  it("never warns for an identical name", () => {
    expect(warningsFor("qusdc", [{ name: "qusdc", address: X }], ME)).toEqual([]);
  });

  it("one warning per existing name, in registry order", () => {
    const w = warningsFor("qusdc-2", [{ name: "qusdc", address: X }, { name: "qusdc-1", address: ME.replace(/1/g, "2") }, { name: "zzz", address: X }], ME);
    expect(w.map((x) => [x.kind, x.of])).toEqual([["contains", "qusdc"], ["lookalike", "qusdc-1"]]);
  });
});
