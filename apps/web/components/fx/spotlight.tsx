"use client";
import { useRef } from "react";

/** (12) Spotlight card: a soft light follows the cursor (CSS vars feed .spotlight::before in globals.css). */
export function Spotlight({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} className={`spotlight ${className ?? ""}`}
         onPointerMove={(e) => { const r = ref.current!.getBoundingClientRect(); ref.current!.style.setProperty("--mx", `${e.clientX - r.left}px`); ref.current!.style.setProperty("--my", `${e.clientY - r.top}px`); }}>
      {children}
    </div>
  );
}
