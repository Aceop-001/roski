"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Claim sequence you can step through. Lifelines for the four actors; the current message is drawn in the accent,
 * those before it stay inked, those after it wait faintly. Plays when it scrolls into view; any control takes over.
 */
const ACTORS = ["Your wallet", "roski.vercel.app", "BuildPassport", "Your contract"] as const;
const STEPS: [number, number, string, string][] = [
  [1, 0, "typed message: contract, you, name, nonce, deadline", "The claim page builds the message and hands it to your wallet. Nothing is signed yet."],
  [0, 0, "you read every field and sign (EIP-712)", "Your wallet shows each field in plain text. Signing happens on your device; Roski never sees a key."],
  [0, 2, "claim(contract, name, commit, deadline, signature)", "Your wallet sends one transaction straight to the passport contract. No relayer sits in between."],
  [2, 2, "deadline · name free · signer == you", "The contract checks the deadline, that the name is free, and that the signature recovers to the sender."],
  [2, 3, "owner()  — staticcall, 30k gas cap", "It asks your contract who owns it, with a gas cap so a hostile contract can't stall the claim."],
  [3, 2, "owner == you → owner-verified, else self-declared", "A match records owner-verified; anything else is recorded honestly as self-declared."],
  [2, 0, "soulbound passport minted, nonce consumed", "The passport is minted to you and can never be transferred. Your nonce moves on, so the signature can't be reused."],
  [1, 2, "/check reads it back: Passport found", "Anyone can now read the passport back on /check, from the API, the SDK or another contract."],
];
const STEP_MS = 1500;

export function Sequence() {
  const ref = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(STEPS.length - 1);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let seen = false;
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting && !seen) { seen = true; setCur(0); setPlaying(true); } }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setCur((c) => { if (c >= STEPS.length - 1) { setPlaying(false); return c; } return c + 1; }), STEP_MS);
    return () => window.clearInterval(id);
  }, [playing]);

  const go = (i: number) => { setPlaying(false); setCur(Math.max(0, Math.min(STEPS.length - 1, i))); };
  const x = (i: number) => 90 + i * 193, top = 40, row = 34;
  const Ctl = ({ onClick, label, children }: { onClick: () => void; label: string; children: React.ReactNode }) => (
    <button type="button" onClick={onClick} aria-label={label} title={label}
            className="grid h-8 w-8 place-items-center rounded-full border border-line bg-surface text-text transition-[border-color,transform] duration-200 hover:border-text active:scale-[0.94]">{children}</button>
  );

  return (
    <div ref={ref}>
      <svg viewBox="0 0 760 340" role="group" aria-label="Claim sequence: select a step to read what happens" className="h-auto w-full">
        {ACTORS.map((a, i) => {
          const involved = STEPS[cur][0] === i || STEPS[cur][1] === i;
          return (
            <g key={a}>
              <rect x={x(i) - 70} y={6} width="140" height="28" rx="8" className={`transition-colors duration-300 ${involved ? "fill-accent/10 stroke-accent" : "fill-surface stroke-line"}`} />
              <text x={x(i)} y={24} textAnchor="middle" fontSize="11.5" fontWeight="650" fontFamily="Inter Tight Variable, sans-serif" className="fill-text">{a}</text>
              <line x1={x(i)} y1={34} x2={x(i)} y2={330} className="stroke-line" strokeDasharray="3 4" />
            </g>
          );
        })}
        {STEPS.map(([f, t, label], i) => {
          const y = top + 22 + i * row, self = f === t, state = i === cur ? "now" : i < cur ? "done" : "later";
          const stroke = state === "now" ? "stroke-accent" : "stroke-text/45";
          return (
            <g key={i} role="button" tabIndex={0} aria-pressed={state === "now"} onClick={() => go(i)}
               onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(i); } }}
               className="cursor-pointer outline-none transition-opacity duration-300 [&:focus-visible_text]:underline" opacity={state === "later" ? 0.22 : 1}>
              <rect x={20} y={y - 18} width={720} height={row - 2} rx="8" className={state === "now" ? "fill-accent/[0.06]" : "fill-transparent"} />
              {self
                ? <path d={`M${x(f)} ${y - 8} h 26 v 14 h -26`} fill="none" className={stroke} strokeWidth={state === "now" ? 2.2 : 1.6} />
                : <line x1={x(f)} y1={y} x2={x(t) + (t > f ? -6 : 6)} y2={y} className={stroke} strokeWidth={state === "now" ? 2.2 : 1.6} />}
              {!self && <path d={t > f ? `M${x(t) - 6} ${y - 4} l 6 4 l -6 4` : `M${x(t) + 6} ${y - 4} l -6 4 l 6 4`} fill="none" className={stroke} strokeWidth={state === "now" ? 2.2 : 1.6} />}
              <text x={self ? x(f) + 34 : (x(f) + x(t)) / 2} y={y - 6} textAnchor={self ? "start" : "middle"} fontSize="10" fontFamily="JetBrains Mono Variable, monospace"
                    className={state === "now" ? "fill-text font-semibold" : "fill-text"}>{`${i + 1}  ${label}`}</text>
            </g>
          );
        })}
      </svg>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <div className="flex gap-1.5">
          <Ctl onClick={() => go(cur - 1)} label="Previous step"><svg viewBox="0 0 12 12" className="h-3 w-3"><path d="M7.5 2.5 4 6l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></Ctl>
          <Ctl onClick={() => { if (cur >= STEPS.length - 1) setCur(0); setPlaying((p) => !p); }} label={playing ? "Pause" : "Play"}>
            {playing ? <svg viewBox="0 0 12 12" className="h-3 w-3"><path d="M4 2.5v7M8 2.5v7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                     : <svg viewBox="0 0 12 12" className="h-3 w-3"><path d="M3.5 2.2v7.6L9.8 6z" fill="currentColor" /></svg>}
          </Ctl>
          <Ctl onClick={() => go(cur + 1)} label="Next step"><svg viewBox="0 0 12 12" className="h-3 w-3"><path d="M4.5 2.5 8 6 4.5 9.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></Ctl>
        </div>
        <p aria-live="polite" className="min-w-0 flex-1 text-[13px] leading-6 text-muted"><span className="font-medium text-text">Step {cur + 1} of {STEPS.length}.</span> {STEPS[cur][3]}</p>
      </div>
    </div>
  );
}
