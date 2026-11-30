"use client";
import { useEffect, useRef, useState } from "react";

/**
 * The signing desk: the exact EIP-712 message a wallet shows, beside the eight protections that make it safe to sign.
 * Selecting a protection lights the fields it guards. When the desk first scrolls into view it walks through the
 * protections once; any click hands control to the reader.
 */
export type DeskField = { key: string; label: string; value: string; note?: string };
export type DeskGuard = { title: string; how: string; result: string; ok: boolean | null; fields: string[] };

const STEP_MS = 1900;

export function SigningDesk({ domain, message, separator, guards, block }: {
  domain: DeskField[]; message: DeskField[]; separator: string; guards: DeskGuard[]; block: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState(0);
  const [revealed, setRevealed] = useState(0);        // how many protections the tour has reached
  const [touring, setTouring] = useState(false);
  const timer = useRef(0);
  const touched = useRef(false);   // once the reader acts, the tour never starts on its own again

  const stop = () => { touched.current = true; window.clearInterval(timer.current); setTouring(false); setRevealed(guards.length); };
  const start = () => {
    window.clearInterval(timer.current);
    setTouring(true); setSel(0); setRevealed(1);
    let i = 0;
    timer.current = window.setInterval(() => {
      i++;
      if (i >= guards.length) { window.clearInterval(timer.current); setTouring(false); setRevealed(guards.length); return; }
      setSel(i); setRevealed(i + 1);
    }, STEP_MS);
  };

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setRevealed(guards.length); return; }
    let started = false;
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting && !started && !touched.current) { started = true; start(); } }, { threshold: 0.25 });
    io.observe(el);
    return () => { io.disconnect(); window.clearInterval(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lit = new Set(guards[sel]?.fields ?? []);
  const passed = guards.filter((g) => g.ok === true).length;

  const Row = ({ f }: { f: DeskField }) => {
    const on = lit.has(f.key);
    return (
      <div data-on={on || undefined}
           className={`relative grid grid-cols-[8.5rem_minmax(0,1fr)] gap-3 rounded-lg px-3 py-1.5 transition-[background-color,opacity] duration-300 ${on ? "bg-accent/[0.09]" : ""}`}>
        <span aria-hidden className={`absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-accent transition-transform duration-300 ${on ? "scale-y-100" : "scale-y-0"}`} />
        <span className="text-muted">{f.label}</span>
        <span className={`min-w-0 break-words transition-colors duration-300 ${on || !lit.size ? "text-text" : "text-muted"}`}>{f.value}{f.note && <span className="text-muted"> {f.note}</span>}</span>
      </div>
    );
  };

  return (
    <div ref={root} className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-8">
      {/* the message, as the wallet shows it */}
      <div className="overflow-hidden rounded-card border border-line bg-surface-a">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <span className="flex items-center gap-2.5 text-[14px] font-semibold text-text">
            <svg aria-hidden viewBox="0 0 22 22" className="h-5 w-5"><rect x="1.5" y="1.5" width="19" height="19" rx="6" fill="none" className="stroke-accent" strokeWidth="1.6" /><rect x="6" y="6" width="10" height="10" rx="3" className="fill-accent" /></svg>
            Signature request
          </span>
          <span className="rounded-full border border-line px-2.5 py-0.5 text-[11.5px] text-muted">EIP-712 typed data</span>
        </div>
        <div className="space-y-4 px-2 py-4 font-mono text-[12.5px] leading-6" aria-label="The message your wallet asks you to sign">
          <div>
            <p className="px-3 pb-1 font-sans text-[12px] font-medium text-muted">Domain</p>
            {domain.map((f) => <Row key={f.key} f={f} />)}
          </div>
          <div>
            <p className="px-3 pb-1 font-sans text-[12px] font-medium text-muted">Message</p>
            {message.map((f) => <Row key={f.key} f={f} />)}
          </div>
        </div>
        <div className="border-t border-line px-5 py-3 text-[12px]">
          <span className="text-muted">Domain separator, recomputed here and matched against the contract</span>
          <span className="mt-0.5 block break-all font-mono text-text">{separator}</span>
        </div>
      </div>

      {/* the protections */}
      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <span className="text-muted">Read from QIE mainnet at block <span className="font-mono text-text">{block}</span> · {passed} of {guards.length} hold</span>
          <button type="button" onClick={touring ? stop : () => { touched.current = true; start(); }}
                  className="rounded-full border border-line bg-surface px-3 py-1 text-[12px] font-medium text-text transition-[border-color,transform] duration-200 hover:border-text active:scale-[0.96]">
            {touring ? "Stop the tour" : "Replay the tour"}
          </button>
        </div>
        <ol className="relative" aria-label="Protections on every claim">
          <span aria-hidden className="absolute bottom-4 left-[15px] top-4 w-px bg-line" />
          <span aria-hidden className="absolute left-[15px] top-4 w-px origin-top bg-accent transition-[height] duration-500 ease-out"
                style={{ height: `calc((100% - 2rem) * ${Math.max(0, revealed - 1) / Math.max(1, guards.length - 1)})` }} />
          {guards.map((g, i) => {
            const on = i === sel, seen = i < revealed;
            return (
              <li key={g.title} className="relative">
                <button type="button" aria-pressed={on} onClick={() => { stop(); setSel(i); }}
                        className={`group grid w-full grid-cols-[32px_minmax(0,1fr)] items-start gap-2 rounded-xl py-2 pr-2 text-left transition-colors duration-200 ${on ? "bg-surface" : "hover:bg-surface/60"}`}>
                  <span className="relative mt-[3px] grid h-[30px] place-items-center">
                    <span className={`grid h-[18px] w-[18px] place-items-center rounded-full border transition-[background-color,border-color,transform] duration-300 ${seen
                      ? g.ok === false ? "border-danger bg-danger text-bg" : "border-good bg-good text-bg" : "border-line bg-bg text-transparent"} ${on ? "scale-110" : ""}`}>
                      <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" aria-hidden><path d={g.ok === false ? "M3 3l6 6M9 3l-6 6" : "M2.5 6.2 5 8.5 9.5 3.5"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </span>
                    {on && touring && <span aria-hidden className="absolute h-[26px] w-[26px] animate-ping rounded-full border border-accent/50" />}
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className={`text-[14.5px] font-medium ${on ? "text-text" : "text-text/80"}`}>{g.title}</span>
                      <span className={`font-mono text-[11.5px] transition-opacity duration-300 ${seen ? "opacity-100" : "opacity-0"} ${g.ok === false ? "text-danger" : "text-muted"}`}>{g.result}</span>
                    </span>
                    <span className={`grid transition-[grid-template-rows] duration-300 ease-out ${on ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                      <span className="overflow-hidden">
                        <span className="block pt-1.5 text-[13px] leading-6 text-muted">{g.how}</span>
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
