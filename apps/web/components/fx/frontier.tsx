"use client";
import { useEffect, useState } from "react";
import { useMotionOK } from "./use-motion";

/**
 * The indexer's frontier rule, animated: 12 batches are fetched in parallel and finish in any order (grey → ink);
 * the checkpoint (red) only advances over a contiguous run of finished batches, so a gap never gets skipped.
 */
export function Frontier() {
  const ok = useMotionOK();
  const N = 12;
  const [done, setDone] = useState<boolean[]>(() => Array(N).fill(true));
  useEffect(() => {
    if (!ok) return;
    let state: boolean[] = Array(N).fill(false); setDone(state);
    const id = setInterval(() => {
      const open = state.map((d, i) => (d ? -1 : i)).filter((i) => i >= 0);
      if (!open.length) { state = Array(N).fill(false); setDone(state); return; }
      const pick = open[(Math.random() * Math.min(open.length, 5)) | 0]!;   // parallel window of ~5
      state = state.map((d, i) => d || i === pick); setDone(state);
    }, 420);
    return () => clearInterval(id);
  }, [ok]);
  const checkpoint = done.findIndex((d) => !d) === -1 ? N : done.findIndex((d) => !d);
  return (
    <div>
      <div className="grid grid-cols-12 gap-1.5" aria-hidden="true">
        {done.map((d, i) => (
          <div key={i} className={`h-11 rounded-md border transition-colors duration-300 ${i < checkpoint ? "border-accent bg-accent/15" : d ? "border-text/40 bg-text/10" : "border-line bg-surface-2"}`} />
        ))}
      </div>
      <div className="relative mt-2 h-5" aria-hidden="true">
        <div className="absolute top-0 h-5 border-l-2 border-accent transition-all duration-300" style={{ left: `${(checkpoint / N) * 100}%` }}>
          <span className="ml-1.5 whitespace-nowrap font-mono text-[11px] text-accent">checkpoint</span>
        </div>
      </div>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-muted">
        <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-line bg-surface-2 align-middle" />fetching</span>
        <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-text/40 bg-text/10 align-middle" />fetched, waiting for the gap before it</span>
        <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-accent bg-accent/15 align-middle" />committed in order</span>
      </p>
    </div>
  );
}
