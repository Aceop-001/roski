"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BlockGrid } from "./block-grid";
import { Magnify } from "./magnify";

const SCRAMBLE = "abcdef0123456789";

/**
 * Hero scanner: paste an address, go to its verdict. The placeholder decodes through real claimed names (16),
 * the field sits on a rippling block grid (5) under the HUD lens (2).
 */
export function ScanBox({ names }: { names: string[] }) {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);   // inline confirmation while the check page loads
  const [ph, setPh] = useState("Paste a contract address, 0x…");
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !names.length) return;
    const pool = ["Paste a contract address, 0x…", ...names.map((n) => `Try ${n}, or paste an address`)];
    let i = 0, raf = 0;
    const id = setInterval(() => {
      i = (i + 1) % pool.length; const target = pool[i]!; const t0 = performance.now();
      const step = (t: number) => { const p = Math.min(1, (t - t0) / 700); const k = Math.floor(p * target.length);
        setPh(target.slice(0, k) + target.slice(k).replace(/[^ ]/g, () => SCRAMBLE[(Math.random() * 16) | 0]!)); if (p < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }, 3200);
    return () => { clearInterval(id); cancelAnimationFrame(raf); };
  }, [names]);
  // reads the box itself (uncontrolled), so text typed before the page hydrated is kept
  const go = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const a = String(new FormData(e.currentTarget).get("address") ?? "").trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(a)) { setErr("Enter a full contract address: 0x followed by 40 hex characters."); return; }
    setSent(`${a.slice(0, 6)}…${a.slice(-4)}`);
    router.push(`/check/${a.toLowerCase()}`);
  };
  return (
    <Magnify className="overflow-hidden rounded-card border border-line bg-surface-a" label="scan">
      <BlockGrid className="absolute inset-0 h-full w-full" />
      {/* before hydration this is a plain GET to /check?address=…, which redirects a valid address to its verdict */}
      <form action="/check" method="get" onSubmit={go} className="relative p-5 sm:p-7">
        <label htmlFor="scan" className="text-sm font-medium text-text">Check any QIE contract</label>
        <p className="mt-1 text-[13px] text-muted">One verdict from chain: passport found, revoked, or none.</p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input id="scan" name="address" onChange={() => setErr(null)} placeholder={ph} autoComplete="off" spellCheck={false}
                 aria-invalid={!!err} aria-describedby={err ? "scan-err" : undefined}
                 className="h-12 w-full min-w-0 rounded-full sm:flex-1 border border-line bg-bg/90 px-5 font-mono text-[13px] text-text placeholder:text-muted/80 focus:border-text focus:outline-none" />
          <button type="submit" className="btn-ink h-12 justify-center"><span className="roll" data-label="Scan"><span>Scan</span></span></button>
        </div>
        {err && <p id="scan-err" role="alert" className="mt-2 text-[13px] text-danger">{err}</p>}
        <p role="status" className="mt-2 min-h-[1.25rem] font-mono text-[12.5px] text-accent">
          {sent && <span className="confirm-in inline-flex items-center gap-2"><span aria-hidden="true" className="live-dot" />Opening the check for {sent}</span>}
        </p>
      </form>
    </Magnify>
  );
}
