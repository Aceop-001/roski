"use client";
import { useEffect, useRef } from "react";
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
    const LIFE = 1200;   // a ripple fades out over 1.2 s, then the grid rests
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const fade = still ? 0 : Math.max(0, 1 - (t - t0) / LIFE);
      for (let x = 0; x < w; x += S) for (let y = 0; y < h; y += S) {
        const d = Math.hypot(x + S / 2 - mx, y + S / 2 - my);
        const wave = fade && Math.max(0, Math.cos((d - (t - t0) * 0.35) / 22)) * Math.max(0, 1 - d / 260) * fade;
        ctx.fillStyle = ink(0.03 + wave * 0.12);
        const inset = 3 - wave * 2.5;
        ctx.fillRect(x + inset, y + inset, S - inset * 2, S - inset * 2);
      }
    };
    // Frames run only while a ripple is alive. Before, the grid redrew every frame it was on screen, ripple or not,
    // and the ripple never decayed in time: measured as halving the hero's frame rate once the box moved into the hero.
    let raf = 0;
    const loop = (t: number) => { draw(t); raf = t - t0 < LIFE ? requestAnimationFrame(loop) : 0; };
    const move = (e: PointerEvent) => {
      if (still) return;
      const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; t0 = performance.now();
      if (!raf) raf = requestAnimationFrame(loop);
    };
    host.addEventListener("pointermove", move);
    const resize = () => { size(); draw(t0 + LIFE); };
    removeEventListener("resize", size); addEventListener("resize", resize);
    draw(t0 + LIFE);   // the resting grid
    // a resting grid no longer redraws on its own, so repaint it when the theme flips
    const mo = new MutationObserver(() => requestAnimationFrame(() => draw(t0 + LIFE)));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => { cancelAnimationFrame(raf); mo.disconnect(); removeEventListener("resize", resize); host.removeEventListener("pointermove", move); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
