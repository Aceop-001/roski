"use client";
import { useEffect, useRef, useState } from "react";

/**
 * "Weigh a wallet": the four endorsers from services/core/test/endorse.test.ts run through the same check the indexer
 * applies (v_endorsement_weighted). Pick one and watch each question resolve; the tally underneath is the test's own
 * expected result for that contract (4 endorsements, 2 weighted). Walks through all four once when scrolled into view;
 * any click hands control to the reader. Reduced motion shows the final state.
 */
type W = { id: string; label: string; history: string; calls: boolean; creates: boolean; onlyEndorse: boolean };
const WALLETS: W[] = [
  { id: "active", label: "Active wallet", history: "has called a registry contract", calls: true, creates: false, onlyEndorse: false },
  { id: "deployer", label: "Deployer", history: "has deployed a registry contract", calls: false, creates: true, onlyEndorse: false },
  { id: "fresh", label: "Fresh wallet", history: "no transactions before endorsing", calls: false, creates: false, onlyEndorse: false },
  { id: "endorser", label: "Endorse-only", history: "its only transaction is to RoskiEndorse", calls: false, creates: false, onlyEndorse: true },
];
const STEP_MS = 520, CYCLE_MS = 3200;

export function Weigh() {
  const root = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState(0);
  const [step, setStep] = useState(3);           // 0..3: how many answers are revealed for the selected wallet
  const touched = useRef(false);
  const reduced = useRef(false);

  const reveal = () => {
    if (reduced.current) { setStep(3); return; }
    setStep(0);
    [1, 2, 3].forEach((n) => window.setTimeout(() => setStep(n), n * STEP_MS));
  };

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = root.current;
    if (!el || reduced.current) return;
    let timer = 0, i = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting || timer || touched.current) return;
      setSel(0); reveal();
      timer = window.setInterval(() => {
        if (touched.current || ++i >= WALLETS.length) { window.clearInterval(timer); return; }
        setSel(i); reveal();
      }, CYCLE_MS);
    }, { threshold: 0.35 });
    io.observe(el);
    return () => { io.disconnect(); window.clearInterval(timer); };
  }, []);

  const w = WALLETS[sel]!;
  const weighted = w.calls || w.creates;
  const answers: [string, boolean | null][] = [
    ["Has it called a contract in the registry?", w.calls],
    ["Has it deployed a contract in the registry?", w.creates],
  ];

  return (
    <div ref={root} className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div>
        <p className="text-[12px] font-medium text-muted">Four wallets endorse the same contract</p>
        <ul className="mt-3 space-y-2" aria-label="Endorsing wallets">
          {WALLETS.map((x, i) => {
            const on = i === sel, xw = x.calls || x.creates;
            return (
              <li key={x.id}>
                <button type="button" aria-pressed={on} onClick={() => { touched.current = true; setSel(i); reveal(); }}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-[border-color,background-color] duration-200 ${on ? "border-text bg-surface" : "border-line hover:border-line-strong"}`}>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-medium text-text">{x.label}</span>
                    <span className="block text-[12.5px] text-muted">{x.history}</span>
                  </span>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px] ${xw ? "border-good text-good" : "border-line text-muted"}`}>{xw ? "weighted" : "total only"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="rounded-xl border border-line bg-bg p-4 sm:p-5" aria-live="polite">
        <p className="text-[12px] font-medium text-muted">The indexer&apos;s check, for <span className="text-text">{w.label.toLowerCase()}</span></p>
        <ol className="mt-3 space-y-2.5">
          <li className="flex items-start gap-3 text-[13.5px]">
            <Dot state={step >= 1 ? true : null} />
            <span className="text-text">Endorsed on RoskiEndorse <span className="text-muted">→ counted in the total</span></span>
          </li>
          {answers.map(([q, a], k) => (
            <li key={q} className="flex items-start gap-3 text-[13.5px]">
              <Dot state={step >= 2 + k ? a : null} />
              <span className={step >= 2 + k ? "text-text" : "text-muted"}>{q}
                {k === 0 && <span className="block text-[12px] text-muted">Calls to RoskiEndorse itself don&apos;t count{w.onlyEndorse ? " — and that is all this wallet has done" : ""}.</span>}
              </span>
            </li>
          ))}
        </ol>
        <div className={`mt-4 rounded-lg border px-4 py-3 text-[14px] transition-[opacity,border-color] duration-300 ${step >= 3 ? "opacity-100" : "opacity-0"} ${weighted ? "border-good" : "border-line"}`}>
          {weighted
            ? <><span className="font-medium text-good">Weighted.</span> <span className="text-muted">It has its own history on QIE, so it moves the ranking.</span></>
            : <><span className="font-medium text-text">Total only.</span> <span className="text-muted">It still shows in the count, but doesn&apos;t move the ranking.</span></>}
        </div>
        <p className="mt-4 font-mono text-[12px] text-muted">
          result for the contract: <span className="text-text">4 endorsements · 2 weighted</span> <span className="block sm:inline">(services/core/test/endorse.test.ts)</span>
        </p>
      </div>
    </div>
  );
}

function Dot({ state }: { state: boolean | null }) {
  return (
    <span aria-hidden="true" className={`mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border transition-[background-color,border-color] duration-300 ${
      state === null ? "border-line bg-bg text-transparent" : state ? "border-good bg-good text-bg" : "border-line-strong bg-surface text-muted"}`}>
      <svg viewBox="0 0 12 12" className="h-2.5 w-2.5"><path d={state === false ? "M3 6h6" : "M2.5 6.2 5 8.5 9.5 3.5"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  );
}
