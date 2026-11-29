"use client";
import { useEffect, useRef } from "react";

/**
 * Spring-trail cursor: a bundle of soft strands that chase the pointer and settle when it stops.
 * Roski's own implementation of the spring-chain technique. Fine pointers only, never under reduced motion, and it
 * stops drawing (no animation frames) a moment after the pointer rests.
 */
const STRANDS = 16, NODES = 34, FRICTION = 0.5, DAMPENING = 0.25, TENSION = 0.98;

type P = { x: number; y: number; vx: number; vy: number };

export function CanvasCursor() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = c.getContext("2d")!;
    let raf = 0, last = 0, hue = 0, dpr = 1;
    const pos = { x: -100, y: -100 };
    let strands: { spring: number; friction: number; nodes: P[] }[] = [];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(innerWidth * dpr); c.height = Math.round(innerHeight * dpr);
    };
    const seed = () => {
      strands = Array.from({ length: STRANDS }, (_, i) => ({
        spring: 0.42 + (i / STRANDS) * 0.03 + ((i * 37) % 10) * 0.004,   // deterministic spread, no randomness needed
        friction: FRICTION + ((i * 53) % 10) * 0.001,
        nodes: Array.from({ length: NODES }, () => ({ x: pos.x, y: pos.y, vx: 0, vy: 0 })),
      }));
    };
    const dark = () => document.documentElement.dataset.theme === "dark";

    const frame = (t: number) => {
      raf = 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      const d = dark();
      ctx.globalCompositeOperation = d ? "lighter" : "source-over";
      hue = 4 + 18 * Math.sin(t / 2400);                          // drifts around Roski's stamp red
      ctx.strokeStyle = d ? `hsla(${hue}, 85%, 62%, 0.16)` : `hsla(${hue}, 70%, 42%, 0.13)`;
      ctx.lineWidth = 1;
      let energy = 0;
      for (const s of strands) {
        let k = s.spring;
        const head = s.nodes[0];
        head.vx += (pos.x - head.x) * k; head.vy += (pos.y - head.y) * k;
        for (let i = 0; i < s.nodes.length; i++) {
          const n = s.nodes[i];
          if (i > 0) {
            const prev = s.nodes[i - 1];
            n.vx += (prev.x - n.x) * k + prev.vx * DAMPENING;
            n.vy += (prev.y - n.y) * k + prev.vy * DAMPENING;
          }
          n.vx *= s.friction; n.vy *= s.friction; n.x += n.vx; n.y += n.vy;
          energy += Math.abs(n.vx) + Math.abs(n.vy);
          k *= TENSION;
        }
        const ns = s.nodes;
        ctx.beginPath(); ctx.moveTo(ns[0].x, ns[0].y);
        let i = 1;
        for (; i < ns.length - 2; i++) ctx.quadraticCurveTo(ns[i].x, ns[i].y, (ns[i].x + ns[i + 1].x) / 2, (ns[i].y + ns[i + 1].y) / 2);
        ctx.quadraticCurveTo(ns[i].x, ns[i].y, ns[i + 1].x, ns[i + 1].y);
        ctx.stroke();
      }
      // keep drawing while the strands still move, or for a moment after the pointer moved
      if (energy > 0.5 || t - last < 600) raf = requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, innerWidth, innerHeight);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (!strands.length) { pos.x = e.clientX; pos.y = e.clientY; seed(); }
      pos.x = e.clientX; pos.y = e.clientY; last = performance.now();
      if (!raf) raf = requestAnimationFrame(frame);
    };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("resize", resize); window.removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[55] h-screen w-screen" />;
}
