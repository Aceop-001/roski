import Link from "next/link";

const LINKS = [["/explore", "Explore"], ["/check", "Check"], ["/docs", "Docs"], ["/status", "Status"]] as const;

export function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur supports-[backdrop-filter]:bg-bg/75"
            style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)" }}>
      <nav aria-label="Primary" className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="display text-2xl text-text">Roski</Link>
        <ul className="flex items-center gap-4 text-sm text-muted sm:gap-6">
          {LINKS.map(([href, label]) => (
            <li key={href}><Link href={href} className="hover:text-text">{label}</Link></li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
