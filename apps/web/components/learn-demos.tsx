"use client";
import { useState } from "react";

/**
 * One small "Try it" scene per /learn page, for someone who has never used a crypto wallet. Plain words, one or two
 * buttons, a visible result. Nothing here touches a wallet or the chain; the fake-token scene shows two real QIE
 * contracts (read 2026-11-30) because that is the point it makes.
 */

const btn = "rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-[border-color,background-color,color,transform] duration-200 active:scale-[0.97]";
const choice = (on: boolean) => `${btn} ${on ? "border-text bg-text text-bg" : "border-line text-text hover:border-text"}`;
const action = `${btn} border-warn text-warn hover:bg-warn/10`;
const reset = "text-[12.5px] text-muted underline underline-offset-4 hover:text-text";

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby="try-it" className="mt-10 max-w-[68ch] rounded-panel border border-warn/50 bg-surface-a p-5 sm:p-6">
      <p className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.08em] text-warn">
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4"><path d="M8 1.8 15 14H1z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /><path d="M8 6v3.6M8 11.6v.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        Try it
      </p>
      <h2 id="try-it" className="mt-1 text-[18px] font-semibold text-text">{title}</h2>
      <div className="mt-4">{children}</div>
      <p className="mt-4 text-[11.5px] text-muted">A simulation. Nothing here connects to a wallet or sends anything.</p>
    </section>
  );
}

function Result({ tone, children }: { tone: "bad" | "ok" | "info"; children: React.ReactNode }) {
  const c = tone === "bad" ? "border-danger/50 text-text" : tone === "ok" ? "border-good/60 text-text" : "border-line text-text";
  return <p role="status" className={`mt-4 rounded-lg border px-4 py-3 text-[14px] leading-6 ${c}`}>{children}</p>;
}

/* 1 ─ Approval drainers ─────────────────────────────────────────────── */
function Approvals() {
  const [allow, setAllow] = useState<0 | 10 | 100>(0);
  const [taken, setTaken] = useState<number | null>(null);
  const left = 100 - (taken ?? 0);
  return (
    <Shell title="You give an app permission to use your tokens">
      <div className="flex items-center gap-4">
        <div className="grid h-20 w-28 shrink-0 place-items-center rounded-xl border border-line bg-bg">
          <span className="font-mono text-[22px] text-text tabular">{left}</span>
          <span className="-mt-3 text-[11px] text-muted">tokens in your wallet</span>
        </div>
        <div className="text-[13.5px] text-muted">Permission given: <span className="font-mono text-text">{allow === 100 ? "unlimited" : allow}</span></div>
      </div>
      <p className="mt-4 text-[13px] text-muted">1. Choose what to allow</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" aria-pressed={allow === 10} className={choice(allow === 10)} onClick={() => { setAllow(10); setTaken(null); }}>Allow 10</button>
        <button type="button" aria-pressed={allow === 100} className={choice(allow === 100)} onClick={() => { setAllow(100); setTaken(null); }}>Allow unlimited</button>
        <button type="button" className={choice(false)} onClick={() => { setAllow(0); setTaken(null); }}>Take permission back</button>
      </div>
      <p className="mt-4 text-[13px] text-muted">2. Days later, without asking you again</p>
      <button type="button" className={`${action} mt-2`} onClick={() => setTaken(allow)}>The app takes everything it is allowed</button>
      {taken !== null && (taken === 0
        ? <Result tone="ok">Nothing moved. With the permission taken back, the app can&apos;t touch your tokens.</Result>
        : taken === 100
          ? <Result tone="bad">All 100 tokens are gone. &quot;Unlimited&quot; meant every token you have, now or later.</Result>
          : <Result tone="info">10 tokens moved, and that&apos;s the most it could take. A small limit caps the damage.</Result>)}
    </Shell>
  );
}

