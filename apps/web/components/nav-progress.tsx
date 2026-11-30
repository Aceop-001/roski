"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * A thin accent bar at the top of the page that starts the moment an internal link is clicked and completes when the
 * new page has arrived. Immediate feedback for navigation without a loading boundary, so every page still renders in
 * full on the server (and without JavaScript). Decorative: aria-hidden; under reduced motion it simply appears.
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const timer = useRef(0);

  // a navigation finished: the URL changed
  useEffect(() => {
    setState((s) => (s === "loading" ? "done" : s));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 350);
  }, [pathname, search]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;   // same page or a #hash jump
      window.clearTimeout(timer.current);
      setState("loading");
    };
    const onSubmit = () => setState("loading");   // search forms navigate too
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => { document.removeEventListener("click", onClick, true); document.removeEventListener("submit", onSubmit, true); };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px]">
      <div className={`h-full origin-left bg-accent shadow-[0_0_8px_rgb(var(--stamp-rgb)/0.6)] ${
        state === "loading" ? "scale-x-[0.8] opacity-100 transition-transform duration-[2500ms] ease-out motion-reduce:duration-0"
        : state === "done" ? "scale-x-100 opacity-0 transition-[transform,opacity] duration-300 ease-out"
        : "scale-x-0 opacity-0 transition-none"}`} />
    </div>
  );
}
