"use client";
import { useEffect } from "react";

/**
 * §13 motion budget, `/` only: ONE pinned section (desktop) + Lenis smooth scroll on desktop. The 3-line hero stagger is
 * CSS (globals.css `.hero-line`): a lazily loaded GSAP `from(opacity: 0)` hid already-painted text, then faded it back in
 * (measured 15/15 loads, D-021).
 * prefers-reduced-motion returns before any timeline exists (not just CSS). GSAP/Lenis load after first paint.
 */
export function HomeMotion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cleanup = () => {};
    let cancelled = false;
    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const ctx = gsap.context(() => {
        const mq = gsap.matchMedia();
        mq.add("(min-width: 1024px)", () => {
          const steps = gsap.utils.toArray<HTMLElement>("[data-step]");
          const tl = gsap.timeline({ scrollTrigger: { trigger: "[data-pin]", start: "top top+=72", end: "+=500", pin: true, scrub: 0.4 } });
          // movement only: dimming the resting steps failed WCAG contrast (axe, M14) — text stays at full contrast
          steps.forEach((s, i) => { if (i > 0) tl.from(s, { y: 40, duration: 1, ease: "none" }); });
        });
      });
      let lenis: { raf: (t: number) => void; destroy: () => void } | null = null;
      let raf = 0;
      if (window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches) {
        const { default: Lenis } = await import("lenis");
        if (cancelled) { ctx.revert(); return; }
        lenis = new Lenis({ duration: 1.0 });
        const loop = (t: number) => { lenis!.raf(t); raf = requestAnimationFrame(loop); };
        raf = requestAnimationFrame(loop);
      }
      cleanup = () => { cancelAnimationFrame(raf); lenis?.destroy(); ctx.revert(); };
    })();
    return () => { cancelled = true; cleanup(); };
  }, []);
  return null;
}
