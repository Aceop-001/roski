"use client";
import { useEffect, useRef } from "react";

/**
 * Full-screen fibre-optic ribbon behind every page (reference: Relay capture, hero frames f040-f075 at 30 fps).
 *
 * - 140 strands, each two cubic Béziers that pinch through one knot (low left) and fan out to the top right in an S.
 *   Control points ride layered sin/cos waves at staggered frequencies, so the bundle twists and breathes.
 * - Additive blending ('lighter'): overlaps glow brighter. Strands are batched into a few colour buckets
 *   (outer crimson #660708, mid scarlet #ff2e36, core coral-white #ffccd5), so a frame is a handful of strokes.
 * - 180 sparks travel along the strands' own curves with their own speed and twinkle.
 * - Draw-in on load: the field sweeps in from the top-right corner toward the knot (reference f040-f060, ~1.1 s).
 * - Scroll: sharp at the top and bottom of the page, dimmed to ~0.25 between 25 % and 70 % so mid-page cards read,
 *   while the aurora layer (CSS, composited) comes up. Opacity changes are CSS, never a redraw.
 * - Adaptive: if frames run long it lowers its own resolution, then its strand count. Reduced motion: one still frame.
 */
const STRANDS = 140, SPARKS = 180;
// In the reference the knot sits in open space below the call to action; here the hero's left column holds the
// contract check, so the knot sits in the gap between the columns, just under the system map.
const KNOT = { x: 0.50, y: 0.84 };

type Strand = { t: number; phase: number; bucket: number };
type Spark = { s: number; u: number; speed: number; size: number; tw: number; white: boolean };
type Pt = { x: number; y: number };

