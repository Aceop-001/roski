"use client";
import { useEffect, useRef, useState } from "react";
import { useMotionOK } from "./use-motion";

/**
 * The indexer's frontier rule, to play with: 12 batches are fetched in parallel and finish in any order (grey → ink);
 * the checkpoint (red) only advances over a contiguous run of finished batches. "Hold batch 4" keeps one batch slow,
 * so you can watch the checkpoint wait for it while later batches finish.
 */
const N = 12, HELD = 3;

export function Frontier() {
  const ok = useMotionOK();
  const [done, setDone] = useState<boolean[]>(() => Array(N).fill(true));
  const [playing, setPlaying] = useState(true);
  const [hold, setHold] = useState(false);
  const seed = useRef(7);
  const holdRef = useRef(hold); holdRef.current = hold;
  useEffect(() => {
    if (!ok || !playing) return;
    const next = () => { seed.current = (seed.current * 1103515245 + 12345) % 2147483648; return seed.current / 2147483648; };   // repeatable order
    setDone((d) => (d.every(Boolean) ? Array(N).fill(false) : d));
    const id = setInterval(() => setDone((state) => {
      const open = state.map((d, i) => (d || (holdRef.current && i === HELD) ? -1 : i)).filter((i) => i >= 0);
      if (!open.length) return state.every(Boolean) ? Array(N).fill(false) : state;   // all done → restart; held → wait
      const pick = open[(next() * Math.min(open.length, 5)) | 0]!;                    // a parallel window of about five
      return state.map((d, i) => d || i === pick);
    }), 420);
    return () => clearInterval(id);
  }, [ok, playing]);
  const checkpoint = done.findIndex((d) => !d) === -1 ? N : done.findIndex((d) => !d);
  const waiting = done.filter((d, i) => d && i >= checkpoint).length;
  const Btn = ({ on, onClick, children }: { on?: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button type="button" aria-pressed={on} onClick={onClick}
            className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.96] ${on ? "border-text bg-text text-bg" : "border-line bg-surface text-text hover:border-text"}`}>{children}</button>
  );
  return (
    <div>
      <div className="grid grid-cols-12 gap-1.5" aria-hidden="true">
        {done.map((d, i) => (
          <div key={i} className={`relative h-11 rounded-md border transition-colors duration-300 ${i < checkpoint ? "border-accent bg-accent/15" : d ? "border-text/40 bg-text/10" : "border-line bg-surface-2"}`}>
            {hold && i === HELD && !d && <span className="absolute inset-0 grid place-items-center font-mono text-[10px] text-warn">slow</span>}
          </div>
        ))}
      </div>
      <div className="relative mt-2 h-5" aria-hidden="true">
        <div className="absolute top-0 h-5 border-l-2 border-accent transition-all duration-300" style={{ left: `${(checkpoint / N) * 100}%` }}>
          <span className="ml-1.5 whitespace-nowrap font-mono text-[11px] text-accent">checkpoint</span>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {ok && <Btn onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Play"}</Btn>}
        {ok && <Btn on={hold} onClick={() => setHold((h) => !h)}>{hold ? "Release batch 4" : "Hold batch 4"}</Btn>}
        <p aria-live="polite" className="text-[12.5px] text-muted">
          Checkpoint after batch {checkpoint}{waiting > 0 ? ` · ${waiting} finished batch${waiting === 1 ? "" : "es"} waiting behind the gap` : ""}.
        </p>
      </div>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-muted">
        <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-line bg-surface-2 align-middle" />fetching</span>
        <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-text/40 bg-text/10 align-middle" />fetched, waiting for the gap before it</span>
        <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-accent bg-accent/15 align-middle" />committed in order</span>
      </p>
    </div>
  );
}
