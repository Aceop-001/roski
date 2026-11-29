import Link from "next/link";
import { ThemeToggle } from "./theme-toggle";

const LINKS = [["/atlas", "Atlas"], ["/explore", "Explore"], ["/directory", "Directory"], ["/docs", "Docs"]] as const;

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
        <ul className="hidden items-center justify-center gap-1 text-[15px] text-muted md:flex">
          {LINKS.map(([href, label]) => (
            <li key={href}><Link href={href} className="rounded-full px-3 py-1.5 hover:text-text">{label}</Link></li>
          ))}
        </ul>
        <ul className="col-start-3 flex items-center gap-2">
          <li className="hidden lg:block">
            <Link href="/status" className="inline-flex items-center gap-2 rounded-full border border-line-strong px-3 py-1.5 font-mono text-[13px] text-text hover:border-text">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />qie mainnet · 1990
            </Link>
          </li>
          <li className="md:hidden"><Link href="/explore" className="rounded-full px-2 py-1.5 text-sm text-muted hover:text-text">Explore</Link></li>
          <li><ThemeToggle /></li>
          <li><Link href="/check" className="btn-ink !px-4 !py-2 whitespace-nowrap"><span className="sm:hidden">Check</span><span className="hidden sm:inline">Check a contract</span></Link></li>
        </ul>
      </nav>
    </header>
  );
}
