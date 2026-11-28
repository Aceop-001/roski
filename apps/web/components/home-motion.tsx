"use client";
import { useEffect } from "react";

/**
 * §13 motion budget, `/` only: a 3-line hero stagger + ONE pinned section (desktop), Lenis smooth scroll on desktop.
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
        gsap.from("[data-hero-line]", { yPercent: 40, opacity: 0, duration: 0.6, ease: "power3.out", stagger: 0.09 });
        const mq = gsap.matchMedia();
        mq.add("(min-width: 1024px)", () => {
          const steps = gsap.utils.toArray<HTMLElement>("[data-step]");
          const tl = gsap.timeline({ scrollTrigger: { trigger: "[data-pin]", start: "top top+=72", end: "+=500", pin: true, scrub: 0.4 } });
          steps.forEach((s, i) => { if (i > 0) tl.from(s, { opacity: 0.4, y: 16, duration: 1 }); });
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
