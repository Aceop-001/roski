import { describe, it, expect } from "vitest";
import { cellPhase, membrane, breathe, cellKind } from "../lib/atlas-cell";

describe("Atlas living cells", () => {
  it("gives every address its own stable rhythm", () => {
    expect(cellPhase("0xabc")).toBe(cellPhase("0xabc"));
    expect(cellPhase("0xabc")).not.toBe(cellPhase("0xabd"));
    expect(cellPhase("0xabc")).toBeGreaterThanOrEqual(0);
    expect(cellPhase("0xabc")).toBeLessThan(Math.PI * 2);
  });

  it("keeps the membrane within ±9% of the radius at all times, so cells never overlap or drift", () => {
    for (let t = 0; t < 20; t += 0.37) for (let th = 0; th < Math.PI * 2; th += 0.2) {
      const m = membrane(20, th, t, 1.3);
      expect(m).toBeGreaterThan(20 * 0.91);
      expect(m).toBeLessThan(20 * 1.09);
    }
  });

  it("is a closed outline: the membrane meets itself at 0 and 2π", () => {
    expect(membrane(20, 0, 3.1, 0.7)).toBeCloseTo(membrane(20, Math.PI * 2, 3.1, 0.7), 9);
  });

  it("moves over time (alive) but returns to rest when motion is off", () => {
    expect(membrane(20, 1, 0, 0.5)).not.toBeCloseTo(membrane(20, 1, 1.5, 0.5), 3);
    expect(membrane(20, 1, 0, 0.5, false)).toBe(20);
    expect(breathe(0.8, 0.5, false)).toBe(1);
    const b = breathe(0.8, 0.5);
    expect(b).toBeGreaterThan(0.95); expect(b).toBeLessThan(1.05);
  });

  it("maps each category to its own cell type", () => {
    expect(cellKind(3)).toBe("nucleus");
    expect(cellKind(2)).toBe("nucleus");
    expect(cellKind(1)).toBe("double");
    expect(cellKind(0)).toBe("flagella");
    expect(cellKind(null)).toBe("jelly");
  });
});
