import Link from "next/link";

const LINKS = [["/atlas", "Atlas"], ["/directory", "Directory"], ["/docs", "API & SDK"], ["/docs/architecture", "Architecture"], ["/docs/security", "Security"], ["/docs/legal", "Legal"], ["/status", "Status"]] as const;

export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>Roski · names and owners for QIE contracts. Not an audit or a safety rating.</p>
        <nav aria-label="Footer"><ul className="flex flex-wrap gap-x-5 gap-y-2">
          {LINKS.map(([h, l]) => <li key={h}><Link href={h} className="hover:text-text">{l}</Link></li>)}
        </ul></nav>
      </div>
    </footer>
  );
}
