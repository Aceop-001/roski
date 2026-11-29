"use client";
import { useEffect, useRef, useState } from "react";
import { useMotionOK } from "./use-motion";

/** (11) Counts up to a real value the first time it scrolls into view; tabular digits, no layout shift. */
export function MotionNumber({ value, className, testId }: { value: number; className?: string; testId?: string }) {
  const ok = useMotionOK();
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(value);
  useEffect(() => {
    if (!ok || !ref.current) { setV(value); return; }
    let raf = 0; let started = false;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting || started) return; started = true;
      const t0 = performance.now(), from = 0, d = 1100;
      const step = (t: number) => { const p = Math.min(1, (t - t0) / d); const ease = 1 - Math.pow(1 - p, 4);
        setV(Math.round(from + (value - from) * ease)); if (p < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    io.observe(ref.current);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [ok, value]);
  return <span ref={ref} className={`tabular ${className ?? ""}`}><span className="sr-only" data-testid={testId}>{value.toLocaleString("en-US")}</span><span aria-hidden="true">{v.toLocaleString("en-US")}</span></span>;
}
