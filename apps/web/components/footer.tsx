import Link from "next/link";
import { Mark } from "./nav";

const COLS = [
  ["registry", [["/atlas", "Atlas"], ["/explore", "Explore"], ["/directory", "Directory"], ["/check", "Check a contract"]]],
  ["developers", [["/docs", "API & SDK"], ["/docs/architecture", "Architecture"], ["/status", "Status"]]],
  ["trust", [["/docs/security", "Security"], ["/docs/legal", "Legal"]]],
] as const;

const FACTS = ["names and owners for QIE contracts", "owner() checked at claim time", "not an audit or a safety rating"];

export function Footer() {
  return (
    <footer className="mx-auto w-full max-w-7xl px-4 pb-10 sm:px-6 lg:px-10">
      <ul aria-label="What Roski is" className="flex flex-col gap-3 border-b border-line pb-6 font-mono text-[13px] text-muted sm:flex-row sm:justify-between">
        {FACTS.map((f) => <li key={f} className="flex items-center gap-2"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />{f}</li>)}
      </ul>
      <div className="grid gap-10 py-10 md:grid-cols-[1.4fr_2fr]">
        <div>
          <p className="flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.02em] text-text"><Mark size={22} />Roski</p>
          <p className="mt-4 max-w-[38ch] text-[15px] leading-6 text-muted">A registry that gives a deployed QIE contract a verifiable name and owner.</p>
          <a href="https://github.com/Aceop-001/roski" target="_blank" rel="noreferrer noopener" className="mt-4 inline-block font-mono text-[13px] text-muted underline-offset-4 hover:text-text hover:underline">source on github ↗</a>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLS.map(([head, links]) => (
            <div key={head}>
              <p className="font-mono text-[13px] text-faint">{head}</p>
              <ul className="mt-3 space-y-2 text-[15px]">
                {links.map(([h, l]) => <li key={h}><Link href={h} className="text-text/85 hover:text-text">{l}</Link></li>)}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <p className="flex flex-col justify-between gap-2 border-t border-line pt-6 font-mono text-[13px] text-faint sm:flex-row">
        <span>MIT licensed</span><span>chain 1990 · QIE mainnet</span>
      </p>
    </footer>
  );
}
