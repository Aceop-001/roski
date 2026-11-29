"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Atlas, AtlasNode } from "@roski/shared";
import { components, createSim, fitTransform, islandAnchors, radiusFor, type SimNode } from "@/lib/atlas-sim";
import { breathe, cellKind, cellPhase, membrane, type CellKind } from "@/lib/atlas-cell";

type View = { k: number; x: number; y: number };
type Options = { wallets: boolean; calls: boolean; deploys: boolean; isolated: boolean };
type Graph = { group: Map<string, number>; sizes: number[]; nodes: AtlasNode[]; links: Atlas["links"]; neighbours: Map<string, { id: string; kind: "call" | "deploy"; count: number; dir: "out" | "in" }[]> };
type Colors = Record<"text" | "muted" | "ok" | "warn" | "accent" | "bg" | "line", string>;

/** Contracts are living circles (a rippling membrane), wallets are rounded rectangles. */
function shapePath(ctx: CanvasRenderingContext2D, kind: "contract" | "wallet", x: number, y: number, r: number, t = 0, phase = 0, alive = false) {
  ctx.beginPath();
  if (kind === "contract") {
    const N = 30;
    for (let i = 0; i <= N; i++) {
      const th = (i / N) * Math.PI * 2, m = membrane(r, th, t, phase, alive);
      if (i === 0) ctx.moveTo(x + m * Math.cos(th), y + m * Math.sin(th)); else ctx.lineTo(x + m * Math.cos(th), y + m * Math.sin(th));
    }
    ctx.closePath();
  } else {
    const w = r * 2.1, h = r * 1.4;
    ctx.roundRect(x - w / 2, y - h / 2, w, h, Math.min(r * 0.32, 6));
  }
}
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const labelOf = (n: AtlasNode) => n.name ?? short(n.id);
const radiusOf = (n: AtlasNode) => (n.kind === "wallet" ? radiusFor(n.tx + n.deployed * 4, 16) : radiusFor(n.tx + n.deployed * 4, 24));
/** Cluster hues: blues, teals-to-steel and violets only, kept clear of the red tier colour, the rose danger and the amber. */
const HUES = [212, 228, 196, 244, 186, 220, 204, 236, 190, 252];
const clusterColour = (g: number, size: number, dark: boolean) =>
  size <= 1 ? (dark ? "#8a8a88" : "#7a7a78") : `hsl(${HUES[g % HUES.length]} ${dark ? 62 : 58}% ${dark ? 64 : 46}%)`;

