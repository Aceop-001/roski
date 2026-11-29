"use client";
import { useEffect, useRef } from "react";
import { onVisibleFrames } from "./use-motion";
import { ink } from "./theme";

/** (5) Block grid: a field of tiles that lift and darken in a ripple travelling out from the cursor. Decorative. */
export function BlockGrid({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!; const ctx = cv.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0; const S = 28; let mx = -999, my = -999, t0 = 0;
    const size = () => { const dpr = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); addEventListener("resize", size);
    const host = cv.parentElement!;
    const move = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; t0 = performance.now(); };
    host.addEventListener("pointermove", move);
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (let x = 0; x < w; x += S) for (let y = 0; y < h; y += S) {
        const d = Math.hypot(x + S / 2 - mx, y + S / 2 - my);
        const wave = still ? 0 : Math.max(0, Math.cos((d - (t - t0) * 0.35) / 22)) * Math.max(0, 1 - d / 260);
        ctx.fillStyle = ink(0.03 + wave * 0.12);
        const inset = 3 - wave * 2.5;
        ctx.fillRect(x + inset, y + inset, S - inset * 2, S - inset * 2);
      }
    };
    if (still) { draw(0); return () => { removeEventListener("resize", size); host.removeEventListener("pointermove", move); }; }
    const stop = onVisibleFrames(cv, draw);
    return () => { stop(); removeEventListener("resize", size); host.removeEventListener("pointermove", move); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
