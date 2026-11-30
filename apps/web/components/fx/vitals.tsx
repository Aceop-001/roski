"use client";
import { useEffect, useRef, useState } from "react";

type Tick = { indexed_block: number | null; head_block: number | null; lag_blocks: number | null; rpc_p95_ms: number | null; last_sync: string | null };
type Beat = { at: number; block: number };

/**
 * Live vital signs for /status: a heartbeat that beats each time the indexer commits a block, plus lag and RPC latency
 * samples collected while the page is open (polled from this site's /api/ticker every 4 s). Nothing is invented: before
 * the first poll the trace is flat and the samples are empty.
 */
export function Vitals({ initial }: { initial: Tick }) {
  const [tick, setTick] = useState(initial);
  const [beats, setBeats] = useState<Beat[]>([]);
  const [rpc, setRpc] = useState<number[]>(initial.rpc_p95_ms === null ? [] : [initial.rpc_p95_ms]);
  const [now, setNow] = useState(() => Date.now());
  const last = useRef(initial.indexed_block);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let alive = true;
    const poll = async () => {
      if (document.hidden) return;
      try {
        const j = (await (await fetch("/api/ticker", { cache: "no-store" })).json()) as Tick;
        if (!alive) return;
        setTick(j);
        if (j.rpc_p95_ms !== null) setRpc((r) => [...r.slice(-29), j.rpc_p95_ms!]);
        if (j.indexed_block !== null && j.indexed_block !== last.current) {
          const n = last.current === null ? 1 : Math.min(4, j.indexed_block - last.current);
          last.current = j.indexed_block;
          const t = Date.now();
          setBeats((b) => [...b.filter((x) => t - x.at < 62_000), ...Array.from({ length: n }, (_, i) => ({ at: t - (n - 1 - i) * 900, block: j.indexed_block! - (n - 1 - i) }))]);
        }
      } catch { /* keep the last real values */ }
    };
    const p = setInterval(poll, 4000);
    let raf = 0;
    const loop = () => { setNow(Date.now()); raf = requestAnimationFrame(loop); };
    if (!reduced.current) raf = requestAnimationFrame(loop); else { const id = setInterval(() => setNow(Date.now()), 1000); return () => { alive = false; clearInterval(p); clearInterval(id); }; }
    return () => { alive = false; clearInterval(p); cancelAnimationFrame(raf); };
  }, []);

  // heartbeat trace: 60 s across 1000 units; each beat is a short P-QRS-T blip
  const W = 1000, H = 120, mid = 74, span = 60_000;
  const xs = (at: number) => W - ((now - at) / span) * W;
  let d = `M0 ${mid}`;
  for (const b of beats.filter((b) => now - b.at < span).sort((a, c) => a.at - c.at)) {
    const x = xs(b.at);
    d += ` L${x - 18} ${mid} q4 -6 8 0 L${x - 4} ${mid} l3 8 l5 -62 l5 74 l4 -20 L${x + 22} ${mid} q6 -10 12 0`;
  }
  d += ` L${W} ${mid}`;
  const latest = beats.at(-1);
  const since = latest ? Math.max(0, Math.round((now - latest.at) / 1000)) : null;
  const lag = tick.lag_blocks, lagPct = lag === null ? 0 : Math.min(100, (lag / 500) * 100);
  const max = Math.max(1, ...rpc), spark = rpc.map((v, i) => `${(i / Math.max(1, rpc.length - 1)) * 200},${40 - (v / max) * 34}`).join(" ");

  return (
    <div>
      <div className="relative overflow-hidden rounded-card border border-line bg-surface-a">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-[120px] w-full" aria-hidden="true">
          {[24, 48, 72, 96].map((y) => <line key={y} x1="0" x2={W} y1={y} y2={y} className="stroke-line" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />)}
          <path d={d} fill="none" className="stroke-good" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span aria-hidden className="absolute right-3 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-good shadow-[0_0_0_4px_rgb(var(--good-rgb)/0.18)] motion-safe:animate-pulse" />
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-line px-5 py-3 text-[13px]" aria-live="polite">
          <span className="text-muted">Indexed through <span className="font-mono text-text tabular">#{tick.indexed_block?.toLocaleString("en-US") ?? "—"}</span></span>
          <span className="text-muted">{latest ? (since! < 2 ? "Block committed just now" : `Last block committed ${since} s ago`) : "Listening for the next block…"}</span>
          <span className="text-muted">{beats.filter((b) => now - b.at < span).length} blocks in the last minute, seen from this page</span>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div className="rounded-card border border-line bg-surface-a p-5">
          <p className="text-[13px] text-muted">Indexer lag</p>
          <p className="mt-2 font-mono text-[34px] leading-none text-text tabular">{lag ?? "—"}<span className="ml-1.5 font-sans text-[14px] text-muted">blocks</span></p>
          <div className="relative mt-5 h-2 rounded-full bg-surface-2" aria-hidden="true">
            <div className="absolute inset-y-0 left-0 rounded-full bg-good transition-[width] duration-700" style={{ width: `${Math.max(1.5, lagPct)}%` }} />
            <span className="absolute -top-1 h-4 w-px bg-text/50" style={{ left: `${(12 / 500) * 100}%` }} />
          </div>
          <p className="mt-2 flex justify-between text-[11.5px] text-muted"><span>0</span><span>healthy under 12</span><span>stale at 500</span></p>
        </div>
        <div className="rounded-card border border-line bg-surface-a p-5">
          <p className="text-[13px] text-muted">RPC latency, 95th percentile</p>
          <p className="mt-2 font-mono text-[34px] leading-none text-text tabular">{tick.rpc_p95_ms === null ? "—" : tick.rpc_p95_ms.toLocaleString("en-US")}<span className="ml-1.5 font-sans text-[14px] text-muted">ms</span></p>
          <svg viewBox="0 0 200 44" preserveAspectRatio="none" className="mt-3 block h-11 w-full" aria-hidden="true">
            {rpc.length > 1 && <polyline points={spark} fill="none" className="stroke-text" strokeOpacity="0.7" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
          </svg>
          <p className="text-[11.5px] text-muted">{rpc.length} sample{rpc.length === 1 ? "" : "s"} taken while this page has been open</p>
        </div>
        <div className="rounded-card border border-line bg-surface-a p-5">
          <p className="text-[13px] text-muted">Head of the chain</p>
          <p className="mt-2 font-mono text-[34px] leading-none text-text tabular">#{tick.head_block?.toLocaleString("en-US") ?? "—"}</p>
          <p className="mt-5 text-[12.5px] leading-5 text-muted">The newest block QIE&apos;s RPC reports. The indexer works a few confirmations behind it, so a lag of a few blocks is normal.</p>
        </div>
      </div>
    </div>
  );
}
