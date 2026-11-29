"use client";
import { useEffect, useRef } from "react";

/**
 * A live figure that counts up from 0 when it scrolls into view, then pops in the accent and settles.
 * The server renders the real value, so without JS, under reduced motion, or for a crawler the final number is what shows.
 * Timing from the reference (f514-566): cubic ease-out over 720 ms; columns stagger with `delay`.
 * Digits are written straight to the text node each frame, so React never re-renders during the count.
 */
export function CountUp({ value, delay = 0, className, testId }: { value: number; delay?: number; className?: string; testId?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches || value <= 0) return;
    const fmt = (n: number) => n.toLocaleString("en-US");
    let raf = 0, timer = 0;
    el.textContent = fmt(0);
    const run = () => {
      const t0 = performance.now();
      const step = (t: number) => {
        // a frame's timestamp can precede t0, so clamp at 0 too (otherwise the first frame reads "-0")
        const p = Math.max(0, Math.min(1, (t - t0) / 720));
        el.textContent = fmt(Math.round(value * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(step);
        else { el.classList.remove("count-pop"); void el.offsetWidth; el.classList.add("count-pop"); }
      };
      raf = requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      timer = window.setTimeout(run, delay);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { io.disconnect(); clearTimeout(timer); cancelAnimationFrame(raf); el.textContent = fmt(value); };
  }, [value, delay]);
  // assistive tech reads the fixed twin; the counting digits are visual only
  return (<>
    <span className="sr-only">{value.toLocaleString("en-US")}</span>
    <span ref={ref} aria-hidden="true" className={className} data-testid={testId}>{value.toLocaleString("en-US")}</span>
  </>);
}
