"use client";
import { useEffect, useRef } from "react";

/**
 * A field of braille dots that drifts on its own: three wave sources wander on slow independent paths and their
 * interference sets each cell's dot density and opacity. Purely decorative — no pointer input, aria-hidden, paused
 * off-screen and in hidden tabs, a single still frame under reduced motion. Roski's own implementation of the
 * wave-interference ASCII technique.
 */
const CELL = 18;          // px per character cell
const FPS = 20;           // small steps per frame read as smooth; the field is batched, so 20 fps stays cheap
const PACE = 0.3;         // waves move at 30 % of their natural speed: a slow, calm drift
const LEVELS = 6;         // opacity steps: one fillStyle per step instead of one per glyph

/** Braille glyphs ordered from sparse to dense (by number of raised dots). */
const GLYPHS = (() => {
  const all = Array.from({ length: 255 }, (_, i) => i + 1);
  const dots = (n: number) => { let c = 0; for (let b = n; b; b >>= 1) c += b & 1; return c; };
  return all.sort((a, b) => dots(a) - dots(b) || a - b).map((n) => String.fromCharCode(0x2800 + n));
})();

export function AsciiField({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, dpr = 1, raf = 0, last = 0, visible = true, ink = "255 46 54";
    // the site's accent red: scarlet (--accent, #ff2e36) on dark, the deeper accent (#c42b20) on paper
    const readInk = () => { ink = document.documentElement.dataset.theme === "dark" ? "255 46 54" : "196 43 32"; };

    const size = () => {
      const r = c.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2); w = r.width; h = r.height;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      draw(performance.now());
    };
    // three sources on slow Lissajous paths across the field (in cell units)
    const sources = [
      { ax: 0.35, ay: 0.3, fx: 0.071, fy: 0.053, px: 0, py: 1.7, k: 0.42, s: 1.1 },
      { ax: 0.4, ay: 0.35, fx: 0.047, fy: 0.067, px: 2.1, py: 0.4, k: 0.33, s: 0.8 },
      { ax: 0.3, ay: 0.4, fx: 0.059, fy: 0.041, px: 4.2, py: 3.0, k: 0.37, s: 0.95 },
    ];
    function draw(t: number) {
      const cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL), time = (t / 1000) * PACE;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.font = `${CELL * 0.82}px ui-monospace, "JetBrains Mono Variable", monospace`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const src = sources.map((s) => ({ x: cols * (0.5 + s.ax * Math.sin(time * s.fx * 6.28 + s.px)), y: rows * (0.5 + s.ay * Math.sin(time * s.fy * 6.28 + s.py)), k: s.k, s: s.s }));
      const buckets: { x: number; y: number; g: string }[][] = Array.from({ length: LEVELS }, () => []);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          let v = 0;
          for (const s of src) {
            const d = Math.hypot(x - s.x, y - s.y);
            v += Math.sin(d * s.k - time * s.s) / (1 + d * 0.08);
          }
          if (Math.abs(v) < 0.28) continue;                     // quiet where the waves cancel
          const n = Math.min(1, Math.max(0, (v + 2) / 4));
          buckets[Math.min(LEVELS - 1, (n * LEVELS) | 0)].push({ x: x * CELL + CELL / 2, y: y * CELL + CELL / 2, g: GLYPHS[Math.min(GLYPHS.length - 1, (n * (GLYPHS.length - 1)) | 0)] });
        }
      }
      buckets.forEach((cells, i) => {
        if (!cells.length) return;
        ctx.fillStyle = `rgb(${ink} / ${(0.06 + ((i + 0.5) / LEVELS) * 0.2).toFixed(3)})`;
        for (const c of cells) ctx.fillText(c.g, c.x, c.y);
      });
    }
    const loop = (t: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      if (t - last >= 1000 / FPS) { last = t; draw(t); }
      raf = requestAnimationFrame(loop);
    };
    const kick = () => { if (!reduced && !raf && visible && !document.hidden) raf = requestAnimationFrame(loop); };
    readInk();
    const ro = new ResizeObserver(size); ro.observe(c);
    const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; kick(); }); io.observe(c);
    const mo = new MutationObserver(() => { readInk(); draw(performance.now()); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    document.addEventListener("visibilitychange", kick);
    size(); kick();
    return () => { ro.disconnect(); io.disconnect(); mo.disconnect(); document.removeEventListener("visibilitychange", kick); cancelAnimationFrame(raf); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}
