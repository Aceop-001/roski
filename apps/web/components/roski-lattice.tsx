"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { layoutLattice, TIER_STYLE, VIEW, type LatticeContract, type LatticeTier } from "@/lib/lattice";

/* Tier colours are CSS variables, so they go in style (SVG presentation attributes do not resolve var()). */

/**
 * Roski Lattice: the builder as a hexagonal core, each deployed contract a plate on one of six spokes.
 * Polygons, rects, lines and text only. Geometry lives in lib/lattice.ts; this file draws it and handles focus.
 */
export function RoskiLattice({ address, contracts, builderTier }: { address: string; contracts: LatticeContract[]; builderTier: LatticeTier }) {
  const router = useRouter();
  const { plates, core, guides } = layoutLattice(contracts);
  const [active, setActive] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const touch = useRef(false);

  // keep figures fresh without a client fetch: ask the server component to re-render every 60 s while visible
  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) router.refresh(); }, 60_000);
    return () => clearInterval(id);
  }, [router]);

  const coreStyle = TIER_STYLE[builderTier];
  const cur = active === null ? null : plates[active];
  const shortAddr = `${address.slice(0, 6)}…${address.slice(-4)}`;

  return (
    <div className="relative mx-auto w-full max-w-[640px]" onMouseLeave={() => setActive(null)}>
      <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} className="h-auto w-full text-text" role="group"
           aria-label={`Lattice of ${plates.length} contract${plates.length === 1 ? "" : "s"} deployed by ${shortAddr}`}>
        <g aria-hidden="true" stroke="currentColor" strokeOpacity={0.1} strokeWidth={1}>
          {guides.spokes.map((g, i) => <line key={`g${i}`} {...g} strokeDasharray="2 6" />)}
          {guides.ticks.map((g, i) => <line key={`t${i}`} {...g} />)}
        </g>
        {plates.map((p) => (
          <line key={`s${p.index}`} x1={p.strut.x1} y1={p.strut.y1} x2={p.strut.x2} y2={p.strut.y2}
                stroke="currentColor" strokeOpacity={0.35} strokeWidth={1} />
        ))}
        <polygon points={core.points} style={{ stroke: "var(--muted)", fill: builderTier === "unnamed" ? "none" : coreStyle.color }} strokeWidth={1.5}
                 fillOpacity={builderTier === "unnamed" ? undefined : 0.12}
                 strokeDasharray={core.dashed ? "4 4" : undefined} />
        <text x={VIEW.cx} y={VIEW.cy} textAnchor="middle" dominantBaseline="central" fontSize={9}
              className="font-mono" fill="currentColor" fillOpacity={0.7}>{shortAddr}</text>
        {plates.length === 0 && (
          <text x={VIEW.cx} y={VIEW.cy + 96} textAnchor="middle" fontSize={13} fill="currentColor" fillOpacity={0.7}>No contracts deployed.</text>
        )}
        {plates.map((p) => {
          const st = TIER_STYLE[p.contract.tier], href = `/p/${p.contract.address}`;
          return (
            <a key={p.contract.address} href={href} tabIndex={0} aria-label={p.ariaLabel} data-tier={p.contract.tier}
               className="cursor-pointer outline-none"
               onMouseEnter={() => setActive(p.index)} onFocus={() => { setActive(p.index); setFocused(p.index); }}
               onBlur={() => { setFocused(null); setActive(null); }}
               onPointerDown={(e) => { touch.current = e.pointerType === "touch"; }}
               onClick={(e) => {
                 e.preventDefault();
                 if (touch.current && active !== p.index) { setActive(p.index); return; }   // first tap shows, second opens
                 router.push(href);
               }}>
              <g transform={p.transform}>
                <rect x={-p.w / 2} y={-8} width={p.w} height={16} rx={2} fillOpacity={st.fillOpacity} style={{ fill: st.color, stroke: st.color }}
                      strokeWidth={st.strokeWidth} strokeDasharray={p.contract.source_verified ? undefined : "3 3"} />
                {focused === p.index && (
                  <rect x={-p.w / 2 - 3} y={-11} width={p.w + 6} height={22} rx={4} fill="none" style={{ stroke: "var(--ok)" }} strokeWidth={2} />
                )}
              </g>
            </a>
          );
        })}
        {/* labels sit outside the links: decoration only, the link's name is its full aria-label */}
        <g aria-hidden="true" pointerEvents="none">
          {plates.filter((p) => p.label).map((p) => (
            <text key={`l${p.index}`} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central" fontSize={10} fill="currentColor">{p.label}</text>
          ))}
        </g>
      </svg>
      {cur && (
        <div role="tooltip" className="pointer-events-none absolute z-10 w-max max-w-[220px] -translate-x-1/2 -translate-y-[calc(100%+14px)] rounded-md border border-line bg-surface-a px-3 py-2 text-xs text-text"
             style={{ left: `${(cur.x / VIEW.w) * 100}%`, top: `${(cur.y / VIEW.h) * 100}%` }}>
          <p className="font-medium">{cur.contract.name ?? "Unnamed contract"}</p>
          <p className="mt-0.5 text-muted">{TIER_STYLE[cur.contract.tier].label} · {cur.contract.transactions.toLocaleString("en-US")} transaction{cur.contract.transactions === 1 ? "" : "s"}{cur.contract.source_verified ? "" : " · source not published"}</p>
        </div>
      )}
    </div>
  );
}
