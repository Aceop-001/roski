/**
 * Roski Atlas force layout — hand-written, deterministic (no Math.random), no dependencies.
 * Forces: pairwise repulsion, springs along links, collision, a weak pull to the centre. Velocity Verlet-style
 * integration with friction; "alpha" cools from 1 to rest so the layout stops moving and stops costing CPU.
 */
export type SimInput = { id: string; r: number; group?: number };
export type SimLink = { source: string; target: string; weight: number };
export type SimNode = { id: string; r: number; x: number; y: number; vx: number; vy: number; fx: number | null; fy: number | null };

const REPULSION = 900, SPRING = 0.06, GRAVITY = 0.012, FRICTION = 0.58, ALPHA_DECAY = 0.0185, ALPHA_MIN = 0.001, GAP = 3;

/** Bubble radius from activity: log scale, 5 px at zero, capped (30 by default). */
export const radiusFor = (activity: number, cap = 30) => Math.min(cap, 5 + 3.2 * Math.log2(1 + Math.max(0, activity)));

/** Connected components (union-find), numbered by size: 0 is the largest cluster. */
export function components(ids: string[], links: { source: string; target: string }[]) {
  const parent = new Map(ids.map((id) => [id, id]));
  const find = (x: string): string => { let r = x; while (parent.get(r) !== r) r = parent.get(r)!; parent.set(x, r); return r; };
  for (const l of links) if (parent.has(l.source) && parent.has(l.target)) parent.set(find(l.source), find(l.target));
  const members = new Map<string, string[]>();
  for (const id of ids) { const r = find(id); (members.get(r) ?? members.set(r, []).get(r)!).push(id); }
  const ordered = [...members.values()].sort((a, b) => b.length - a.length || (a[0] < b[0] ? -1 : 1));
  const out = new Map<string, number>();
  ordered.forEach((m, i) => m.forEach((id) => out.set(id, i)));
  return out;
}

/** One anchor per cluster on a sunflower spiral: the largest in the middle, the rest spaced by their size. */
export function islandAnchors(sizes: number[]) {
  const golden = Math.PI * (3 - Math.sqrt(5));
  let ring = 0;
  return sizes.map((n, i) => {
    if (i === 0) { ring = 15 * Math.sqrt(n) + 34; return { x: 0, y: 0 }; }
    ring += (9 * Math.sqrt(n) + 6) / Math.sqrt(i);
    return { x: ring * Math.cos(i * golden), y: ring * Math.sin(i * golden) };
  });
}

/** FNV-1a: a stable number per id, used to place every node the same way on every load. */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function createSim(input: SimInput[], links: SimLink[], opts: { anchors?: { x: number; y: number }[] } = {}) {
  const anchorOf = (g: number | undefined) => (g !== undefined && opts.anchors?.[g]) || { x: 0, y: 0 };
  // phyllotaxis start, ordered by hash: spread evenly, identical every time
  const order = [...input].sort((a, b) => hash(a.id) - hash(b.id) || (a.id < b.id ? -1 : 1));
  const golden = Math.PI * (3 - Math.sqrt(5));
  const seen = new Map<number, number>();
  const nodes: (SimNode & { ax: number; ay: number })[] = order.map((n) => {
    const g = n.group ?? -1, i = seen.get(g) ?? 0; seen.set(g, i + 1);
    const a = anchorOf(n.group), rad = 14 * Math.sqrt(i + 0.5), th = i * golden;
    return { id: n.id, r: n.r, x: a.x + rad * Math.cos(th), y: a.y + rad * Math.sin(th), vx: 0, vy: 0, fx: null, fy: null, ax: a.x, ay: a.y };
  });
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const edges = links.map((l) => ({ a: index.get(l.source), b: index.get(l.target), w: l.weight }))
    .filter((e): e is { a: number; b: number; w: number } => e.a !== undefined && e.b !== undefined && e.a !== e.b);
  const degree = new Array(nodes.length).fill(0);
  for (const e of edges) { degree[e.a]++; degree[e.b]++; }
  let alpha = 1;

  function tick() {
    const n = nodes.length;
    // repulsion + collision (n² — the Atlas is a few hundred nodes)
    for (let i = 0; i < n; i++) {
      const p = nodes[i];
      for (let j = i + 1; j < n; j++) {
        const q = nodes[j];
        let dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy;
        if (d2 < 1e-6) { dx = ((i * 7 + j * 13) % 11) - 5 || 1; dy = ((i * 3 + j * 5) % 7) - 3 || 1; d2 = dx * dx + dy * dy; }
        const d = Math.sqrt(d2);
        let f = (REPULSION * alpha) / Math.max(d2, 64);
        const min = p.r + q.r + GAP;
        if (d < min) f += (min - d) * 0.5;   // collision: push apart by half the overlap each
        const ux = dx / d, uy = dy / d;
        p.vx -= ux * f; p.vy -= uy * f; q.vx += ux * f; q.vy += uy * f;
      }
    }
    // springs along links; hubs pull with less force per link so they don't collapse
    for (const e of edges) {
      const p = nodes[e.a], q = nodes[e.b];
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const rest = p.r + q.r + 22;
      const k = SPRING * alpha * (1 + Math.log2(1 + e.w) * 0.15) / Math.min(degree[e.a], degree[e.b]);
      const f = (d - rest) * k, ux = dx / d, uy = dy / d;
      p.vx += ux * f; p.vy += uy * f; q.vx -= ux * f; q.vy -= uy * f;
    }
    for (const p of nodes) {
      p.vx -= (p.x - p.ax) * GRAVITY * alpha; p.vy -= (p.y - p.ay) * GRAVITY * alpha;
      if (p.fx !== null && p.fy !== null) { p.x = p.fx; p.y = p.fy; p.vx = 0; p.vy = 0; continue; }
      p.vx *= FRICTION; p.vy *= FRICTION;
      p.x += p.vx; p.y += p.vy;
    }
    alpha = Math.max(0, alpha - ALPHA_DECAY * alpha);
  }

  const sim = {
    nodes,
    alpha: () => alpha,
    settled: () => alpha < ALPHA_MIN,
    tick: () => { if (alpha >= ALPHA_MIN) tick(); return sim; },
    run: (ticks: number) => { for (let i = 0; i < ticks && alpha >= ALPHA_MIN; i++) tick(); return sim; },
    reheat: (a = 0.3) => { alpha = Math.max(alpha, a); return sim; },
    pin: (id: string, x: number, y: number) => {
      const i = index.get(id);
      if (i === undefined) return sim;
      const p = nodes[i]; p.fx = p.x = x; p.fy = p.y = y; p.vx = p.vy = 0;
      return sim.reheat(0.3);
    },
    unpin: (id: string) => { const i = index.get(id); if (i !== undefined) { nodes[i].fx = null; nodes[i].fy = null; } return sim; },
  };
  return sim;
}

/** Scale and offset that fit every bubble inside a w x h viewport with a margin. */
export function fitTransform(ns: { x: number; y: number; r: number }[], w: number, h: number, margin = 24) {
  if (ns.length === 0) return { k: 1, x: w / 2, y: h / 2 };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of ns) { x0 = Math.min(x0, n.x - n.r); y0 = Math.min(y0, n.y - n.r); x1 = Math.max(x1, n.x + n.r); y1 = Math.max(y1, n.y + n.r); }
  const k = Math.min((w - 2 * margin) / Math.max(1, x1 - x0), (h - 2 * margin) / Math.max(1, y1 - y0), 4);
  return { k, x: w / 2 - ((x0 + x1) / 2) * k, y: h / 2 - ((y0 + y1) / 2) * k };
}
