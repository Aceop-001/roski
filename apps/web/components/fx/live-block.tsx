"use client";
import { useEffect, useState } from "react";

/** (11) Live "indexed through #N" ticker: polls this site's /api/ticker (server-side read of /stats) every 4 s. */
export function LiveBlock({ initial, className }: { initial: number | null; className?: string }) {
  const [n, setN] = useState(initial);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const r = await fetch("/api/ticker", { cache: "no-store" });
        const j = (await r.json()) as { indexed_block: number | null };
        if (alive && j.indexed_block !== null) setN((prev) => { if (prev !== j.indexed_block) setBump((b) => b + 1); return j.indexed_block; });
      } catch { /* keep the last real value */ }
    };
    const id = setInterval(poll, 4000);
    return () => { alive = false; clearInterval(id); };
  }, []);
  if (n === null) return <span className={className}>—</span>;
  return (
    <span className={`tabular inline-flex overflow-hidden ${className ?? ""}`} aria-live="off">
      #<span key={bump} className="inline-block motion-safe:animate-[tick_420ms_cubic-bezier(.2,.9,.3,1)]">{n.toLocaleString("en-US")}</span>
    </span>
  );
}