/* 2 ─ Proxy upgrades ────────────────────────────────────────────────── */
function Proxy() {
  const [v, setV] = useState(1);
  return (
    <Shell title="Same address, different code inside">
      <div className="rounded-xl border border-line bg-bg p-4">
        <p className="text-[12px] text-muted">The address you trust</p>
        <p className="font-mono text-[14px] text-text">0x8777…5018 <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">never changes</span></p>
        <div className={`mt-3 rounded-lg border px-3 py-2.5 font-mono text-[13px] transition-colors duration-300 ${v === 1 ? "border-line text-text" : "border-warn text-text"}`}>
          <p className="text-[11px] text-muted">code inside · version {v}</p>
          <p>deposit()</p><p>withdraw(your own)</p>
          {v === 2 && <p className="text-warn">withdrawAll(to: owner)  ← new</p>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" className={action} onClick={() => setV(2)} disabled={v === 2}>The owner upgrades it</button>
        {v === 2 && <button type="button" className={reset} onClick={() => setV(1)}>Start again</button>}
      </div>
      {v === 2 && <Result tone="bad">The address is exactly the same, but the code behind it now has a new function. What you checked last week is not what runs today. Look up who can upgrade before you trust a proxy.</Result>}
    </Shell>
  );
}

/* 3 ─ Admin keys ────────────────────────────────────────────────────── */
const KEYS = {
  single: { label: "One person's key", outcome: "Done instantly. One key decided, and nobody could see it coming.", tone: "bad" as const },
  multisig: { label: "3 of 5 people must sign", outcome: "Waiting: 1 of 3 signatures. Two more people have to agree before anything changes.", tone: "info" as const },
  timelock: { label: "48-hour delay", outcome: "Scheduled for 48 hours from now. Everyone can see the change coming and leave first if they disagree.", tone: "ok" as const },
};
function AdminKeys() {
  const [k, setK] = useState<keyof typeof KEYS>("single");
  const [done, setDone] = useState(false);
  return (
    <Shell title="Who can change the rules?">
      <p className="text-[13px] text-muted">The contract has an admin. Pick who holds that power:</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {(Object.keys(KEYS) as (keyof typeof KEYS)[]).map((id) => (
          <button key={id} type="button" aria-pressed={k === id} className={choice(k === id)} onClick={() => { setK(id); setDone(false); }}>{KEYS[id].label}</button>
        ))}
      </div>
      <button type="button" className={`${action} mt-4`} onClick={() => setDone(true)}>Admin raises the fee from 1% to 50%</button>
      {done && <Result tone={KEYS[k].tone}>{KEYS[k].outcome}</Result>}
    </Shell>
  );
}

/* 4 ─ Fake tokens ───────────────────────────────────────────────────── */
const TOKENS = [
  { addr: "0x0087904d95bee9e5f24dc8852804b547981a9139", note: "source code not published" },
  { addr: "0x883e3098ef144f91818037936a722b8bd448074b", note: "source code published" },
];
function FakeTokens() {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <Shell title="Which one is the real Wrapped QIE?">
      <div className="grid gap-3 sm:grid-cols-2">
        {TOKENS.map((t, i) => (
          <button key={t.addr} type="button" aria-pressed={pick === i} onClick={() => setPick(i)}
                  className={`rounded-xl border bg-bg p-4 text-left transition-[border-color] duration-200 ${pick === i ? "border-text" : "border-line hover:border-line-strong"}`}>
            <span className="block text-[16px] font-semibold text-text">Wrapped QIE</span>
            <span className="block font-mono text-[12.5px] text-muted">WQIE · 18 decimals</span>
            <span className={`mt-3 block break-all font-mono text-[12px] transition-colors duration-300 ${pick === null ? "text-transparent [text-shadow:0_0_7px_rgb(var(--ink-rgb)/0.5)]" : "text-text"}`}>{t.addr}</span>
            {pick !== null && <span className="mt-1 block text-[12px] text-muted">{t.note}</span>}
          </button>
        ))}
      </div>
      {pick !== null && <Result tone="bad">Trick question: both are real contracts on QIE, both named Wrapped QIE with the symbol WQIE, read from the chain on 2026-11-30. The name can&apos;t tell you which one an app means. Only the address can. Get it from a source you already trust and compare every character.</Result>}
    </Shell>
  );
}

