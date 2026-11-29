/**
 * (10) Animated beam: the real path of a Roski check, as nodes joined by curves with a light travelling along each.
 * Pure SVG + SMIL-free CSS (stroke-dashoffset), server-rendered.
 */
const NODES = [
  { id: "c", x: 60, y: 120, t: "Contract", s: "0x3c70…b8c7" },
  { id: "o", x: 300, y: 60, t: "owner()", s: "staticcall, 30k gas" },
  { id: "p", x: 300, y: 180, t: "Passport", s: "soulbound, EIP-712" },
  { id: "r", x: 540, y: 120, t: "Verdict", s: "found · revoked · none" },
] as const;
const EDGES = [["c", "o"], ["c", "p"], ["o", "r"], ["p", "r"]] as const;
const OUT = ["REST API", "SDK", "CLI", "Badge"] as const;

export function Beam() {
  const at = (id: string) => NODES.find((n) => n.id === id)!;
  const curve = (a: { x: number; y: number }, b: { x: number; y: number }) => `M${a.x + 54} ${a.y} C ${(a.x + b.x) / 2} ${a.y}, ${(a.x + b.x) / 2} ${b.y}, ${b.x - 54} ${b.y}`;
  return (
    <svg viewBox="0 0 760 240" role="img" aria-label="A check reads the contract's owner() and its passport, then returns one verdict to the API, SDK, CLI and badge" className="h-auto w-full">
      {EDGES.map(([a, b], i) => (
        <g key={i}>
          <path className="stroke-line" d={curve(at(a), at(b))} fill="none" strokeWidth="1.5" />
          <path d={curve(at(a), at(b))} fill="none" strokeWidth="2" strokeLinecap="round" pathLength={100}
                strokeDasharray="8 92" className="beam-run stroke-accent" style={{ animationDelay: `${i * 0.35}s` }} />
        </g>
      ))}
      {OUT.map((o, i) => {
        const y = 48 + i * 48;
        return (
          <g key={o}>
            <path className="stroke-line" d={`M594 120 C 640 120, 640 ${y}, 676 ${y}`} fill="none" strokeWidth="1.5" />
            <path d={`M594 120 C 640 120, 640 ${y}, 676 ${y}`} fill="none" strokeWidth="2" strokeLinecap="round" pathLength={100}
                  strokeDasharray="10 90" className="beam-run stroke-text" style={{ animationDelay: `${1.2 + i * 0.2}s` }} />
            <text className="fill-text" x="684" y={y + 4} fontSize="12" fontFamily="Inter Tight Variable, sans-serif">{o}</text>
          </g>
        );
      })}
      {NODES.map((n) => (
        <g key={n.id}>
          <rect className={`fill-surface ${n.id === "p" ? "stroke-accent" : "stroke-line"}`} x={n.x - 54} y={n.y - 26} width="108" height="52" rx="12" />
          <text className="fill-text" x={n.x} y={n.y - 3} textAnchor="middle" fontSize="13" fontWeight="650" fontFamily="Inter Tight Variable, sans-serif">{n.t}</text>
          <text className="fill-muted" x={n.x} y={n.y + 14} textAnchor="middle" fontSize="9.5" fontFamily="JetBrains Mono Variable, monospace">{n.s}</text>
        </g>
      ))}
    </svg>
  );
}
