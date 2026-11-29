"use client";
import { useEffect, useRef, useState } from "react";
import { useMotionOK } from "./use-motion";

/**
 * (13) Terminal: types a real CLI command, then prints its real output (rendered on the server from the live API),
 * line by line. Without motion the finished session is shown.
 */
export function Terminal({ command, output }: { command: string; output: string[] }) {
  const ok = useMotionOK();
  const ref = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState(command.length);
  const [lines, setLines] = useState(output.length);
  useEffect(() => {
    if (!ok || !ref.current) return;
    let timers: ReturnType<typeof setTimeout>[] = [], started = false;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting || started) return; started = true;
      setTyped(0); setLines(0);
      for (let c = 1; c <= command.length; c++) timers.push(setTimeout(() => setTyped(c), 28 * c));
      output.forEach((_, l) => timers.push(setTimeout(() => setLines(l + 1), 28 * command.length + 380 + l * 130)));
    }, { threshold: 0.5 });
    io.observe(ref.current);
    return () => { io.disconnect(); timers.forEach(clearTimeout); timers = []; };
  }, [ok, command, output]);
  return (
    <div ref={ref} className="overflow-hidden rounded-[14px] border border-[#1d1d20] bg-[#0b0b0c] font-mono text-[13px] leading-6 text-[#e9e7e1] shadow-[0_20px_40px_-24px_rgba(11,11,12,.6)]">
      <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2.5" aria-hidden="true">
        {[0, 1, 2].map((d) => <span key={d} className="h-2.5 w-2.5 rounded-full bg-white/15" />)}
        <span className="ml-3 text-xs text-white/50">zsh — roski</span>
      </div>
      <pre tabIndex={0} aria-label={`Terminal: ${command}`} className="overflow-x-auto p-4 whitespace-pre-wrap break-words">
        <span className="text-[#f0b9b5]">$ </span>{command.slice(0, typed)}{typed < command.length && <span className="animate-pulse">▍</span>}
        {"\n"}{output.slice(0, lines).join("\n")}
      </pre>
    </div>
  );
}
