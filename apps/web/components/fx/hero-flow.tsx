"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export type HeroNode = { id: string; x: number; y: number; w?: number; label: string; sub: string; detail: string; tone?: "accent" };
export type HeroEdge = { from: string; to: string; label?: string };

const VW = 760, VH = 300, NODE_H = 52;
// the same graph read top to bottom, for containers under 520px: sources, then the indexer beside its database,
// then the three readers, then you
const TALL: { vw: number; vh: number; at: Record<string, { x: number; y: number; w: number }> } = {
  vw: 340, vh: 520,
  at: {
    chain: { x: 90, y: 45, w: 130 }, explorer: { x: 250, y: 45, w: 130 },
    core: { x: 110, y: 170, w: 150 }, db: { x: 270, y: 170, w: 120 },
    web: { x: 60, y: 310, w: 104 }, sdk: { x: 170, y: 310, w: 104 }, badge: { x: 280, y: 310, w: 104 },
    you: { x: 170, y: 450, w: 110 },
  },
};

/**
 * The hero's system map: the same nodes and edges as /docs/architecture (System map), on the one glass surface of the page.
 * Drag it, or use the arrow keys, to move it; it leans a few pixels toward the pointer while hovered.
 * Each node is a button: hover, focus or tap grows it slightly and shows that step's description in the strip below.
 */
