import { describe, it, expect } from "vitest";
import { layoutLattice, plateLabel, type LatticeContract } from "../lib/lattice";

const c = (i: number, tx: number, tier: LatticeContract["tier"] = "unnamed", name: string | null = null): LatticeContract =>
  ({ address: "0x" + i.toString(16).padStart(40, "0"), name, tier, source_verified: true, transactions: tx });
const many = (n: number) => Array.from({ length: n }, (_, i) => c(i + 1, 100 - i));
const r2 = (n: number) => Math.round(n * 100) / 100;

describe("Roski Lattice geometry", () => {
  it("is deterministic: plate 0 sits on the top spoke at ring 0, plate 7 on spoke 330° ring 1", () => {
    const a = layoutLattice(many(8)), b = layoutLattice(many(8));
    expect(a).toEqual(b);
    expect([r2(a.plates[0].x), r2(a.plates[0].y), a.plates[0].angle]).toEqual([320, 262, 270]);
    expect([r2(a.plates[7].x), r2(a.plates[7].y), a.plates[7].angle]).toEqual([446.44, 277, 330]);
    expect(a.plates[0].transform).toBe("translate(320.00,262.00) rotate(360)");
  });

  it("six contracts use six distinct spokes on ring 0 and their plates do not overlap", () => {
    const { plates } = layoutLattice(many(6));
    expect(new Set(plates.map((p) => p.angle)).size).toBe(6);
    expect(plates.every((p) => p.ring === 0)).toBe(true);
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
      const d = Math.hypot(plates[i].x - plates[j].x, plates[i].y - plates[j].y);
      expect(d).toBeGreaterThan((plates[i].w + plates[j].w) / 2);   // centre distance exceeds half-widths: no overlap
    }
  });

  it("thirty contracts fill rings 0-4 exactly; nothing goes beyond the fifth ring or the viewBox", () => {
    const { plates } = layoutLattice(many(35));
    expect(plates).toHaveLength(30);
    expect(Math.max(...plates.map((p) => p.ring))).toBe(4);
    for (let ring = 0; ring <= 4; ring++) expect(plates.filter((p) => p.ring === ring)).toHaveLength(6);
    for (const p of plates) {   // rotated plate's bounding box stays inside the 640 x 700 viewBox
      const t = (p.angle + 90) * Math.PI / 180, hx = Math.abs(Math.cos(t)) * p.w / 2 + Math.abs(Math.sin(t)) * 8;
      const hy = Math.abs(Math.sin(t)) * p.w / 2 + Math.abs(Math.cos(t)) * 8;
      expect(p.x - hx > 0 && p.x + hx < 640 && p.y - hy > 0 && p.y + hy < 700).toBe(true);
    }
  });

  it("zero contracts give a dashed core, no plates and no struts", () => {
    const l = layoutLattice([]);
    expect(l.plates).toEqual([]);
    expect(l.core.dashed).toBe(true);
    expect(l.core.points.split(" ")).toHaveLength(6);
  });

  it("plate width encodes transactions only (34 to 60), and the strut ends 8px before the plate centre", () => {
    const { plates } = layoutLattice([c(1, 100), c(2, 25), c(3, 0)]);
    expect(plates.map((p) => r2(p.w))).toEqual([60, 47, 34]);
    const p = plates[0];
    expect(r2(Math.hypot(p.strut.x2 - p.x, p.strut.y2 - p.y))).toBe(8);
    expect(r2(Math.hypot(p.strut.x1 - 320, p.strut.y1 - 350))).toBe(45.03);
  });

  it("chains struts: an outer plate's strut starts at the inner plate's outer edge, never crossing it", () => {
    const { plates } = layoutLattice(many(7));
    const inner = plates[0], outer = plates[6];          // same spoke (top), rings 0 and 1
    expect(outer.spoke).toBe(inner.spoke);
    expect(r2(Math.hypot(outer.strut.x1 - 320, outer.strut.y1 - 350))).toBe(88 + 8);
    expect(r2(Math.hypot(outer.strut.x2 - 320, outer.strut.y2 - 350))).toBe(146 - 8);
  });

  it("draws the thirty-slot frame: six spoke guides and a tick at every empty slot", () => {
    const { guides } = layoutLattice(many(1));
    expect(guides.spokes).toHaveLength(6);
    expect(guides.ticks).toHaveLength(29);
    expect(layoutLattice(many(30)).guides.ticks).toHaveLength(0);
    expect(layoutLattice([]).guides.ticks).toHaveLength(30);
    expect(r2(Math.hypot(guides.spokes[0].x2 - 320, guides.spokes[0].y2 - 350))).toBe(320 + 8);
  });

  it("orders by transactions desc, then address asc, before assigning slots", () => {
    const { plates } = layoutLattice([c(3, 5), c(1, 9), c(2, 9)]);
    expect(plates.map((p) => p.contract.address.slice(-1))).toEqual(["1", "2", "3"]);
  });

  it("aria-label reads name, tier and transactions exactly", () => {
    const { plates } = layoutLattice([c(1, 10, "owner_verified", "BuildPassport"), c(2, 1, "unnamed", null)]);
    expect(plates[0].ariaLabel).toBe("BuildPassport, owner-verified, 10 transactions");
    expect(plates[1].ariaLabel).toBe("Unnamed contract 0x0000…0002, unnamed, 1 transaction");
  });

  it("labels only wide plates, truncated to fit", () => {
    expect(plateLabel("buildpassport", 60)).toBe("buildpas…");
    expect(plateLabel("demo", 60)).toBe("demo");
    expect(plateLabel("demo", 57)).toBeNull();
  });
});
