import Link from "next/link";
import { Mark } from "./nav";

const COLS = [
  ["registry", [["/atlas", "Atlas"], ["/explore", "Explore"], ["/directory", "Directory"], ["/leaderboard", "Leaderboard"], ["/learn", "Learn"], ["/check", "Check a contract"]]],
  ["developers", [["/docs", "API & SDK"], ["/docs/architecture", "Architecture"], ["/status", "Status"]]],
  ["trust", [["/docs/security", "Security"], ["/docs/legal", "Legal"]]],
] as const;

const FACTS = ["names and owners for QIE contracts", "owner() checked at claim time", "not an audit or a safety rating"];

/**
 * Footer: one glass panel holding the brand and the link columns, the facts row above it, and a huge ghosted
 * wordmark bleeding off the bottom of the page (decorative, hidden from assistive tech). Same links and copy as before.
 */
export function Footer() {
  return (
    <footer className="relative mx-auto w-full max-w-7xl overflow-hidden px-4 pt-6 sm:px-6 lg:px-10">
      <ul aria-label="What Roski is" className="on-field flex flex-col gap-3 pb-6 font-mono text-[13px] text-muted sm:flex-row sm:justify-between">
        {FACTS.map((f) => <li key={f} className="reveal flex items-center gap-2"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />{f}</li>)}
      </ul>
      <div className="glass reveal grid gap-10 p-7 sm:p-10 md:grid-cols-[1.4fr_2fr]">
        <div>
          <p className="flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.02em] text-text"><Mark size={22} />Roski</p>
          <p className="mt-4 max-w-[38ch] text-[15px] leading-6 text-[var(--text-2)]">A registry that gives a deployed QIE contract a verifiable name and owner.</p>
          <a href="https://github.com/Aceop-001/roski" target="_blank" rel="noreferrer noopener" className="foot-link mt-4 inline-block font-mono text-[13px] text-[var(--text-2)]">source on github ↗</a>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLS.map(([head, links]) => (
            <div key={head}>
              <p className="font-mono text-[13px] text-[var(--text-2)]">{head}</p>
              <ul className="mt-3 space-y-2 text-[15px]">
                {links.map(([h, l]) => <li key={h}><Link href={h} className="foot-link text-text/90">{l}</Link></li>)}
              </ul>
            </div>
          ))}
        </nav>
        <p className="flex flex-col justify-between gap-2 border-t border-[var(--glass-line)] pt-5 font-mono text-[13px] text-[var(--text-2)] sm:flex-row md:col-span-2">
          <span>MIT licensed</span><span>chain 1990 · QIE mainnet</span>
        </p>
      </div>
      <p aria-hidden="true" className="foot-word">Roski</p>
    </footer>
  );
}
