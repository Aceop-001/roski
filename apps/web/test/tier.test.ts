import { describe, it, expect } from "vitest";
import { tierChip, directoryName } from "../lib/format";

describe("tierChip (Nominate Tier §5.2)", () => {
  it("maps every tier to its label and style, and only tiers 2-3 count as verified", () => {
    expect(tierChip(3, "passport")).toEqual({ label: "attested", kind: "filled", verified: true });
    expect(tierChip(2, "passport")).toEqual({ label: "owner-verified", kind: "outline-ok", verified: true });
    expect(tierChip(1, "passport")).toEqual({ label: "self-declared", kind: "outline-muted", verified: false });
    expect(tierChip(1, "proposal")).toEqual({ label: "self-declared", kind: "outline-muted", verified: false });
    expect(tierChip(0, "proposal")).toEqual({ label: "proposed", kind: "plain", verified: false });
    expect(tierChip(null, "derived")).toEqual({ label: "derived", kind: "italic", verified: false });
    expect(tierChip(null, null)).toEqual({ label: "unnamed", kind: "italic", verified: false });
  });

  it("prefixes derived names with ~ so they never read as claims", () => {
    expect(directoryName("SimplePushOracle", "derived")).toBe("~SimplePushOracle");
    expect(directoryName("roski-demo", "passport")).toBe("roski-demo");
    expect(directoryName(null, null)).toBe(null);
  });
});
