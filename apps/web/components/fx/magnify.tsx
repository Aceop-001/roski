"use client";
import { useRef, useState } from "react";

/** (2) Magnify HUD: a scanner reticle rides the cursor across its panel and reads out the position. Pointer-only. */
export function Magnify({ className, children, label = "scan" }: { className?: string; children: React.ReactNode; label?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [p, setP] = useState<{ x: number; y: number } | null>(null);
  return (
    <div ref={ref} className={`relative ${className ?? ""}`}
         onPointerMove={(e) => { if (e.pointerType !== "mouse") return; const r = ref.current!.getBoundingClientRect(); setP({ x: e.clientX - r.left, y: e.clientY - r.top }); }}
         onPointerLeave={() => setP(null)}>
      {children}
      {p && (
        <svg aria-hidden="true" className="pointer-events-none absolute motion-reduce:hidden" width="132" height="132"
             style={{ left: p.x - 66, top: p.y - 66 }} viewBox="0 0 132 132">
          <circle cx="66" cy="66" r="52" fill="none" stroke="rgba(11,11,12,.35)" />
          <circle cx="66" cy="66" r="2" fill="#c8342b" />
          {[[66, 6, 66, 22], [66, 110, 66, 126], [6, 66, 22, 66], [110, 66, 126, 66]].map(([a, b, c, d], i) => <line key={i} x1={a} y1={b} x2={c} y2={d} stroke="rgba(11,11,12,.45)" />)}
          <path d="M30 40V30h10M92 30h10v10M102 92v10H92M40 102H30V92" fill="none" stroke="#c8342b" strokeWidth="1.5" />
          <text x="106" y="20" fontSize="8" fontFamily="JetBrains Mono Variable, monospace" fill="rgba(11,11,12,.6)">{label}</text>
          <text x="106" y="30" fontSize="8" fontFamily="JetBrains Mono Variable, monospace" fill="rgba(11,11,12,.6)">x {Math.round(p.x)}</text>
          <text x="106" y="40" fontSize="8" fontFamily="JetBrains Mono Variable, monospace" fill="rgba(11,11,12,.6)">y {Math.round(p.y)}</text>
        </svg>
      )}
    </div>
  );
}
