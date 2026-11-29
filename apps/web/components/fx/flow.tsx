"use client";
import { useState } from "react";

/**
 * Architecture diagrams you can explore: hover, tap or tab to a box and its connections light up while the rest dims,
 * with a note on what it is and what it talks to. A light travels each edge in order (same motion as Beam).
 * Theme-aware (fill-/stroke- token classes); `sub` lines carry live values.
 */
export type FlowNode = { id: string; x: number; y: number; w?: number; label: string; sub?: string; tone?: "accent" | "ok" | "plain"; about?: string };
export type FlowEdge = { from: string; to: string; label?: string; dashed?: boolean };

export function Flow({ nodes, edges, width = 760, height = 260, title }: { nodes: FlowNode[]; edges: FlowEdge[]; width?: number; height?: number; title: string }) {
  const [active, setActive] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const focus = pinned ?? active;
  const at = (id: string) => nodes.find((n) => n.id === id)!;
  const W = (n: FlowNode) => n.w ?? 132;
  const path = (a: FlowNode, b: FlowNode) => {
    const ax = b.x > a.x + 4 ? a.x + W(a) / 2 : b.x < a.x - 4 ? a.x - W(a) / 2 : a.x, ay = Math.abs(b.x - a.x) > 4 ? a.y : a.y + (b.y > a.y ? 26 : -26);
    const bx = b.x > a.x + 4 ? b.x - W(b) / 2 : b.x < a.x - 4 ? b.x + W(b) / 2 : b.x, by = Math.abs(b.x - a.x) > 4 ? b.y : b.y + (b.y > a.y ? -26 : 26);
    const mx = (ax + bx) / 2;
    return Math.abs(b.x - a.x) > 4 ? `M${ax} ${ay} C ${mx} ${ay}, ${mx} ${by}, ${bx} ${by}` : `M${ax} ${ay} L ${bx} ${by}`;
  };
  const touches = (e: FlowEdge) => !focus || e.from === focus || e.to === focus;
  const linked = new Set(focus ? [focus, ...edges.filter(touches).flatMap((e) => [e.from, e.to])] : []);
  const cur = focus ? at(focus) : null;
  const outs = cur ? edges.filter((e) => e.from === cur.id) : [], ins = cur ? edges.filter((e) => e.to === cur.id) : [];

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`${title}. Select a box to see what it connects to.`} className="h-auto w-full"
           onMouseLeave={() => setActive(null)}>
        {edges.map((e, i) => {
          const d = path(at(e.from), at(e.to)), on = touches(e);
          return (
            <g key={i} className="transition-opacity duration-300" opacity={on ? 1 : 0.18}>
              <path d={d} fill="none" className={focus && on ? "stroke-accent/60" : "stroke-line"} strokeWidth={focus && on ? 2 : 1.5} strokeDasharray={e.dashed ? "4 4" : undefined} />
              <path d={d} fill="none" className="beam-run stroke-accent" strokeWidth="2.2" strokeLinecap="round" pathLength={100} strokeDasharray="7 93" style={{ animationDelay: `${i * 0.3}s` }} />
              {e.label && (() => { const a = at(e.from), b = at(e.to); return <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 8} textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono Variable, monospace" className="fill-muted">{e.label}</text>; })()}
            </g>
          );
        })}
        {nodes.map((n) => {
          const on = !focus || linked.has(n.id), me = n.id === focus;
          return (
            <g key={n.id} tabIndex={0} role="button" aria-pressed={pinned === n.id}
               className="cursor-pointer outline-none transition-opacity duration-300 [&:focus-visible>rect]:stroke-accent" opacity={on ? 1 : 0.28}
               onMouseEnter={() => setActive(n.id)} onFocus={() => setActive(n.id)} onBlur={() => setActive(null)}
               onClick={() => setPinned((p) => (p === n.id ? null : n.id))}
               onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPinned((p) => (p === n.id ? null : n.id)); } }}>
              <rect x={n.x - W(n) / 2} y={n.y - 26} width={W(n)} height="52" rx="12" strokeWidth={me ? 2.2 : n.tone && n.tone !== "plain" ? 1.6 : 1}
                    className={`transition-[stroke-width] duration-200 ${me ? "fill-accent/10 stroke-accent" : `fill-surface ${n.tone === "accent" ? "stroke-accent" : n.tone === "ok" ? "stroke-ok" : "stroke-line"}`}`} />
              <text x={n.x} y={n.sub ? n.y - 3 : n.y + 4} textAnchor="middle" fontSize="12.5" fontWeight="650" fontFamily="Inter Tight Variable, sans-serif" className="pointer-events-none fill-text">{n.label}</text>
              {n.sub && <text x={n.x} y={n.y + 13} textAnchor="middle" fontSize="9.5" fontFamily="JetBrains Mono Variable, monospace" className="pointer-events-none fill-muted">{n.sub}</text>}
            </g>
          );
        })}
      </svg>
      <div aria-live="polite" className="mt-3 min-h-[3.25rem] rounded-xl border border-line bg-bg px-4 py-2.5 text-[13px] leading-6">
        {cur ? (<>
          <span className="font-medium text-text">{cur.label}</span>
          {cur.about && <span className="text-muted"> — {cur.about}</span>}
          {(ins.length > 0 || outs.length > 0) && (
            <span className="block text-[12px] text-muted">
              {ins.length > 0 && <>From {ins.map((e) => at(e.from).label).join(", ")}. </>}
              {outs.length > 0 && <>To {outs.map((e) => `${at(e.to).label}${e.label ? ` (${e.label})` : ""}`).join(", ")}.</>}
            </span>
          )}
        </>) : <span className="text-muted">Hover or tap any box to trace its connections. Click to keep it highlighted.</span>}
      </div>
    </div>
  );
}