function readColors(): Colors {
  const cs = getComputedStyle(document.documentElement), v = (k: string, d: string) => cs.getPropertyValue(k).trim() || d;
  return { text: v("--text", "#efeae7"), muted: v("--muted", "#a79f9b"), ok: v("--ok", "#ff4a3d"), warn: v("--warn", "#f2b14c"),
    accent: v("--accent", "#ff4a3d"), bg: v("--bg", "#070606"), line: v("--line", "#2a2423") };
}
const alpha = (hex: string, a: number) => {
  const h = hex.replace("#", ""), n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

export function AtlasMap({ data, compact = false }: { data: Atlas; compact?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [opts, setOpts] = useState<Options>({ wallets: true, calls: true, deploys: true, isolated: false });
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const [query, setQuery] = useState("");
  const [hint, setHint] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {   // "/" jumps to the search, like the references' ⌘K field
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) { e.preventDefault(); search.current?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const st = useRef({ view: { k: 1, x: 0, y: 0 } as View, raf: 0, dirty: true, reduced: false, colors: null as Colors | null,
    size: { w: 0, h: 0, dpr: 1 }, t: 0, visible: true, userMoved: false, fitted: false, sim: null as ReturnType<typeof createSim> | null, selected: null as string | null, hover: null as string | null,
    graph: null as unknown as Graph, byId: new Map<string, AtlasNode>() });

  const byId = useMemo(() => new Map(data.nodes.map((n) => [n.id, n])), [data]);

  // the graph currently shown, from the toggles
  const graph = useMemo(() => {
    const links = data.links.filter((l) => (l.kind === "call" ? opts.calls : opts.deploys)
      && (opts.wallets || (byId.get(l.source)?.kind !== "wallet" && byId.get(l.target)?.kind !== "wallet")));
    const linked = new Set(links.flatMap((l) => [l.source, l.target]));
    const nodes = data.nodes.filter((n) => n.kind === "wallet" ? opts.wallets && linked.has(n.id) : opts.isolated || linked.has(n.id));
    const keep = new Set(nodes.map((n) => n.id));
    const neighbours = new Map<string, { id: string; kind: "call" | "deploy"; count: number; dir: "out" | "in" }[]>();
    for (const l of links) {
      if (!keep.has(l.source) || !keep.has(l.target)) continue;
      (neighbours.get(l.source) ?? neighbours.set(l.source, []).get(l.source)!).push({ id: l.target, kind: l.kind, count: l.count, dir: "out" });
      (neighbours.get(l.target) ?? neighbours.set(l.target, []).get(l.target)!).push({ id: l.source, kind: l.kind, count: l.count, dir: "in" });
    }
    const kept = links.filter((l) => keep.has(l.source) && keep.has(l.target));
    const group = components(nodes.map((n) => n.id), kept);
    const sizes: number[] = [];
    for (const g of group.values()) sizes[g] = (sizes[g] ?? 0) + 1;
    return { nodes, links: kept, neighbours, group, sizes } as Graph;
  }, [data, opts, byId]);
  st.current.graph = graph; st.current.byId = byId;   // draw() runs from animation frames: read the current graph from the ref

  const kick = useCallback(() => {
    const s = st.current; s.dirty = true;
    if (!s.raf) s.raf = requestAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------------------------------------------- drawing
  function draw() {
    const s = st.current, c = canvas.current, sim = s.sim;
    if (!c || !sim) return;
    const ctx = c.getContext("2d")!, { w, h, dpr } = s.size, { k, x, y } = s.view;
    const col = s.colors ?? (s.colors = readColors());
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const focus = s.hover ?? s.selected;
    const near = new Set<string>(focus ? [focus, ...(s.graph.neighbours.get(focus) ?? []).map((n) => n.id)] : []);
    const dim = (id: string) => (focus && !near.has(id) ? 0.12 : 1);
    const pos = new Map(sim.nodes.map((n) => [n.id, n]));
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * x, dpr * y);

    const dark = document.documentElement.dataset.theme === "dark";
    const hue = (id: string) => { const g = s.graph.group.get(id) ?? 0; return clusterColour(g, s.graph.sizes[g] ?? 1, dark); };
    for (const l of s.graph.links) {
      const a = pos.get(l.source), b = pos.get(l.target);
      if (!a || !b) continue;
      const on = !focus || l.source === focus || l.target === focus;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.globalAlpha = on ? (focus ? 0.85 : 0.45) : 0.06;
      if (l.kind === "deploy") { ctx.setLineDash([4 / k, 3 / k]); ctx.strokeStyle = col.text; ctx.lineWidth = 1.1 / k; ctx.globalAlpha *= 0.8; }
      else { ctx.setLineDash([]); ctx.strokeStyle = hue(l.target); ctx.lineWidth = (0.7 + Math.log2(1 + l.count) * 0.5) / Math.sqrt(k); }
      ctx.stroke();
    }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    for (const p of sim.nodes) {
      const n = s.byId.get(p.id)!, a = dim(p.id), c0 = hue(p.id);
      const alive = !s.reduced, ph = cellPhase(p.id), R = p.r * breathe(s.t, ph, alive);
      shapePath(ctx, n.kind, p.x, p.y, n.kind === "wallet" ? p.r : R, s.t, ph, alive);
      if (n.kind === "wallet") {
        ctx.globalAlpha = a; ctx.fillStyle = col.bg; ctx.fill();
        ctx.strokeStyle = c0; ctx.lineWidth = 1.6 / Math.sqrt(k); ctx.stroke();
        const d = Math.max(1.4, p.r * 0.26); ctx.fillStyle = c0; ctx.fillRect(p.x - d * 1.4, p.y - d / 2, d * 2.8, d);   // a slot: a wallet
      } else {
        drawCell(ctx, cellKind(n.tier), p.x, p.y, R, s.t, ph, alive, { a, c0, ok: col.ok, warn: col.warn, k, dotted: !n.verified });
      }
      ctx.globalAlpha = 1;
      if (p.id === s.selected) { shapePath(ctx, n.kind, p.x, p.y, (n.kind === "wallet" ? p.r : R) + 4 / k, s.t, ph, alive); ctx.strokeStyle = col.accent; ctx.lineWidth = 2 / k; ctx.stroke(); }
    }
    // labels in screen space so text stays crisp at any zoom
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = "500 11px 'Inter Tight Variable', ui-sans-serif, system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "top";
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const candidates = sim.nodes.filter((p) => {
      const n = s.byId.get(p.id)!, sr = p.r * k;
      return p.id === focus || p.id === s.selected || (focus ? near.has(p.id) && sr > 4 : (n.name && sr >= 6.5) || sr >= 12);
    }).sort((a, b) => Number(b.id === focus || b.id === s.selected) - Number(a.id === focus || a.id === s.selected) || b.r - a.r);
    for (const p of candidates) {
      const n = s.byId.get(p.id)!, sr = p.r * k, t = labelOf(n);
      const sx = p.x * k + x, sy = p.y * k + y + sr + 3, tw = ctx.measureText(t).width;
      if (sx < -80 || sx > w + 80 || sy < -20 || sy > h + 20) continue;
      const box = { x0: sx - tw / 2 - 2, y0: sy - 1, x1: sx + tw / 2 + 2, y1: sy + 13 };
      if (placed.some((b) => box.x0 < b.x1 && box.x1 > b.x0 && box.y0 < b.y1 && box.y1 > b.y0)) continue;   // never overlap labels
      placed.push(box);
      ctx.lineWidth = 3; ctx.strokeStyle = alpha(col.bg, 0.9); ctx.strokeText(t, sx, sy);
      ctx.fillStyle = alpha(col.text, dim(p.id) < 1 ? 0.3 : 0.92); ctx.fillText(t, sx, sy);
    }
  }

  function frame() {
    const s = st.current;
    s.raf = 0;
    const sim = s.sim;
    if (!sim) return;
    const moving = !s.reduced && !sim.settled();
    const alive = !s.reduced && s.visible && !document.hidden;   // cells breathe in place; paused off-screen or in a hidden tab
    s.t = performance.now() / 1000;
    if (moving) { sim.tick(); sim.tick(); }
    if (!moving && !s.fitted) { s.fitted = true; if (!s.userMoved) s.view = fitTransform(sim.nodes, s.size.w, s.size.h, 28); s.dirty = true; }
    if (moving || alive || s.dirty) { draw(); s.dirty = false; }
    if (moving || alive) s.raf = requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- simulation lifecycle
  useEffect(() => {
    const s = st.current;
    s.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const prev = new Map((s.sim?.nodes ?? []).map((n) => [n.id, n]));
    const sim = createSim(graph.nodes.map((n) => ({ id: n.id, r: radiusOf(n), group: graph.group.get(n.id) })),
      graph.links.map((l) => ({ source: l.source, target: l.target, weight: l.count })), { anchors: islandAnchors(graph.sizes) });
    let carried = 0;
    for (const n of sim.nodes) { const o = prev.get(n.id); if (o) { n.x = o.x; n.y = o.y; carried++; } }
    const fresh = carried === 0;
    if (fresh) { sim.run(s.reduced ? 800 : 220); s.fitted = s.reduced; } else { sim.reheat(0.5); }
    s.sim = sim;
    if (fresh) s.view = fitTransform(sim.nodes, s.size.w || 800, s.size.h || 600, 28);
    kick();
  }, [graph, kick]);

  // canvas size, theme
  useEffect(() => {
    const el = wrap.current, c = canvas.current;
    if (!el || !c) return;
    const resize = () => {
      const r = el.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2), s = st.current;
      const first = s.size.w === 0;
      s.size = { w: r.width, h: r.height, dpr };
      c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
      if (first && s.sim) s.view = fitTransform(s.sim.nodes, r.width, r.height, 28);
      kick();
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(el);
    const mo = new MutationObserver(() => { st.current.colors = null; kick(); });
    const io = new IntersectionObserver(([e]) => { st.current.visible = !!e?.isIntersecting; kick(); });
    io.observe(el);
    const vis = () => kick();
    document.addEventListener("visibilitychange", vis);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const s = st.current;
    return () => { ro.disconnect(); mo.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", vis); cancelAnimationFrame(s.raf); s.raf = 0; };
  }, [kick]);

  useEffect(() => { st.current.selected = selected; kick(); }, [selected, kick]);

  // ---------------------------------------------------------------- interaction
  const toWorld = (sx: number, sy: number) => { const { k, x, y } = st.current.view; return { x: (sx - x) / k, y: (sy - y) / k }; };
  const hit = (sx: number, sy: number): SimNode | null => {
    const sim = st.current.sim; if (!sim) return null;
    const p = toWorld(sx, sy), slop = 4 / st.current.view.k;
    for (let i = sim.nodes.length - 1; i >= 0; i--) { const n = sim.nodes[i]; if (Math.hypot(n.x - p.x, n.y - p.y) <= n.r + slop) return n; }
    return null;
  };
  const zoomAt = useCallback((factor: number, sx: number, sy: number) => {
    const v = st.current.view, k = Math.min(8, Math.max(0.15, v.k * factor)), f = k / v.k;
    st.current.view = { k, x: sx - (sx - v.x) * f, y: sy - (sy - v.y) * f };
    st.current.userMoved = true; kick();
  }, [kick]);
  const centreOn = useCallback((id: string) => {
    const s = st.current, n = s.sim?.nodes.find((m) => m.id === id);
    if (!n) return;
    const k = Math.max(s.view.k, 1.6);
    s.view = { k, x: s.size.w / 2 - n.x * k, y: s.size.h / 2 - n.y * k };
    s.userMoved = true; setSelected(id); kick();
  }, [kick]);
  const fit = useCallback(() => { const s = st.current; if (s.sim) s.view = fitTransform(s.sim.nodes, s.size.w, s.size.h, 28); kick(); }, [kick]);

  useEffect(() => {
    const c = canvas.current!;
    const pointers = new Map<number, { x: number; y: number }>();
    let drag: { id: string | null; sx: number; sy: number; moved: boolean; vx: number; vy: number } | null = null;
    let pinch: { d: number } | null = null;
    const local = (e: PointerEvent | WheelEvent) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

    const down = (e: PointerEvent) => {
      c.setPointerCapture(e.pointerId);
      const p = local(e); pointers.set(e.pointerId, p);
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }; drag = null; return; }
      const n = hit(p.x, p.y), v = st.current.view;
      drag = { id: n?.id ?? null, sx: p.x, sy: p.y, moved: false, vx: v.x, vy: v.y };
    };
    const move = (e: PointerEvent) => {
      const p = local(e);
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        zoomAt(d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch.d = d; return;
      }
      if (drag) {
        if (Math.hypot(p.x - drag.sx, p.y - drag.sy) > 3) drag.moved = true;
        if (!drag.moved) return;
        const s = st.current;
        if (drag.id) { const w = toWorld(p.x, p.y); s.sim?.pin(drag.id, w.x, w.y); }
        else { s.view = { ...s.view, x: drag.vx + p.x - drag.sx, y: drag.vy + p.y - drag.sy }; s.userMoved = true; }
        setHover(null); kick(); return;
      }
      const n = hit(p.x, p.y);
      c.style.cursor = n ? "pointer" : "grab";
      const id = n?.id ?? null;
      if (id !== st.current.hover) { st.current.hover = id; kick(); }
      setHover(n ? { id: n.id, x: p.x, y: p.y } : null);
    };
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (drag && !drag.moved) setSelected(drag.id);
      drag = null;
    };
    const leave = () => { st.current.hover = null; setHover(null); kick(); };
    let hintTimer = 0;
    const wheel = (e: WheelEvent) => {
      if (compact && !e.ctrlKey && !e.metaKey) {   // inside a page: let the page scroll, zoom with Ctrl/⌘
        setHint(true); clearTimeout(hintTimer); hintTimer = window.setTimeout(() => setHint(false), 1400); return;
      }
      e.preventDefault(); const p = local(e); zoomAt(Math.exp(-e.deltaY * 0.0015), p.x, p.y);
    };
    const dbl = (e: MouseEvent) => {   // double-click a shape to release it back to the layout
      const r = c.getBoundingClientRect(), n = hit(e.clientX - r.left, e.clientY - r.top);
      if (n) { st.current.sim?.unpin(n.id).reheat(0.3); kick(); }
    };
    c.addEventListener("pointerdown", down); c.addEventListener("pointermove", move); c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up); c.addEventListener("pointerleave", leave); c.addEventListener("wheel", wheel, { passive: false });
    c.addEventListener("dblclick", dbl);
    return () => {
      c.removeEventListener("pointerdown", down); c.removeEventListener("pointermove", move); c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up); c.removeEventListener("pointerleave", leave); c.removeEventListener("wheel", wheel); c.removeEventListener("dblclick", dbl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kick, zoomAt, compact]);

  const onKey = (e: React.KeyboardEvent) => {
    const s = st.current, step = 60;
    const pan = (dx: number, dy: number) => { s.view = { ...s.view, x: s.view.x + dx, y: s.view.y + dy }; kick(); };
    if (e.key === "ArrowLeft") pan(step, 0); else if (e.key === "ArrowRight") pan(-step, 0);
    else if (e.key === "ArrowUp") pan(0, step); else if (e.key === "ArrowDown") pan(0, -step);
    else if (e.key === "+" || e.key === "=") zoomAt(1.25, s.size.w / 2, s.size.h / 2);
    else if (e.key === "-") zoomAt(0.8, s.size.w / 2, s.size.h / 2);
    else if (e.key === "0") fit();
    else if (e.key === "Escape") setSelected(null);
    else return;
    e.preventDefault();
  };

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return graph.nodes.filter((n) => n.id.startsWith(q) || (n.name ?? "").toLowerCase().includes(q)).slice(0, 6);
  }, [query, graph]);

  const sel = selected ? byId.get(selected) : null;
  const rel = selected ? [...(graph.neighbours.get(selected) ?? [])].sort((a, b) => b.count - a.count) : [];
  const hov = hover ? byId.get(hover.id) : null;
  const isolatedCount = data.nodes.filter((n) => n.kind === "contract" && !data.links.some((l) => l.source === n.id || l.target === n.id)).length;
  const toggle = (k: keyof Options) => setOpts((o) => ({ ...o, [k]: !o[k] }));

  return (
    <div className={compact ? "" : "grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]"}>
      <div className="min-w-0">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted">
              <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M13.2 13.2 17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            <input ref={search} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a contract or wallet" aria-label="Find a contract or wallet"
                   onKeyDown={(e) => { if (e.key === "Enter" && matches[0]) { centreOn(matches[0].id); setQuery(""); } if (e.key === "Escape") setQuery(""); }}
                   className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-12 text-sm text-text shadow-[inset_0_1px_0_rgb(var(--ink-rgb)/0.04)] outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted focus:border-text focus:shadow-[0_0_0_4px_rgb(var(--ink-rgb)/0.06)]" />
            <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-muted">/</kbd>
            {matches.length > 0 && (
              <ul className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border border-line bg-surface p-1 text-sm">
                {matches.map((m) => (
                  <li key={m.id}><button type="button" onClick={() => { centreOn(m.id); setQuery(""); }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-150 hover:bg-surface-2">
                    <span className="flex min-w-0 items-center gap-2"><Glyph kind={m.kind === "contract" ? "cell" : "rect"} cell={cellKind(m.tier)} /><span className="truncate text-text">{labelOf(m)}</span></span>
                    <span className="font-mono text-[11px] text-muted">{short(m.id)}</span>
                  </button></li>
                ))}
              </ul>
            )}
          </div>
          <div role="group" aria-label="Show on the map" className="flex shrink-0 flex-wrap gap-0.5 rounded-full bg-text p-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]">
            {([["wallets", "Wallets", "rect"], ["calls", "Calls", "line"], ["deploys", "Deploys", "dash"], ["isolated", `Unlinked ${isolatedCount}`, "cell"]] as const).map(([k, l, g]) => (
              <button key={k} type="button" aria-pressed={opts[k]} onClick={() => toggle(k)}
                      className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-[background-color,color,transform,box-shadow] duration-200 ease-out active:scale-[0.96] ${opts[k]
                        ? "bg-bg text-text shadow-[0_1px_2px_rgb(0_0_0/0.18),inset_0_1px_0_rgb(255_255_255/0.6)]"
                        : "text-bg/60 hover:bg-bg/10 hover:text-bg"}`}>
                <Glyph kind={g} />{l}
              </button>
            ))}
          </div>
        </div>

        <div ref={wrap} className={`relative overflow-hidden rounded-[14px] border border-line bg-surface ${compact ? "h-[460px] sm:h-[540px]" : "h-[min(74vh,760px)] min-h-[480px]"}`}>
          <canvas ref={canvas} tabIndex={0} onKeyDown={onKey} className={`block h-full w-full outline-none focus-visible:ring-2 focus-visible:ring-accent ${compact ? "touch-pan-y" : "touch-none"}`}
                  role="img" aria-label={`Roski Atlas: ${graph.nodes.length} nodes and ${graph.links.length} links. Drag to pan, scroll or pinch to zoom, arrow keys and + / − on the keyboard, Escape to clear.`} />

          <ul className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-x-3 gap-y-1 rounded-md border border-line bg-surface/90 px-2.5 py-1.5 text-[11px] text-muted" aria-label="Legend">
            <li className="flex items-center gap-1.5"><Glyph kind="cell" cell="nucleus" />owner-verified</li>
            <li className="flex items-center gap-1.5"><Glyph kind="cell" cell="double" />self-declared</li>
            <li className="flex items-center gap-1.5"><Glyph kind="cell" cell="flagella" />proposed</li>
            <li className="flex items-center gap-1.5"><Glyph kind="cell" cell="jelly" />contract</li>
            <li className="flex items-center gap-1.5"><Glyph kind="rect" />wallet</li>
            <li className="flex items-center gap-1.5"><Glyph kind="dash" />deployed</li>
            <li className="flex items-center gap-1.5"><Glyph kind="line" />called</li>
            <li>colour = cluster</li>
          </ul>
          {hint && (
            <p className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-md border border-line bg-surface px-3 py-1.5 text-xs text-text">
              Hold Ctrl (⌘ on Mac) and scroll to zoom
            </p>
          )}
          {hov && hover && (
            <div role="tooltip" className="pointer-events-none absolute z-10 max-w-[240px] rounded-md border border-line bg-surface px-3 py-2 text-xs text-text"
                 style={{ left: Math.min(hover.x + 14, (st.current.size.w || 400) - 250), top: hover.y + 14 }}>
              <p className="font-medium">{labelOf(hov)}</p>
              <p className="mt-0.5 font-mono text-[11px] text-muted">{short(hov.id)} · {hov.kind}</p>
              <p className="mt-1 text-muted">{hov.kind === "wallet" ? `${hov.tx.toLocaleString("en-US")} calls to contracts` : `${hov.tx.toLocaleString("en-US")} transactions received`}{hov.deployed ? ` · deployed ${hov.deployed}` : ""}</p>
            </div>
          )}
        </div>
        <p className="mt-2 text-[12px] text-muted">
          {graph.nodes.length.toLocaleString("en-US")} nodes · {graph.links.length.toLocaleString("en-US")} links. Calls are from our last {data.window.hours} h
          of indexed blocks (#{data.window.start_block.toLocaleString("en-US")}–#{data.window.end_block.toLocaleString("en-US")}); deploys are those our indexer saw.
          Size is activity, not a rating. Drag shapes or the background, scroll or pinch to zoom, double-click a shape to release it, click for details.
        </p>
      </div>

      {!compact && (
        <aside aria-label="Selected node" className="rounded-[14px] border border-line bg-surface p-4 lg:max-h-[min(74vh,760px)] lg:overflow-y-auto">
          {!sel ? (
            <div className="text-sm text-muted">
              <p className="font-medium text-text">Click any cell or wallet</p>
              <p className="mt-2">to see who deployed it, which wallets called it and what else those wallets touched. Use the search to jump to a name or address.</p>
            </div>
          ) : (
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">{sel.kind}</p>
              <p className="mt-1 break-words text-lg font-semibold text-text">{labelOf(sel)}</p>
              <p className="mt-1 break-all font-mono text-[11px] text-muted">{sel.id}</p>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div><dt className="text-[11px] text-muted">{sel.kind === "wallet" ? "Calls sent" : "Txs received"}</dt><dd className="font-mono text-text">{sel.tx.toLocaleString("en-US")}</dd></div>
                <div><dt className="text-[11px] text-muted">Contracts deployed</dt><dd className="font-mono text-text">{sel.deployed}</dd></div>
                {sel.kind === "contract" && <>
                  <div><dt className="text-[11px] text-muted">Tier</dt><dd className="text-text">{sel.tier === 3 ? "attested" : sel.tier === 2 ? "owner-verified" : sel.tier === 1 ? "self-declared" : sel.tier === 0 ? "proposed" : "unnamed"}</dd></div>
                  <div><dt className="text-[11px] text-muted">Source</dt><dd className="text-text">{sel.verified ? "published" : "not published"}</dd></div>
                </>}
              </dl>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {sel.kind === "contract" && <Link href={`/p/${sel.id}`} className="text-accent underline underline-offset-4">Contract page →</Link>}
                <Link href={`/builder/${sel.id}`} className="text-accent underline underline-offset-4">Builder profile →</Link>
              </div>
              <p className="mt-4 text-[12px] font-medium text-muted">Relationships ({rel.length})</p>
              <ul className="mt-1 divide-y divide-line text-sm">
                {rel.slice(0, 40).map((r) => {
                  const o = byId.get(r.id)!;
                  const what = r.kind === "deploy" ? (r.dir === "out" ? "deployed" : "deployed by") : (r.dir === "out" ? `called ${r.count}×` : `called by ×${r.count}`);
                  return (
                    <li key={`${r.id}${r.kind}${r.dir}`}><button type="button" onClick={() => centreOn(r.id)} className="flex w-full items-center justify-between gap-2 py-1.5 text-left hover:text-accent">
                      <span className="min-w-0 truncate">{labelOf(o)}</span><span className="shrink-0 font-mono text-[11px] text-muted">{what}</span>
                    </button></li>
                  );
                })}
              </ul>
              {rel.length > 40 && <p className="mt-1 text-[11px] text-muted">and {rel.length - 40} more</p>}
            </div>
          )}
        </aside>
      )}
    </div>
  );
}

/** Draws one living contract cell. Every kind is a circle; what lives inside it tells the category. */
function drawCell(ctx: CanvasRenderingContext2D, kind: CellKind, x: number, y: number, r: number, t: number, ph: number, alive: boolean,
                  o: { a: number; c0: string; ok: string; warn: string; k: number; dotted: boolean }) {
  const lw = (w: number) => w / Math.sqrt(o.k);
  const rim = kind === "nucleus" ? o.ok : kind === "double" ? o.warn : o.c0;
  // the membrane path is already on ctx (shapePath)
  ctx.globalAlpha = (kind === "jelly" ? 0.32 : 0.42) * o.a; ctx.fillStyle = o.c0; ctx.fill();
  ctx.globalAlpha = o.a;
  if (o.dotted) ctx.setLineDash([2.5 / o.k, 2.5 / o.k]);
  ctx.strokeStyle = rim; ctx.lineWidth = lw(kind === "nucleus" || kind === "double" ? 2.4 : 1.3); ctx.stroke(); ctx.setLineDash([]);
  if (kind === "nucleus") {   // a nucleus drifting gently inside the cell
    const nx = x + Math.cos(t * 0.6 + ph) * r * 0.14, ny = y + Math.sin(t * 0.5 + ph * 1.3) * r * 0.14;
    shapePath(ctx, "contract", nx, ny, r * 0.36, t * 1.4, ph + 2, alive);
    ctx.globalAlpha = 0.85 * o.a; ctx.fillStyle = o.ok; ctx.fill();
  } else if (kind === "double") {   // an inner membrane breathing out of step
    shapePath(ctx, "contract", x, y, r * (0.68 + (alive ? 0.03 * Math.sin(t * 1.3 + ph + Math.PI) : 0)), t, ph + Math.PI, alive);
    ctx.globalAlpha = 0.75 * o.a; ctx.strokeStyle = o.warn; ctx.lineWidth = lw(1.2); ctx.stroke();
  } else if (kind === "flagella") {   // short hairs rippling around the rim
    ctx.globalAlpha = 0.7 * o.a; ctx.strokeStyle = o.c0; ctx.lineWidth = lw(1);
    for (let i = 0; i < 9; i++) {
      const th = (i / 9) * Math.PI * 2 + ph, len = r * (0.22 + (alive ? 0.1 * Math.sin(t * 2.2 + i * 1.7 + ph) : 0));
      const bx = x + r * Math.cos(th), by = y + r * Math.sin(th), sw = alive ? Math.sin(t * 2.6 + i) * 0.35 : 0;
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + Math.cos(th + sw) * len * 0.6, by + Math.sin(th + sw) * len * 0.6, bx + Math.cos(th - sw) * len, by + Math.sin(th - sw) * len);
      ctx.stroke();
    }
  } else {   // jelly: a soft inner bell
    shapePath(ctx, "contract", x, y - r * 0.08, r * 0.62, t * 0.8, ph + 1, alive);
    ctx.globalAlpha = 0.28 * o.a; ctx.strokeStyle = o.c0; ctx.lineWidth = lw(1); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Tiny legend / control glyphs matching the map's shapes. */
function Glyph({ kind, cell = "jelly" }: { kind: "cell" | "rect" | "line" | "dash"; cell?: CellKind }) {
  const rim = cell === "nucleus" ? "var(--ok)" : cell === "double" ? "var(--warn)" : "currentColor";
  return (
    <svg aria-hidden viewBox="0 0 14 14" className="h-3.5 w-3.5 shrink-0">
      {kind === "cell" && <>
        <circle cx="7" cy="7" r="5.3" fill="currentColor" fillOpacity={0.3} stroke={rim} strokeWidth={cell === "nucleus" || cell === "double" ? 1.7 : 1.1} />
        {cell === "nucleus" && <circle cx="7.6" cy="6.4" r="2" fill="var(--ok)" />}
        {cell === "double" && <circle cx="7" cy="7" r="3.3" fill="none" stroke="var(--warn)" strokeWidth="1" />}
        {cell === "flagella" && <path d="M7 .4v1.3M12.8 4.6l-1.1.5M12 11.6l-1-.9M2 11.6l1-.9M1.2 4.6l1.1.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />}
        {cell === "jelly" && <path d="M4 7.6a3 3 0 0 1 6 0" fill="none" stroke="currentColor" strokeOpacity={0.6} strokeWidth="0.9" />}
      </>}
      {kind === "rect" && <><rect x="1.5" y="3.5" width="11" height="7" rx="2" fill="none" stroke="currentColor" strokeWidth="1.3" /><rect x="4.5" y="6.4" width="5" height="1.4" fill="currentColor" /></>}
      {kind === "line" && <path d="M1 7h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
      {kind === "dash" && <path d="M1 7h12" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.5 2" />}
    </svg>
  );
}
