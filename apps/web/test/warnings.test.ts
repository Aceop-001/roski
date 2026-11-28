import { describe, expect, it } from "vitest";
import { warningText, FIRST_COME } from "../lib/warnings";

const A = "0x3f43000000000000000000000000000000005da5";

describe("warningText (v3 P7 copy)", () => {
  it("distance 1 uses the prompt's wording verbatim", () => {
    expect(`${warningText({ kind: "lookalike", of: "qusdc", address: A, distance: 1 })} ${FIRST_COME}`)
      .toBe("This name is one character away from qusdc (0x3f43…5da5). Names are first-come — check the address, not the name.");
  });

  it("every kind names the other name and its short address", () => {
    expect(warningText({ kind: "lookalike", of: "qusdc", address: A, distance: 2 })).toBe("This name is two characters away from qusdc (0x3f43…5da5).");
    expect(warningText({ kind: "lookalike", of: "modern", address: A, distance: 0 })).toBe("This name reads the same as modern (0x3f43…5da5) once look-alike characters are swapped.");
    expect(warningText({ kind: "contains", of: "qusdc", address: A })).toBe("This name contains qusdc (0x3f43…5da5).");
    expect(warningText({ kind: "digit_swap", of: "qusdc", address: A })).toBe("This name swaps letters of qusdc (0x3f43…5da5) for look-alike digits.");
    expect(warningText({ kind: "hyphen_variant", of: "qie-node", address: A })).toBe("This name differs from qie-node (0x3f43…5da5) only in hyphens.");
  });
});
