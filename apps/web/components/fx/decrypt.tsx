"use client";
import { useEffect, useState } from "react";
import { useMotionOK } from "./use-motion";

const HEX = "0123456789abcdef", ALNUM = "abcdefghijklmnopqrstuvwxyz0123456789-";

/**
 * (1) Decrypt reveal / (16) randomized text: characters resolve left to right out of cipher noise.
 * Server-renders the real text; screen readers always get the real text (the scramble is aria-hidden).
 */
export function Decrypt({ text, className, delay = 0, duration = 900 }: { text: string; className?: string; delay?: number; duration?: number }) {
  const ok = useMotionOK();
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (!ok) { setShown(text); return; }
    const pool = /^0x[0-9a-f]+$/i.test(text) ? HEX : ALNUM;
    let raf = 0; const t0 = performance.now() + delay;
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / duration));
      const fixed = Math.floor(p * text.length);
      setShown(text.split("").map((c, i) => (i < fixed || c === " " || (i < 2 && text.startsWith("0x")) ? c : pool[(Math.random() * pool.length) | 0])).join(""));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ok, text, delay, duration]);
  return <span className={className}><span className="sr-only">{text}</span><span aria-hidden="true">{shown}</span></span>;
}
