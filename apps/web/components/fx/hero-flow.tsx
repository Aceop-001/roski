"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";

export type HeroNode = { id: string; x: number; y: number; w?: number; label: string; sub: string; detail: string; tone?: "accent" };
export type HeroEdge = { from: string; to: string; label?: string };
export type HeroRun = { id: string; time: string; label: string; right: string; href: string };

const VW = 760, VH = 300, NODE_H = 52;
// the same graph read top to bottom, for containers under 520px
const TALL: { vw: number; vh: number; at: Record<string, { x: number; y: number; w: number }> } = {
  // 60 units of headroom at the top for the horizontal toolbar
  vw: 340, vh: 580,
  at: {
    chain: { x: 90, y: 105, w: 130 }, explorer: { x: 250, y: 105, w: 130 },
    core: { x: 110, y: 230, w: 150 }, db: { x: 270, y: 230, w: 120 },
    web: { x: 60, y: 370, w: 104 }, sdk: { x: 170, y: 370, w: 104 }, badge: { x: 280, y: 370, w: 104 },
    you: { x: 170, y: 510, w: 110 },
  },
};
// pulses travel stage by stage: sources -> indexer -> readers -> you
const STAGES = [["chain>core", "explorer>core"], ["core>db", "core>web", "core>sdk", "core>badge"], ["web>you", "sdk>you", "badge>you"]];
const RUN_PATH = ["chain>core", "core>web", "web>you"];   // the path a live read takes; drawn in red
const ZOOMS = [1, 1.25, 1.5];
type Tool = "select" | "zoom" | "branch";

/**
 * The hero's system map, laid out like the reference's canvas card (Relay capture, hero frames f020-f075 at 30 fps):
 * header bar with a live state, a dot-grid canvas, a floating left toolbar, a zoom badge, branch pills on the curves,
 * a status pill under the indexer, and a feed of real recent activity underneath.
 * Content is Roski's own: the nodes and edges of /docs/architecture (System map) and live figures from the API.
 */