export function HeroFlow({ nodes, edges, caption, title }: { nodes: HeroNode[]; edges: HeroEdge[]; caption: ReactNode; title: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const planes = useRef<(HTMLDivElement | null)[]>([]);
  const st = useRef({ px: 0, py: 0, fx: 0, fy: 0, tx: 0, ty: 0, drag: null as null | { id: number; x: number; y: number; px: number; py: number; moved: boolean }, raf: 0, motion: true });
  const [active, setActive] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // the plane is laid out in percentages and container units (globals.css), so only the pan is set from script
  const apply = useCallback(() => {
    const s = st.current, t = `translate3d(${s.px + s.fx}px, ${s.py + s.fy}px, 0)`;
    for (const el of planes.current) if (el) el.style.transform = t;
  }, []);

  const clampPan = useCallback(() => {
    const s = st.current, el = stage.current; if (!el) return;
    const mx = el.clientWidth * 0.22, my = el.clientHeight * 0.22;
    s.px = Math.max(-mx, Math.min(mx, s.px)); s.py = Math.max(-my, Math.min(my, s.py));
  }, []);

  // keep a dragged pan inside bounds when the stage is resized
  useEffect(() => {
    const el = stage.current; if (!el) return;
    st.current.motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ro = new ResizeObserver(() => { clampPan(); apply(); });
    ro.observe(el);
    const s = st.current;
    return () => { ro.disconnect(); cancelAnimationFrame(s.raf); };
  }, [apply, clampPan]);

  // pointer-follow: ease the lean toward the target each frame, stop the loop once settled
  const follow = useCallback(() => {
    const s = st.current;
    s.fx += (s.tx - s.fx) * 0.12; s.fy += (s.ty - s.fy) * 0.12;
    apply();
    s.raf = Math.abs(s.tx - s.fx) + Math.abs(s.ty - s.fy) > 0.05 ? requestAnimationFrame(follow) : 0;
  }, [apply]);
  const lean = (tx: number, ty: number) => {
    const s = st.current; if (!s.motion) return;
    s.tx = tx; s.ty = ty; if (!s.raf) s.raf = requestAnimationFrame(follow);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const s = st.current;
    s.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, px: s.px, py: s.py, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = st.current, el = stage.current; if (!el) return;
    if (s.drag && s.drag.id === e.pointerId) {
      const dx = e.clientX - s.drag.x, dy = e.clientY - s.drag.y;
      if (!s.drag.moved && Math.hypot(dx, dy) > 4) { s.drag.moved = true; el.setPointerCapture(e.pointerId); setDragging(true); }
      if (s.drag.moved) { s.px = s.drag.px + dx; s.py = s.drag.py + dy; clampPan(); apply(); }
      return;
    }
    if (e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    lean(((e.clientX - r.left) / r.width - 0.5) * 16, ((e.clientY - r.top) / r.height - 0.5) * 10);
  };
  const endDrag = (e: React.PointerEvent) => {
    const s = st.current;
    if (s.drag && s.drag.id === e.pointerId) {
      if (s.drag.moved) { stage.current?.releasePointerCapture(e.pointerId); setDragging(false); }
      s.drag = null;
    }
  };
  // a drag that started on a node must not also count as a click on it
  const onClickCapture = (e: React.MouseEvent) => { if (dragging) e.stopPropagation(); };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = 24, s = st.current;
    const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = d[e.key]; if (!m) return;
    e.preventDefault(); s.px += m[0]; s.py += m[1]; clampPan(); apply();
  };
  const reset = () => { const s = st.current; s.px = 0; s.py = 0; s.tx = 0; s.ty = 0; s.fx = 0; s.fy = 0; apply(); };

  const shown = nodes.find((n) => n.id === (active ?? pinned));

  // one plane per layout: the wide plan (as on /docs/architecture) and a tall plan of the same graph for narrow containers
  const renderPlane = (kind: "wide" | "tall") => {
    const vw = kind === "wide" ? VW : TALL.vw, vh = kind === "wide" ? VH : TALL.vh;
    const pos = (n: HeroNode) => (kind === "wide" ? { x: n.x, y: n.y, w: n.w ?? 132 } : TALL.at[n.id] ?? { x: n.x, y: n.y, w: 100 });
    const at = (id: string) => pos(nodes.find((n) => n.id === id)!);
    const path = (a: { x: number; y: number; w: number }, b: { x: number; y: number; w: number }) => {
      const dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) >= Math.abs(dy)) {   // mostly horizontal: leave and enter through the sides
        const ax = a.x + Math.sign(dx) * a.w / 2, bx = b.x - Math.sign(dx) * b.w / 2, mx = (ax + bx) / 2;
        return `M${ax} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${bx} ${b.y}`;
      }
      const ay = a.y + Math.sign(dy) * NODE_H / 2, by = b.y - Math.sign(dy) * NODE_H / 2, my = (ay + by) / 2;
      return `M${a.x} ${ay} C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${by}`;
    };
    return (
      <div ref={(el) => { planes.current[kind === "wide" ? 0 : 1] = el; }} className={`flow-plane plane-${kind}`}>
        <svg viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true" className="absolute inset-0 h-full w-full">
          {edges.map((e, i) => {
            const a = at(e.from), b = at(e.to), d = path(a, b);
            const lit = shown && (shown.id === e.from || shown.id === e.to);
            return (
              <g key={i}>
                <path d={d} fill="none" strokeWidth="1.5" style={{ stroke: lit ? "var(--accent)" : "var(--glass-line)", transition: "stroke 180ms" }} />
                <path d={d} fill="none" className="beam-run stroke-accent" strokeWidth="2.2" strokeLinecap="round" pathLength={100} strokeDasharray="7 93" style={{ animationDelay: `${i * 0.3}s` }} />
                {e.label && <text x={(a.x + b.x) / 2 + (kind === "tall" ? 18 : 0)} y={(a.y + b.y) / 2 - 8} textAnchor="middle" fontSize="11" fontFamily="JetBrains Mono Variable, monospace" style={{ fill: "var(--text-2)" }}>{e.label}</text>}
              </g>
            );
          })}
        </svg>
        {nodes.map((n) => {
          const p = pos(n);
          return (
            <button key={n.id} type="button" className="flow-node" data-tone={n.tone}
                    style={{ left: `${((p.x - p.w / 2) / vw) * 100}%`, top: `${((p.y - NODE_H / 2) / vh) * 100}%`, width: `${(p.w / vw) * 100}%`, height: `${(NODE_H / vh) * 100}%` }}
                    aria-pressed={pinned === n.id} aria-describedby="flow-detail"
                    onPointerEnter={() => setActive(n.id)} onPointerLeave={() => setActive(null)}
                    onFocus={() => setActive(n.id)} onBlur={() => setActive(null)}
                    onClick={() => setPinned((v) => (v === n.id ? null : n.id))}>
              <span className="flow-label block font-semibold leading-tight">{n.label}</span>
              <span className="flow-sub block font-mono leading-tight text-[var(--text-2)]">{n.sub}</span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <figure className="flow-wrap glass overflow-hidden">
      <figcaption className="flex items-center justify-between gap-3 border-b border-[var(--glass-line)] px-5 py-3 text-[14px]">
        <span className="font-medium text-text">{title}</span>
        <button type="button" onClick={reset} className="rounded-full px-2 py-1 font-mono text-[13px] text-[var(--text-2)] hover:text-text">center the map</button>
      </figcaption>
      <div ref={stage} role="group" tabIndex={0} aria-label={`${title}. Use the arrow keys to move the map; tab to each step for its description.`}
           className="flow-stage w-full outline-offset-[-3px]" data-dragging={dragging ? "" : undefined}
           onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}
           onPointerLeave={() => lean(0, 0)} onClickCapture={onClickCapture} onKeyDown={onKeyDown}>
        {renderPlane("wide")}
        {renderPlane("tall")}
      </div>
      <p id="flow-detail" role="status" className="min-h-[4.5rem] border-t border-[var(--glass-line)] px-5 py-3 text-[14px] leading-6 text-[var(--text-2)]">
        {shown ? <><span className="font-medium text-text">{shown.label}.</span> {shown.detail}</> : caption}
      </p>
    </figure>
  );
}
