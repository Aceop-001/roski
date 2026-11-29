"use client";
import { useEffect, useRef } from "react";
import { onVisibleFrames } from "./use-motion";
import { ink, stamp } from "./theme";

/**
 * (4) Glyph rain: columns of hex glyphs fall through the hero. The glyph streams are real transaction hashes and addresses
 * from the indexed window (passed in by the server), so the "rain" is literally the chain's recent traffic.
 */
export function GlyphRain({ seeds, className }: { seeds: string[]; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!; const ctx = cv.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const src = (seeds.length ? seeds : ["0x"]).map((s) => s.replace(/^0x/, ""));
    let w = 0, h = 0, cols: { x: number; y: number; v: number; s: string }[] = [];
    const size = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Array.from({ length: Math.floor(w / 26) }, (_, i) => ({ x: i * 26 + 8, y: Math.random() * h * 1.6, v: 0.45 + Math.random() * 1.0, s: src[i % src.length]! }));
    };
    size(); addEventListener("resize", size);
    const draw = () => {
      ctx.clearRect(0, 0, w, h); ctx.font = '12px "JetBrains Mono Variable", ui-monospace, monospace';
      for (const c of cols) {
        for (let k = 0; k < 14; k++) {
          const y = c.y - k * 15; if (y < -15 || y > h) continue;
          const ch = c.s[(Math.floor(c.y / 15) + k) % c.s.length]!;
          ctx.fillStyle = k === 0 ? stamp(0.8) : ink(0.24 * (1 - k / 14));
          ctx.fillText(ch, c.x, y);
        }
        if (!still) { c.y += c.v; if (c.y - 14 * 15 > h) { c.y = -20; c.s = src[(Math.random() * src.length) | 0]!; } }
      }
    };
    if (still) { cols.forEach((c) => { c.y = Math.random() * h; }); draw(); return () => removeEventListener("resize", size); }
    const stop = onVisibleFrames(cv, draw);
    return () => { stop(); removeEventListener("resize", size); };
  }, [seeds]);
  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
