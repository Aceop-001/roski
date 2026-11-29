"use client";
import { useEffect, useState } from "react";

/** false until mounted, then whether the visitor allows motion. Effects render their final state when false. */
export function useMotionOK() {
  const [ok, setOk] = useState(false);
  useEffect(() => { setOk(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  return ok;
}

/** Runs `tick` on animation frames only while `el` is on screen. */
export function onVisibleFrames(el: Element, tick: (t: number) => void) {
  let raf = 0, live = false;
  const loop = (t: number) => { tick(t); raf = requestAnimationFrame(loop); };
  const io = new IntersectionObserver(([e]) => {
    if (e?.isIntersecting && !live) { live = true; raf = requestAnimationFrame(loop); }
    else if (!e?.isIntersecting && live) { live = false; cancelAnimationFrame(raf); }
  });
  io.observe(el);
  return () => { io.disconnect(); cancelAnimationFrame(raf); };
}
