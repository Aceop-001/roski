import { describe, it, expect } from "vitest";
import { createSim, radiusFor, fitTransform, components, islandAnchors } from "../lib/atlas-sim";

const hub = Array.from({ length: 12 }, (_, i) => ({ id: `n${i}`, r: 6 }));
const star = [{ id: "hub", r: 14 }, ...hub];
const spokes = hub.map((n) => ({ source: "hub", target: n.id, weight: 1 }));

describe("Roski Atlas force layout", () => {
  it("is deterministic: the same graph settles to the same positions", () => {
    const a = createSim(star, spokes), b = createSim(star, spokes);
    a.run(300); b.run(300);
    expect(a.nodes.map((n) => [n.x, n.y])).toEqual(b.nodes.map((n) => [n.x, n.y]));
  });

  it("never produces NaN, even for coincident nodes and an empty graph", () => {
    const s = createSim([{ id: "a", r: 5 }, { id: "a2", r: 5 }], [{ source: "a", target: "a2", weight: 1 }]);
    s.nodes[1].x = s.nodes[0].x; s.nodes[1].y = s.nodes[0].y;
    s.run(200);
    expect(s.nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y))).toBe(true);
    expect(createSim([], []).run(10).nodes).toEqual([]);
  });

  it("pulls linked nodes together: every spoke ends nearer its hub than unlinked nodes are to each other", () => {
    const loose = Array.from({ length: 6 }, (_, i) => ({ id: `x${i}`, r: 6 }));
    const s = createSim([...star, ...loose], spokes).run(400);
    const at = (id: string) => s.nodes.find((n) => n.id === id)!;
    const d = (a: string, b: string) => Math.hypot(at(a).x - at(b).x, at(a).y - at(b).y);
    const spokeMax = Math.max(...hub.map((n) => d("hub", n.id)));
    const looseMin = Math.min(...loose.flatMap((a, i) => loose.slice(i + 1).map((b) => d(a.id, b.id))));
    expect(spokeMax).toBeLessThan(looseMin + 40);
    expect(spokeMax).toBeLessThan(90);
  });

  it("keeps bubbles from overlapping once settled", () => {
    const s = createSim(star, spokes).run(400);
    for (let i = 0; i < s.nodes.length; i++) for (let j = i + 1; j < s.nodes.length; j++) {
      const a = s.nodes[i], b = s.nodes[j];
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.r + b.r) * 0.95);
    }
  });

  it("cools down and comes to rest", () => {
    const s = createSim(star, spokes);
    s.run(500);
    expect(s.alpha()).toBeLessThan(0.002);
    expect(s.nodes.reduce((e, n) => e + n.vx * n.vx + n.vy * n.vy, 0)).toBeLessThan(0.01);
  });

  it("holds a dragged (pinned) node exactly where it is put, and reheats the rest", () => {
    const s = createSim(star, spokes).run(400);
    s.pin("hub", 200, -150);
    s.run(600);                                     // one reheat, then left to come to rest
    const h = s.nodes.find((n) => n.id === "hub")!;
    expect([h.x, h.y]).toEqual([200, -150]);
    const near = s.nodes.find((n) => n.id === "n0")!;
    expect(Math.hypot(near.x - 200, near.y + 150)).toBeLessThan(120);   // the spoke followed its hub
  });

  it("finds connected clusters, largest first", () => {
    const g = components(["a", "b", "c", "d", "e"], [{ source: "a", target: "b" }, { source: "b", target: "c" }, { source: "d", target: "e" }]);
    expect(g.get("a")).toBe(0); expect(g.get("c")).toBe(0);
    expect(g.get("d")).toBe(1); expect(g.get("e")).toBe(1);
  });

  it("settles separate clusters as separate islands", () => {
    const A = [{ id: "a0", r: 8 }, ...[1, 2, 3, 4].map((i) => ({ id: `a${i}`, r: 6 }))];
    const B = [{ id: "b0", r: 8 }, ...[1, 2, 3].map((i) => ({ id: `b${i}`, r: 6 }))];
    const links = [...[1, 2, 3, 4].map((i) => ({ source: "a0", target: `a${i}`, weight: 1 })), ...[1, 2, 3].map((i) => ({ source: "b0", target: `b${i}`, weight: 1 }))];
    const groups = components([...A, ...B].map((n) => n.id), links);
    const sizes = [5, 4];
    const s = createSim([...A, ...B].map((n) => ({ ...n, group: groups.get(n.id)! })), links, { anchors: islandAnchors(sizes) }).run(500);
    const at = (id: string) => s.nodes.find((n) => n.id === id)!;
    const centre = (ids: string[]) => ids.map(at).reduce((c, n) => ({ x: c.x + n.x / ids.length, y: c.y + n.y / ids.length }), { x: 0, y: 0 });
    const ca = centre(A.map((n) => n.id)), cb = centre(B.map((n) => n.id));
    const spreadA = Math.max(...A.map((n) => Math.hypot(at(n.id).x - ca.x, at(n.id).y - ca.y)));
    expect(Math.hypot(ca.x - cb.x, ca.y - cb.y)).toBeGreaterThan(spreadA * 1.5);   // a clear gap between the islands
  });

  it("sizes bubbles by activity on a log scale, capped", () => {
    expect(radiusFor(0)).toBe(5);
    expect(radiusFor(1)).toBeGreaterThan(5);
    expect(radiusFor(3396)).toBeLessThanOrEqual(30);
    expect(radiusFor(100)).toBeLessThan(radiusFor(1000));
    expect(radiusFor(3396, 16)).toBe(16);
  });

  it("fits any set of bubbles inside the viewport", () => {
    const t = fitTransform([{ x: -100, y: -50, r: 10 }, { x: 300, y: 250, r: 20 }], 800, 600, 24);
    const sx = (x: number) => x * t.k + t.x, sy = (y: number) => y * t.k + t.y;
    expect(sx(-110)).toBeGreaterThanOrEqual(24 - 1e-9);
    expect(sx(320)).toBeLessThanOrEqual(800 - 24 + 1e-9);
    expect(sy(-60)).toBeGreaterThanOrEqual(24 - 1e-9);
    expect(sy(270)).toBeLessThanOrEqual(600 - 24 + 1e-9);
  });
});
