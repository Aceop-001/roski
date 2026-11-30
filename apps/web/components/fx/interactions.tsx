"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Site-wide micro-interactions, one delegated listener each, nothing per element:
 * - Entrances: `.reveal` elements fade and rise 16px when 12 % visible (once), siblings 60 ms apart.
 *   <html data-io> is only set here, so without JS nothing is ever hidden.
 * - Spotlight: on `.card`, `.glass` and `[data-spot]`, a red glow follows the pointer (--mx/--my) and the border warms.
 * - Magnet: primary buttons (`.btn-ink`) lean up to 4px toward the pointer; `scale(.97)` on press is CSS.
 * Fine pointers only for spotlight and magnet; reduced motion turns entrances and magnet off.
 */
export function Interactions() {
  const path = usePathname();

  // entrances: re-scan on every route change
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    const els = [...document.querySelectorAll<HTMLElement>(".reveal:not([data-in])")];
    // stagger siblings that share a parent: 60 ms apart, capped so long lists never wait
    const seen = new Map<Element, number>();
    for (const el of els) {
      const p = el.parentElement!; const n = seen.get(p) ?? 0; seen.set(p, n + 1);
      el.style.setProperty("--d", `${Math.min(n, 6) * 60}ms`);
    }
    // anything already on screen at load shows at once (no flash of hidden content above the fold)
    const vh = innerHeight;
    for (const el of els) if (el.getBoundingClientRect().top < vh * 0.9) el.dataset.in = "";
    root.dataset.io = "";
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { (e.target as HTMLElement).dataset.in = ""; io.unobserve(e.target); }
    }, { threshold: 0.12 });
    els.forEach((el) => { if (!("in" in el.dataset)) io.observe(el); });
    return () => io.disconnect();
  }, [path]);

  // spotlight + magnet
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, ev: PointerEvent | null = null, magnet: HTMLElement | null = null;
    const frame = () => {
      raf = 0; if (!ev) return;
      const t = ev.target as Element | null;
      const spot = t?.closest<HTMLElement>(".card, .glass, [data-spot]");
      if (spot) {
        const r = spot.getBoundingClientRect();
        spot.style.setProperty("--mx", `${ev.clientX - r.left}px`); spot.style.setProperty("--my", `${ev.clientY - r.top}px`);
      }
      const btn = still ? null : t?.closest<HTMLElement>(".btn-ink");
      if (magnet && magnet !== btn) { magnet.style.translate = ""; magnet = null; }
      if (btn) {
        const r = btn.getBoundingClientRect();
        const dx = (ev.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (ev.clientY - (r.top + r.height / 2)) / (r.height / 2);
        btn.style.translate = `${(dx * 4).toFixed(2)}px ${(dy * 3).toFixed(2)}px`; magnet = btn;
      }
    };
    const move = (e: PointerEvent) => { ev = e; if (!raf) raf = requestAnimationFrame(frame); };
    addEventListener("pointermove", move, { passive: true });
    return () => { removeEventListener("pointermove", move); cancelAnimationFrame(raf); if (magnet) magnet.style.translate = ""; };
  }, []);

  return null;
}
