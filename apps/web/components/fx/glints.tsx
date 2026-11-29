"use client";
import { useEffect, useRef } from "react";

type Glint = { i: number; d: string; w: number; dur: number; off: number };
type Dot = { i: number; x: number; y: number; s: number; cool: boolean };

/**
 * The moving light of the ribbon field, kept out of the SVG on purpose: anything animating inside the SVG repaints the
 * whole 140vw layer every frame (measured 2-5 fps). Here each glint is a tiny element on its own layer riding its strand
 * with CSS offset-path, and each bokeh dot only changes opacity, so a frame costs compositing, not painting.
 * The box is the strands' 1600x1000 plan, scaled and centred exactly like the SVG's `xMidYMid slice` (set on resize).
 */
export function Glints({ glints, dots, w, h }: { glints: Glint[]; dots: Dot[]; w: number; h: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current, host = el?.parentElement; if (!el || !host) return;
    const fit = () => {
      const s = Math.max(host.clientWidth / w, host.clientHeight / h);
      el.style.transform = `translate(${(host.clientWidth - w * s) / 2}px, ${(host.clientHeight - h * s) / 2}px) scale(${s})`;
      el.dataset.ready = "";
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(host);
    return () => ro.disconnect();
  }, [w, h]);
  return (
    <div className="glint-host drift-a" aria-hidden="true">
      <div ref={box} className="glint-box" style={{ width: w, height: h }}>
        {glints.map((g) => (
          <span key={g.i} className="glint" style={{ offsetPath: `path("${g.d}")`, width: 40 + g.w * 14, ["--d" as string]: `${g.dur}s`, ["--o" as string]: `${g.off}s` }} />
        ))}
        {glints.filter((g) => g.i % 2 === 0).map((g, k) => (
          <span key={`s${g.i}`} className="glint glint-scroll" style={{ offsetPath: `path("${g.d}")`, width: 30 + g.w * 10, ["--n" as string]: 2 + (k % 3) }} />
        ))}
        {dots.map((b) => (
          <span key={`b${b.i}`} className="bokeh twinkle"
                style={{ left: b.x - b.s, top: b.y - b.s, width: b.s * 2, height: b.s * 2, ["--i" as string]: b.i,
                         background: b.cool ? "rgb(var(--glow-2) / .5)" : "rgb(var(--glow-1) / .45)" }} />
        ))}
      </div>
    </div>
  );
}
