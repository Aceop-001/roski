"use client";
import { useEffect, useRef, useState } from "react";

/** (15) Animated tabs: an ink pill slides to the selected tab; panels swap without layout jump. Keyboard: ←/→. */
export function Tabs({ tabs, label }: { tabs: { id: string; title: string; body: React.ReactNode }[]; label: string }) {
  const [i, setI] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [pill, setPill] = useState({ left: 0, width: 0 });
  useEffect(() => { const b = refs.current[i]; if (b) setPill({ left: b.offsetLeft, width: b.offsetWidth }); }, [i]);
  return (
    <div>
      <div role="tablist" aria-label={label} className="relative inline-flex rounded-full border border-line bg-surface-a p-1"
           onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const n = (i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length; setI(n); refs.current[n]?.focus(); } }}>
        <span aria-hidden="true" className="absolute top-1 bottom-1 rounded-full bg-text transition-all duration-300 ease-[cubic-bezier(.22,1,.36,1)]" style={pill} />
        {tabs.map((t, k) => (
          <button key={t.id} ref={(el) => { refs.current[k] = el; }} role="tab" id={`tab-${t.id}`} aria-selected={k === i} aria-controls={`panel-${t.id}`}
                  tabIndex={k === i ? 0 : -1} onClick={() => setI(k)}
                  className={`relative z-10 rounded-full px-4 py-1.5 text-sm font-medium ${k === i ? "text-bg" : "text-muted hover:text-text"}`}>{t.title}</button>
        ))}
      </div>
      {tabs.map((t, k) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={k !== i} className={`mt-4 ${k === i ? "swap-in" : ""}`}>{t.body}</div>
      ))}
    </div>
  );
}
