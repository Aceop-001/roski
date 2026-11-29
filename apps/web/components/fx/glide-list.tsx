"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Leaderboard motion for any list: rows rise in with a short stagger, and one soft highlight glides from row to row
 * under the pointer instead of each row flashing on its own. Wrap an <ol>/<ul> whose direct children are the rows.
 */
export function GlideList({ children, className = "", as: Tag = "ol", label, testId }: { children: React.ReactNode; className?: string; as?: "ol" | "ul"; label?: string; testId?: string }) {
  const ref = useRef<HTMLOListElement & HTMLUListElement>(null);
  const [hl, setHl] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    [...el.children].forEach((li, i) => { if (li instanceof HTMLElement && !li.dataset.glideHl) li.style.setProperty("--i", String(Math.min(i, 14))); });
  }, [children]);
  const over = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const li = (e.target as HTMLElement).closest("li");
    if (!li || li.parentElement !== el) return;
    setHl({ top: li.offsetTop, height: li.offsetHeight });
  };
  return (
    <Tag ref={ref} aria-label={label} data-testid={testId} onPointerOver={over} onPointerLeave={() => setHl(null)} className={`glide relative ${className}`}>
      <li aria-hidden data-glide-hl="1" className="glide-hl" style={hl ? { transform: `translateY(${hl.top}px)`, height: hl.height, opacity: 1 } : { opacity: 0 }} />
      {children}
    </Tag>
  );
}
