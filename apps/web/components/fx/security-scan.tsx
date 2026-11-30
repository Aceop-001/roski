"use client";
import { useEffect, useRef, useState } from "react";
import { useMotionOK } from "./use-motion";

export type Guard = { title: string; how: string; result: string; ok: boolean | null };

/**
 * Live security scan: a scan line travels down the guards and flips each from "checking" to its real result.
 * The results were read from chain on the server for this render; the animation only reveals them.
 */
export function SecurityScan({ guards, block }: { guards: Guard[]; block: string }) {
  const ok = useMotionOK();
  const ref = useRef<HTMLOListElement>(null);
  const [shown, setShown] = useState(guards.length);
  useEffect(() => {
    if (!ok || !ref.current) return;
    let timers: ReturnType<typeof setTimeout>[] = [], started = false;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting || started) return; started = true; setShown(0);
      guards.forEach((_, i) => timers.push(setTimeout(() => setShown(i + 1), 450 + i * 380)));
    }, { threshold: 0.35 });
    io.observe(ref.current);
    return () => { io.disconnect(); timers.forEach(clearTimeout); timers = []; };
  }, [ok, guards]);
  const scanning = shown < guards.length;
  const [lineTop, setLineTop] = useState(0);
  useEffect(() => {   // sit the scan line exactly on the row being checked
    const li = ref.current?.children[Math.min(shown, guards.length - 1)] as HTMLElement | undefined;
    if (li) setLineTop(li.offsetTop + li.offsetHeight - 40);
  }, [shown, guards.length]);
  return (
    <div className="relative overflow-hidden rounded-card border border-line bg-surface-a">
      <div className="flex items-center justify-between border-b border-line px-5 py-3 text-[13px]">
        <span className="font-medium text-text">{scanning ? "Checking the passport contract…" : "Checked on QIE mainnet"}</span>
        <span className="font-mono text-xs text-muted">block {block}</span>
      </div>
      {scanning && <div aria-hidden="true" className="pointer-events-none absolute left-0 right-0 z-10 h-10 transition-[top] duration-300 ease-out"
        style={{ top: lineTop, background: "linear-gradient(180deg, transparent, rgb(var(--stamp-rgb) / .14) 70%, rgb(var(--stamp-rgb) / .7) 98%, transparent)" }} />}
      <ol ref={ref} className="divide-y divide-line">
        {guards.map((g, i) => {
          const done = i < shown;
          return (
            <li key={g.title} className="grid grid-cols-[22px_1fr] gap-3 px-5 py-3.5 sm:grid-cols-[22px_1fr_auto] sm:items-center">
              <span aria-hidden="true" className={`grid h-[22px] w-[22px] place-items-center rounded-full border text-[11px] transition-colors duration-300 ${!done ? "border-line text-muted" : g.ok === false ? "border-danger text-danger" : g.ok === null ? "border-line text-muted" : "border-ok bg-ok text-bg"}`}>
                {!done ? "·" : g.ok === false ? "!" : g.ok === null ? "–" : "✓"}
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-text">{g.title}</p>
                <p className="mt-0.5 text-[12.5px] leading-5 text-muted">{g.how}</p>
              </div>
              <p className={`col-start-2 font-mono text-[12px] sm:col-start-3 sm:text-right ${done ? (g.ok === false ? "text-danger" : "text-text") : "text-muted"}`}>
                {done ? g.result : "checking…"}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
