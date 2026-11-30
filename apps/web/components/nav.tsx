import Link from "next/link";
import { ThemeToggle } from "./theme-toggle";
import { DockLinks } from "./fx/dock";

const LINKS = [["/atlas", "Atlas"], ["/explore", "Explore"], ["/directory", "Directory"], ["/leaderboard", "Leaderboard"], ["/docs", "Docs"]] as const;
// links that stay in the bar on a phone; the rest are reached from the footer and the pages themselves
const ON_MOBILE = new Set(["/atlas", "/explore"]);

/** Roski mark: the seal, an accent tile holding a smaller inset square. Also used, enlarged, in the closing card. */
export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" aria-hidden="true">
      <rect className="fill-accent" width="26" height="26" rx="7" />
      <rect x="7.5" y="7.5" width="11" height="11" rx="3" fill="none" className="stroke-accent-ink" strokeWidth="2" />
      <rect x="11" y="11" width="4" height="4" rx="1" className="fill-accent-ink" />
    </svg>
  );
}

export function Nav() {
  return (
    <header className="sticky top-0 z-40 bg-bg/70 backdrop-blur-md supports-[backdrop-filter]:bg-bg/55">
      <nav aria-label="Primary" className="mx-auto grid h-16 w-full max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-3 px-4 sm:px-6 lg:px-10">
        <Link href="/" className="flex items-center gap-2.5 text-[19px] font-semibold tracking-[-0.03em] text-text"><Mark />Roski</Link>
        <div className="flex justify-center">
          <DockLinks items={LINKS.map(([href, label]) => ({ href, label, mobile: ON_MOBILE.has(href) }))} />
        </div>
        <ul className="flex items-center gap-2">
          {/* no status dot: this pill is static and checks nothing, so it names the chain and links to the live status page */}
          <li className="hidden lg:block">
            <Link href="/status" className="inline-flex items-center rounded-full border border-line-strong px-3 py-1.5 font-mono text-[13px] text-text hover:border-text">qie mainnet · 1990</Link>
          </li>
          <li><ThemeToggle /></li>
          <li><Link href="/check" className="btn-ink !px-4 !py-2 whitespace-nowrap"><span className="sm:hidden">Check</span><span className="hidden sm:inline"><span className="roll" data-label="Check a contract"><span>Check a contract</span></span></span></Link></li>
        </ul>
      </nav>
    </header>
  );
}
