"use client";
import { useEffect, useRef } from "react";

/** (14) Scroll text marquee: a giant line of type that slides with the page's scroll (and slowly on its own). */
export function ScrollMarquee({ words, className }: { words: string[]; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current!; let raf = 0, x = 0, last = scrollY;
    const loop = () => {
      const dy = scrollY - last; last = scrollY;
      x -= 0.35 + Math.abs(dy) * 0.6;
      const half = el.scrollWidth / 2; if (-x > half) x += half;
      el.style.transform = `translate3d(${x}px,0,0)`;
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e?.isIntersecting) raf = requestAnimationFrame(loop); });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  const line = words.join("   ·   ") + "   ·   ";
  return (
    <div className={`overflow-hidden ${className ?? ""}`} aria-label={words.join(", ")} role="img">
      <div ref={ref} aria-hidden="true" className="display flex w-max whitespace-nowrap will-change-transform">
        <span>{line}</span><span>{line}</span>
      </div>
    </div>
  );
}