function rng(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
const smooth = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const bez = (a: number, b: number, c: number, d: number, u: number) => { const v = 1 - u; return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d; };

/** Fibre opacity by scroll progress: 0.85 at the ends, 0.25 across 25-70 %, smooth in between. */
export function fiberOpacity(p: number) {
  return 0.85 - 0.6 * (smooth(0.12, 0.25, p) - smooth(0.70, 0.85, p));
}

export function FiberField() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const aurora = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cv = canvas.current!, ctx = cv.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const r = rng(11);
    const strands: Strand[] = Array.from({ length: STRANDS }, (_, i) => {
      const u = (i / (STRANDS - 1)) * 2 - 1;                  // -1..1 across the bundle
      const t = Math.sign(u) * Math.pow(Math.abs(u), 1.5) * 0.5; // denser at the core
      const a = Math.abs(t);
      return { t, phase: i * 0.37 + r() * 0.8, bucket: a < 0.08 ? 0 : a < 0.24 ? 1 : 2 };
    });
    const sparks: Spark[] = Array.from({ length: SPARKS }, () => ({
      s: Math.floor(r() * STRANDS), u: r(), speed: 0.025 + r() * 0.07, size: 1 + r(), tw: r() * Math.PI * 2, white: r() < 0.45,
    }));

    let w = 0, h = 0, q = 1, count = STRANDS, raf = 0;
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5) * q;
      w = innerWidth; h = innerHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    // control points of strand i at time s (seconds), in px
    const geom = (st: Strand, s: number) => {
      const { t, phase: f } = st;
      const k = { x: KNOT.x * w, y: (KNOT.y + 0.012 * Math.sin(s * 0.4)) * h };
      const S = { x: (0.02 + t * 0.06) * w, y: (1.10 + t * 0.03) * h };
      const c1 = { x: (0.22 + t * 0.04) * w, y: (1.04 + t * 0.02 + 0.015 * Math.sin(s * 0.27 + f)) * h };
      const c2 = { x: k.x - 0.08 * w, y: k.y + (0.09 + t * 0.012) * h };
      const P = { x: k.x + t * 0.008 * w, y: k.y + t * 0.014 * h };                         // the pinch
      const c3 = { x: 2 * P.x - c2.x, y: 2 * P.y - c2.y };                                   // smooth through the knot
      const c4 = { x: (0.66 + t * 0.30 + 0.03 * Math.sin(s * 0.31 + f)) * w, y: (0.30 + t * 0.16 + 0.04 * Math.cos(s * 0.23 + f * 1.3)) * h };
      const E = { x: (1.06 + t * 0.06) * w, y: (-0.10 + (t + 0.5) * 0.55 + 0.05 * Math.sin(s * 0.17 + f * 0.7)) * h };
      return [S, c1, c2, P, c3, c4, E] as const;
    };
    const pointOn = (g: readonly Pt[], u: number) => {
      const [a, b, c, d] = u < 0.5 ? [g[0], g[1], g[2], g[3]] : [g[3], g[4], g[5], g[6]];
      const v = u < 0.5 ? u * 2 : u * 2 - 1;
      return { x: bez(a.x, b.x, c.x, d.x, v), y: bez(a.y, b.y, c.y, d.y, v) };
    };

    const BUCKETS = [
      { color: "255,204,213", alpha: 0.46, width: 0.8 },   // core coral-white
      { color: "255,46,54", alpha: 0.5, width: 0.85 },     // mid scarlet
      { color: "102,7,8", alpha: 0.75, width: 1.0 },       // outer blood crimson
    ];
    const t0 = performance.now();

    const draw = (now: number) => {
      const s = still ? 0 : (now - t0) / 1000;
      const reveal = still ? 1 : 1 - Math.pow(1 - Math.min(1, Math.max(0, (now - t0 - 300) / 1100)), 3);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, w, h);
      if (reveal <= 0) return;
      ctx.save();
      if (reveal < 1) { ctx.beginPath(); ctx.arc(w * 1.05, -h * 0.1, reveal * Math.hypot(w, h) * 1.25, 0, Math.PI * 2); ctx.clip(); }
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      const geoms = strands.slice(0, count).map((st) => geom(st, s));
      // a soft halo under the core first, then the three sharp buckets
      ctx.strokeStyle = "rgba(255,46,54,0.07)"; ctx.lineWidth = 7; ctx.beginPath();
      geoms.forEach((g, i) => { if (strands[i]!.bucket === 0) { ctx.moveTo(g[0].x, g[0].y); ctx.bezierCurveTo(g[1].x, g[1].y, g[2].x, g[2].y, g[3].x, g[3].y); ctx.bezierCurveTo(g[4].x, g[4].y, g[5].x, g[5].y, g[6].x, g[6].y); } });
      ctx.stroke();
      BUCKETS.forEach((b, bi) => {
        ctx.strokeStyle = `rgba(${b.color},${b.alpha})`; ctx.lineWidth = b.width; ctx.beginPath();
        geoms.forEach((g, i) => { if (strands[i]!.bucket === bi) { ctx.moveTo(g[0].x, g[0].y); ctx.bezierCurveTo(g[1].x, g[1].y, g[2].x, g[2].y, g[3].x, g[3].y); ctx.bezierCurveTo(g[4].x, g[4].y, g[5].x, g[5].y, g[6].x, g[6].y); } });
        ctx.stroke();
      });
      // fade both tails so the field ends softly; strongest at the knot
      ctx.globalCompositeOperation = "destination-in";
      const fade = ctx.createLinearGradient(0, h, w, 0);
      fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(0.32, "rgba(0,0,0,1)"); fade.addColorStop(0.8, "rgba(0,0,0,0.9)"); fade.addColorStop(1, "rgba(0,0,0,0.35)");
      ctx.fillStyle = fade; ctx.fillRect(0, 0, w, h);
      // sparks ride the strands, batched by colour and twinkle level
      ctx.globalCompositeOperation = "lighter";
      for (const white of [true, false]) for (const lvl of [0.35, 0.65, 1]) {
        ctx.fillStyle = white ? `rgba(255,236,240,${lvl})` : `rgba(255,46,54,${lvl})`;
        ctx.beginPath();
        for (const sp of sparks) {
          if (sp.white !== white || sp.s >= count) continue;
          const tw = 0.5 + 0.5 * Math.sin(s * 3 + sp.tw);
          if ((tw < 0.33 ? 0.35 : tw < 0.66 ? 0.65 : 1) !== lvl) continue;
          const p = pointOn(geoms[sp.s]!, (sp.u + s * sp.speed) % 1);
          ctx.rect(p.x - sp.size / 2, p.y - sp.size / 2, sp.size, sp.size);
        }
        ctx.fill();
      }
      ctx.restore();
    };

    // scroll morph: CSS opacity only (composited), coalesced to one write per frame
    let scrollQueued = false;
    const onScroll = () => {
      if (scrollQueued) return; scrollQueued = true;
      requestAnimationFrame(() => {
        scrollQueued = false;
        const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
        const fo = fiberOpacity(scrollY / max);
        cv.style.setProperty("--fiber", String(fo));
        aurora.current?.style.setProperty("--aurora", String(0.55 + ((0.85 - fo) / 0.6) * 0.45));
      });
    };

    // adaptive quality: average frame time every 90 frames
    let frames = 0, acc = 0, last = performance.now();
    const loop = (now: number) => {
      draw(now);
      acc += now - last; last = now; frames++;
      if (frames === 90) {
        const avg = acc / frames; frames = 0; acc = 0;
        if (avg > 21) { if (q > 0.6) { q = Math.max(0.6, q - 0.2); size(); } else if (count > 80) count -= 30; }
      }
      raf = requestAnimationFrame(loop);
    };

    size(); onScroll();
    const onResize = () => { size(); if (still) draw(performance.now()); onScroll(); };
    addEventListener("resize", onResize);
    addEventListener("scroll", onScroll, { passive: true });
    if (still) draw(performance.now()); else raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", onResize); removeEventListener("scroll", onScroll); };
  }, []);

  return (
    <div className="fiber" aria-hidden="true">
      <div ref={aurora} className="aurora">
        <span className="aurora-blob aurora-a" /><span className="aurora-blob aurora-b" /><span className="aurora-blob aurora-c" />
      </div>
      <canvas ref={canvas} className="fiber-canvas" />
    </div>
  );
}