export function HeroFlow({ nodes, edges, title, meta, live, status, runs, caption }: {
  nodes: HeroNode[]; edges: HeroEdge[]; title: string; meta: string; live: boolean;
  status?: { node: string; text: string }; runs: HeroRun[]; caption: ReactNode;
}) {
  const card = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const planes = useRef<(HTMLDivElement | null)[]>([]);
  const st = useRef({ px: 0, py: 0, z: 1, drag: null as null | { id: number; x: number; y: number; px: number; py: number; moved: boolean }, motion: true });
  const [active, setActive] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [tool, setTool] = useState<Tool>("select");
  const [zoom, setZoom] = useState(1);
  const [playing, setPlaying] = useState(true);
  const [run, setRun] = useState<string | null>(null);

  const apply = useCallback(() => {
    const s = st.current, t = `translate3d(${s.px}px, ${s.py}px, 0) scale(${s.z})`;
    for (const el of planes.current) if (el) el.style.transform = t;
  }, []);
  const clampPan = useCallback(() => {
    const s = st.current, el = stage.current; if (!el) return;
    const mx = el.clientWidth * (0.22 + (s.z - 1) * 0.5), my = el.clientHeight * (0.22 + (s.z - 1) * 0.5);
    s.px = Math.max(-mx, Math.min(mx, s.px)); s.py = Math.max(-my, Math.min(my, s.py));
  }, []);

  // pulses: a bright dot rides each edge of a stage; stages follow one another (about 0.55 s each)
  const pulse = useCallback((only?: string[]) => {
    if (!st.current.motion) return;
    const root = stage.current; if (!root) return;
    const visible = planes.current.find((p) => p && p.offsetParent !== null); if (!visible) return;
    const stages = only ? only.map((e) => [e]) : STAGES;
    stages.forEach((ids, si) => ids.forEach((id) => {
      const path = visible.querySelector<SVGPathElement>(`path[data-edge="${id}"]`);
      const dot = visible.querySelector<SVGCircleElement>(`circle[data-pulse="${id}"]`);
      if (!path || !dot) return;
      const len = path.getTotalLength(), t0 = performance.now() + si * 480;
      const step = (now: number) => {
        const p = Math.min(1, Math.max(0, (now - t0) / 560));
        if (now >= t0) {
          const e = 1 - Math.pow(1 - p, 2), pt = path.getPointAtLength(len * e);
          dot.setAttribute("cx", String(pt.x)); dot.setAttribute("cy", String(pt.y));
          dot.style.opacity = p < 1 ? String(Math.min(1, p * 6)) : "0";
        }
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }));
  }, []);

  useEffect(() => {
    const el = stage.current; if (!el) return;
    st.current.motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ro = new ResizeObserver(() => { clampPan(); apply(); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [apply, clampPan]);

  // the live read repeats every 3.2 s while the card is on screen and not paused ("live" in the header pauses it)
  useEffect(() => {
    const el = card.current; if (!el || !playing || !live || !st.current.motion) return;
    let id = 0, onScreen = false;
    const io = new IntersectionObserver(([e]) => { onScreen = !!e?.isIntersecting; });
    io.observe(el);
    const first = window.setTimeout(() => pulse(RUN_PATH), 1400);
    id = window.setInterval(() => { if (onScreen && !document.hidden) pulse(RUN_PATH); }, 3200);
    return () => { io.disconnect(); clearTimeout(first); clearInterval(id); };
  }, [playing, live, pulse]);

  // perspective lean that follows the pointer over the hero (reference: the card's angle changes with the cursor)
  useEffect(() => {
    const el = card.current, hero = el?.closest("section"); if (!el || !hero || !st.current.motion) return;
    if (!matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)").matches) return;
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const tick = () => {
      cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
      el.style.setProperty("--ry", `${(-7 + cx * 4).toFixed(2)}deg`); el.style.setProperty("--rx", `${(3 - cy * 3).toFixed(2)}deg`);
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      const r = hero.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width - 0.5; ty = (e.clientY - r.top) / r.height - 0.5;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const leave = () => { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(tick); };
    el.dataset.tilt = "";
    hero.addEventListener("pointermove", move); hero.addEventListener("pointerleave", leave);
    return () => { cancelAnimationFrame(raf); hero.removeEventListener("pointermove", move); hero.removeEventListener("pointerleave", leave); };
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || tool !== "select") return;
    const s = st.current; s.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, px: s.px, py: s.py, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = st.current, el = stage.current; if (!el || !s.drag || s.drag.id !== e.pointerId) return;
    const dx = e.clientX - s.drag.x, dy = e.clientY - s.drag.y;
    if (!s.drag.moved && Math.hypot(dx, dy) > 4) { s.drag.moved = true; el.setPointerCapture(e.pointerId); setDragging(true); }
    if (s.drag.moved) { s.px = s.drag.px + dx; s.py = s.drag.py + dy; clampPan(); apply(); }
  };
  const endDrag = (e: React.PointerEvent) => {
    const s = st.current;
    if (s.drag && s.drag.id === e.pointerId) { if (s.drag.moved) { stage.current?.releasePointerCapture(e.pointerId); setDragging(false); } s.drag = null; }
  };
  const onClickCapture = (e: React.MouseEvent) => { if (dragging) e.stopPropagation(); };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const d: Record<string, [number, number]> = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] };
    const m = d[e.key]; if (!m) return;
    e.preventDefault(); const s = st.current; s.px += m[0]; s.py += m[1]; clampPan(); apply();
  };

  const setZ = (z: number) => { st.current.z = z; setZoom(z); clampPan(); apply(); };
  const pickTool = (t: Tool) => {
    setTool(t);
    if (t === "zoom") setZ(ZOOMS[(ZOOMS.indexOf(st.current.z) + 1) % ZOOMS.length]!);
    if (t === "branch") { const s = st.current; s.px = 0; s.py = 0; setZ(1); pulse(); }
  };
  const pickRun = (id: string) => { setRun(id); pulse(RUN_PATH); };

  const shown = nodes.find((n) => n.id === (active ?? pinned));
  const W = (n: HeroNode) => n.w ?? 132;

  const renderPlane = (kind: "wide" | "tall") => {
    const vw = kind === "wide" ? VW : TALL.vw, vh = kind === "wide" ? VH : TALL.vh;
    const pos = (n: HeroNode) => (kind === "wide" ? { x: n.x, y: n.y, w: W(n) } : TALL.at[n.id] ?? { x: n.x, y: n.y, w: 100 });
    const at = (id: string) => pos(nodes.find((n) => n.id === id)!);
    const path = (a: { x: number; y: number; w: number }, b: { x: number; y: number; w: number }) => {
      const dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) >= Math.abs(dy)) {
        const ax = a.x + Math.sign(dx) * a.w / 2, bx = b.x - Math.sign(dx) * b.w / 2, mx = (ax + bx) / 2;
        return `M${ax} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${bx} ${b.y}`;
      }
      const ay = a.y + Math.sign(dy) * NODE_H / 2, by = b.y - Math.sign(dy) * NODE_H / 2, my = (ay + by) / 2;
      return `M${a.x} ${ay} C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${by}`;
    };
    const statusNode = status ? nodes.find((n) => n.id === status.node) : undefined;
    return (
      <div ref={(el) => { planes.current[kind === "wide" ? 0 : 1] = el; }} className={`flow-plane plane-${kind}`}>
        <svg viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
          {edges.map((e) => {
            const id = `${e.from}>${e.to}`, a = at(e.from), b = at(e.to), d = path(a, b);
            const lit = shown && (shown.id === e.from || shown.id === e.to);
            const running = live && RUN_PATH.includes(id);
            return (
              <g key={id}>
                <path d={d} data-edge={id} fill="none" strokeWidth={lit ? 2 : 1.5}
                      style={{ stroke: lit || running ? "var(--accent)" : "rgb(255 255 255 / .18)", opacity: running && !lit ? 0.75 : 1, transition: "stroke 180ms, opacity 180ms" }} />
                <circle data-pulse={id} r="3.5" cx={-20} cy={-20} className="flow-pulse" />
                {e.label && (() => {
                  const mx = (a.x + b.x) / 2 + (kind === "tall" ? 22 : 0), my = (a.y + b.y) / 2, wl = e.label.length * 6.6 + 14;
                  return (<g><rect x={mx - wl / 2} y={my - 9} width={wl} height="18" rx="6" className="flow-pill-bg" />
                    <text x={mx} y={my + 4} textAnchor="middle" fontSize="11" fontFamily="JetBrains Mono Variable, monospace" style={{ fill: "var(--text-2)" }}>{e.label}</text></g>);
                })()}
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
              <span aria-hidden="true" className="flow-port flow-port-l" /><span aria-hidden="true" className="flow-port flow-port-r" />
              <span className="flow-label block font-semibold leading-tight">{n.label}</span>
              <span className="flow-sub block font-mono leading-tight text-[var(--text-2)]">{n.sub}</span>
            </button>
          );
        })}
        {status && statusNode && (() => {
          const p = pos(statusNode);
          return <span className="flow-status" style={{ left: `${((p.x - p.w / 2) / vw) * 100}%`, top: `${((p.y + NODE_H / 2 + 10) / vh) * 100}%` }}>
            <span aria-hidden="true" className="live-dot" />{status.text}</span>;
        })()}
      </div>
    );
  };

  const TOOLS: { id: Tool; label: string; icon: ReactNode }[] = [
    { id: "select", label: "Select and drag the map", icon: <path d="M5 3l12 6-5 1.6L10 16z" fill="currentColor" /> },
    { id: "zoom", label: `Zoom in (now ${Math.round(zoom * 100)}%)`, icon: <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" /> },
    { id: "branch", label: "Re-centre the map and run a pulse through it", icon: <path d="M6 4v8a4 4 0 0 0 4 4h4M6 8h4a4 4 0 0 1 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" /> },
  ];

  return (
    <figure ref={card} className="flow-wrap glass hero-card">
      <figcaption className="flex items-center justify-between gap-3 border-b border-[var(--glass-line)] px-5 py-3.5 text-[14px]">
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="truncate font-medium text-text">{title}</span>
          <span aria-hidden="true" className="flow-meta text-[var(--text-2)]">|</span>
          <span className="flow-meta truncate font-mono text-[13px] text-[var(--text-2)]">{meta}</span>
        </span>
        {live
          ? <button type="button" onClick={() => setPlaying((p) => !p)} aria-pressed={!playing}
                    aria-label={playing ? "Live. Pause the moving pulses" : "Paused. Resume the moving pulses"}
                    className="shrink-0 rounded-full px-2 py-1 font-mono text-[13px] text-[var(--accent-glass,var(--accent))] hover:bg-[rgb(var(--stamp-rgb)/.1)]">
              {playing ? "live" : "paused"}</button>
          : <span className="shrink-0 font-mono text-[13px] text-[var(--text-2)]">offline</span>}
      </figcaption>
      <div ref={stage} role="group" tabIndex={0} aria-label={`${title}. Use the arrow keys to move the map; tab to each step for its description.`}
           className="flow-stage w-full outline-offset-[-3px]" data-dragging={dragging ? "" : undefined} data-tool={tool}
           onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}
           onClickCapture={onClickCapture} onKeyDown={onKeyDown}>
        {renderPlane("wide")}
        {renderPlane("tall")}
        <div role="toolbar" aria-label="Map tools" aria-orientation="vertical" className="flow-tools">
          {TOOLS.map((t) => (
            <button key={t.id} type="button" aria-label={t.label} aria-pressed={tool === t.id} onClick={() => pickTool(t.id)} className="flow-tool">
              <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">{t.icon}</svg>
            </button>
          ))}
        </div>
        <span className="flow-zoom" aria-live="polite">{Math.round(zoom * 100)}%</span>
      </div>
      <p id="flow-detail" role="status" className="min-h-[3.25rem] border-t border-[var(--glass-line)] px-5 py-3 text-[14px] leading-6 text-[var(--text-2)]">
        {/* keyed so each new readout cross-fades in (swap-in) instead of snapping */}
        <span key={shown?.id ?? "caption"} className="swap-in block">
          {shown ? <><span className="font-medium text-text">{shown.label}.</span> {shown.detail}</> : caption}
        </span>
      </p>
      {runs.length > 0 && (
        <div className="border-t border-[var(--glass-line)] px-5 pb-4 pt-3">
          <p className="font-mono text-[12px] text-[var(--text-2)]">latest activity</p>
          <ul className="mt-2 space-y-0.5">
            {runs.map((r) => (
              <li key={r.id} className="flow-run" data-active={run === r.id ? "" : undefined}>
                <button type="button" onClick={() => pickRun(r.id)} className="flex min-w-0 flex-1 items-center gap-3 py-1.5 text-left">
                  <span aria-hidden="true" className="live-dot" />
                  <span className="font-mono text-[12.5px] text-[var(--text-2)] tabular">{r.time}</span>
                  <span className="truncate font-mono text-[12.5px] text-text">{r.label}</span>
                </button>
                <Link href={r.href} className="shrink-0 font-mono text-[12.5px] text-[var(--text-2)] tabular hover:text-text">{r.right}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </figure>
  );
}