/* 5 ─ Signature phishing ────────────────────────────────────────────── */
const SIGS = {
  login: { label: "Log in to a website", fields: [["Message", "Sign in to example.app", false], ["Nonce", "8f3a…", false]] as const,
           result: "Nothing moves. This kind of message only proves the wallet is yours.", tone: "ok" as const },
  permit: { label: "\"Claim your free reward\"", fields: [["Type", "Permit", true], ["Spender", "0x9be4…77a1 (a stranger)", true], ["Value", "115792089237316195423570985008687907853269984665640564039457584007913129639935", true], ["Deadline", "year 2106", true]] as const,
            result: "You just let a stranger move all of this token from your wallet, whenever they like, and it cost you no gas. Nothing looks different until they use it.", tone: "bad" as const },
};
function Signatures() {
  const [k, setK] = useState<keyof typeof SIGS>("login");
  const [signed, setSigned] = useState(false);
  const s = SIGS[k];
  return (
    <Shell title="Two signature requests. Spot the dangerous one.">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(SIGS) as (keyof typeof SIGS)[]).map((id) => (
          <button key={id} type="button" aria-pressed={k === id} className={choice(k === id)} onClick={() => { setK(id); setSigned(false); }}>{SIGS[id].label}</button>
        ))}
      </div>
      <div className="mt-4 rounded-xl border border-line bg-bg p-4">
        <p className="text-[13px] font-semibold text-text">Signature request</p>
        <dl className="mt-2 space-y-1.5 font-mono text-[12.5px]">
          {s.fields.map(([f, v, bad]) => (
            <div key={f} className={`grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2 rounded px-2 py-1 ${bad ? "bg-danger/10" : ""}`}>
              <dt className="text-muted">{f}</dt><dd className={`break-all ${bad ? "text-danger" : "text-text"}`}>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" className={action} onClick={() => setSigned(true)}>Sign</button>
        <span className="text-[12.5px] text-muted">{k === "permit" ? "Red fields: spender, unlimited value, far-off deadline." : "No spender, no amount."}</span>
      </div>
      {signed && <Result tone={s.tone}>{s.result}</Result>}
    </Shell>
  );
}

/* 6 ─ What a passport proves ────────────────────────────────────────── */
const CLAIMS: [string, boolean][] = [
  ["This contract has this name, and nobody else can use it", true],
  ["The wallet that named it was the contract's owner when it was named", true],
  ["The code has no bugs and can't lose your money", false],
  ["The code was audited", false],
  ["The same people still control it today", false],
  ["The people behind it are trustworthy", false],
];
function Passport() {
  const [open, setOpen] = useState<Set<number>>(new Set());
  return (
    <Shell title="Tap each statement: does an owner-verified passport prove it?">
      <ul className="space-y-2">
        {CLAIMS.map(([text, yes], i) => {
          const shown = open.has(i);
          return (
            <li key={text}>
              <button type="button" aria-expanded={shown} onClick={() => setOpen((s) => new Set(s).add(i))}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-left text-[14px] transition-[border-color] duration-200 ${shown ? (yes ? "border-good/60" : "border-danger/50") : "border-line hover:border-line-strong"}`}>
                <span className="text-text">{text}</span>
                <span className={`shrink-0 font-mono text-[12px] ${shown ? (yes ? "text-good" : "text-danger") : "text-muted"}`}>{shown ? (yes ? "proves" : "doesn't prove") : "tap"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {open.size === CLAIMS.length && <Result tone="info">A passport answers one question: is this the contract the named project says it is? Everything else, check on the contract&apos;s page: source, proxy, admin key, activity.</Result>}
    </Shell>
  );
}

const DEMOS: Record<string, () => React.ReactNode> = {
  "approval-drainers": Approvals,
  "proxy-upgrades": Proxy,
  "admin-keys": AdminKeys,
  "fake-token-contracts": FakeTokens,
  "signature-phishing": Signatures,
  "what-a-passport-proves": Passport,
};

/** The "Try it" scene for one /learn page, or nothing if the page has none. */
export function LearnDemo({ slug }: { slug: string }) {
  const Demo = DEMOS[slug];
  return Demo ? <Demo /> : null;
}
