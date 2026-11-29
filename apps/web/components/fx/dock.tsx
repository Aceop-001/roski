"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Dock navigation: links swell smoothly as the cursor glides along the bar and settle back when it leaves,
 * like a desktop dock. Springs run on animation frames only while something is moving.
 */
export function DockLinks({ items }: { items: readonly { href: string; label: string; mobile: boolean }[] }) {
  const ul = useRef<HTMLUListElement>(null);
  const path = usePathname();
  useEffect(() => {
    const el = ul.current;
    if (!el || !window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const links = [...el.querySelectorAll<HTMLElement>("[data-dock]")];
    const cur = links.map(() => 1), target = links.map(() => 1);
    let raf = 0, mx: number | null = null;
    const tick = () => {
      raf = 0;
      let moving = false;
      links.forEach((l, i) => {
        if (mx !== null) {
          const r = l.getBoundingClientRect(), d = Math.abs(mx - (r.left + r.width / 2));
          target[i] = 1 + 0.16 * Math.max(0, 1 - d / 120) ** 2;   // swell up to 16% within 120 px
        } else target[i] = 1;
        cur[i] += (target[i] - cur[i]) * 0.22;
        if (Math.abs(target[i] - cur[i]) > 0.001) moving = true;
        l.style.transform = `translateY(${(1 - cur[i]) * 10}px) scale(${cur[i]})`;
      });
      if (moving) raf = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => { mx = e.clientX; if (!raf) raf = requestAnimationFrame(tick); };
    const leave = () => { mx = null; if (!raf) raf = requestAnimationFrame(tick); };
    el.addEventListener("pointermove", move); el.addEventListener("pointerleave", leave);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); cancelAnimationFrame(raf); };
  }, []);
  return (
    <ul ref={ul} className="flex items-center gap-0.5 text-sm text-muted sm:gap-1">
      {items.map(({ href, label, mobile }) => {
        const active = path === href || path.startsWith(href + "/");
        return (
          <li key={href} className={mobile ? undefined : "hidden sm:block"}>
            <Link href={href} data-dock aria-current={active ? "page" : undefined}
                  className={`relative block origin-bottom rounded-full px-2 py-1.5 transition-colors duration-200 will-change-transform hover:bg-surface-2 hover:text-text sm:px-3 ${active ? "text-text" : ""}`}>
              {label}
              {active && <span aria-hidden className="absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-accent" />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
