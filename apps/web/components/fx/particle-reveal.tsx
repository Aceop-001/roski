"use client";
import { useEffect, useRef, useState } from "react";
import { ink } from "./theme";

/**
 * (8) Particle reveal: when `active` turns true (wallet connected), ink particles stream in and gather into the panel,
 * then the real form fades up beneath them. The form is in the DOM throughout; only its opacity animates.
 */
export function ParticleReveal({ active, children }: { active: boolean; children: React.ReactNode }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState(!active);
  useEffect(() => {
    if (!active) { setShown(true); return; }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(true); return; }
    setShown(false);
    const c = cv.current!; const ctx = c.getContext("2d")!; const dpr = Math.min(2, devicePixelRatio || 1);
    const w = c.clientWidth, h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const P = Array.from({ length: 420 }, () => ({ x: Math.random() < .5 ? -20 : w + 20, y: Math.random() * h, tx: Math.random() * w, ty: Math.random() * h, d: Math.random() * 300 }));
    let raf = 0; const t0 = performance.now();
    const loop = (t: number) => {
      const p = Math.min(1, (t - t0) / 900); ctx.clearRect(0, 0, w, h);
      for (const q of P) { const k = Math.min(1, Math.max(0, (t - t0 - q.d) / 600)); const e = 1 - Math.pow(1 - k, 3);
        ctx.fillStyle = ink(0.55 * (1 - p * 0.9)); ctx.fillRect(q.x + (q.tx - q.x) * e, q.y + (q.ty - q.y) * e, 1.6, 1.6); }
      if (p > 0.55) setShown(true);
      if (p < 1) raf = requestAnimationFrame(loop); else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active]);
  return (
    <div className="relative">
      <canvas ref={cv} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
      <div className={`transition-opacity duration-500 ${shown ? "opacity-100" : "opacity-0"}`}>{children}</div>
    </div>
  );
}
