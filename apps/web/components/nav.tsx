import Link from "next/link";
import { ThemeToggle } from "./theme-toggle";

const LINKS = [["/atlas", "Atlas"], ["/explore", "Explore"], ["/directory", "Directory"], ["/check", "Check"], ["/docs", "Docs"], ["/status", "Status"]] as const;

/** Roski mark: a small seal — two nested rounded squares — in stamp red. */
function Mark() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <rect className="stroke-accent" x="1.5" y="1.5" width="19" height="19" rx="6" fill="none" strokeWidth="1.6" />
      <rect className="fill-accent" x="6" y="6" width="10" height="10" rx="3" />
    </svg>
  );
}

export function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur supports-[backdrop-filter]:bg-bg/70">
      <nav aria-label="Primary" className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-[19px] font-bold tracking-[-0.03em] text-text"><Mark />Roski</Link>
        <ul className="flex items-center gap-1 text-sm text-muted sm:gap-2">
          {LINKS.map(([href, label]) => (
            <li key={href} className={href === "/check" || href === "/status" || href === "/directory" || href === "/docs" ? "hidden sm:block" : undefined}>
              <Link href={href} className="rounded-full px-2 py-1.5 hover:bg-surface-2 hover:text-text sm:px-3">{label}</Link>
            </li>
          ))}
          <li><ThemeToggle /></li>
          <li className="ml-1"><Link href="/check" className="btn-ink !px-4 !py-2 whitespace-nowrap"><span className="sm:hidden">Check</span><span className="hidden sm:inline">Check a contract</span></Link></li>
        </ul>
      </nav>
    </header>
  );
}
