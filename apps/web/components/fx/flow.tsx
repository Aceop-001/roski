/**
 * Architecture diagrams: nodes joined by edges, a light travelling along each edge in order (same motion as Beam).
 * Server-rendered SVG, theme-aware (fill-/stroke- token classes); `sub` lines carry live values.
 */
export type FlowNode = { id: string; x: number; y: number; w?: number; label: string; sub?: string; tone?: "accent" | "ok" | "plain" };
export type FlowEdge = { from: string; to: string; label?: string; dashed?: boolean };

export function Flow({ nodes, edges, width = 760, height = 260, title }: { nodes: FlowNode[]; edges: FlowEdge[]; width?: number; height?: number; title: string }) {
  const at = (id: string) => nodes.find((n) => n.id === id)!;
  const W = (n: FlowNode) => n.w ?? 132;
  const path = (a: FlowNode, b: FlowNode) => {
    const ax = b.x > a.x + 4 ? a.x + W(a) / 2 : b.x < a.x - 4 ? a.x - W(a) / 2 : a.x, ay = Math.abs(b.x - a.x) > 4 ? a.y : a.y + (b.y > a.y ? 26 : -26);
    const bx = b.x > a.x + 4 ? b.x - W(b) / 2 : b.x < a.x - 4 ? b.x + W(b) / 2 : b.x, by = Math.abs(b.x - a.x) > 4 ? b.y : b.y + (b.y > a.y ? -26 : 26);
    const mx = (ax + bx) / 2;
    return Math.abs(b.x - a.x) > 4 ? `M${ax} ${ay} C ${mx} ${ay}, ${mx} ${by}, ${bx} ${by}` : `M${ax} ${ay} L ${bx} ${by}`;
  };
  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title} className="h-auto w-full">
      {edges.map((e, i) => {
        const d = path(at(e.from), at(e.to));
        return (
          <g key={i}>
            <path d={d} fill="none" className="stroke-line" strokeWidth="1.5" strokeDasharray={e.dashed ? "4 4" : undefined} />
            <path d={d} fill="none" className="beam-run stroke-accent" strokeWidth="2.2" strokeLinecap="round" pathLength={100} strokeDasharray="7 93" style={{ animationDelay: `${i * 0.3}s` }} />
            {e.label && (() => { const a = at(e.from), b = at(e.to); return <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 8} textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono Variable, monospace" className="fill-muted">{e.label}</text>; })()}
          </g>
        );
      })}
      {nodes.map((n) => (
        <g key={n.id}>
          <rect x={n.x - W(n) / 2} y={n.y - 26} width={W(n)} height="52" rx="12" strokeWidth={n.tone && n.tone !== "plain" ? 1.6 : 1}
                className={`fill-surface ${n.tone === "accent" ? "stroke-accent" : n.tone === "ok" ? "stroke-ok" : "stroke-line"}`} />
          <text x={n.x} y={n.sub ? n.y - 3 : n.y + 4} textAnchor="middle" fontSize="12.5" fontWeight="650" fontFamily="Inter Tight Variable, sans-serif" className="fill-text">{n.label}</text>
          {n.sub && <text x={n.x} y={n.y + 13} textAnchor="middle" fontSize="9.5" fontFamily="JetBrains Mono Variable, monospace" className="fill-muted">{n.sub}</text>}
        </g>
      ))}
    </svg>
  );
}
