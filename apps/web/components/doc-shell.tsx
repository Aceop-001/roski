import Link from "next/link";

const PAGES = [["/docs", "API & SDK"], ["/docs/architecture", "Architecture"], ["/docs/security", "Security"], ["/docs/legal", "Legal"]] as const;

export function DocPages({ current }: { current: string }) {
  return (
    <ul className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-1">
      {PAGES.map(([href, label]) => (
        <li key={href}><Link href={href} aria-current={href === current ? "page" : undefined}
          className={`block rounded-full px-3 py-1.5 text-sm lg:rounded-md ${href === current ? "bg-text text-bg" : "text-muted hover:bg-surface-2 hover:text-text"}`}>{label}</Link></li>
      ))}
    </ul>
  );
}

/** Shared frame for the documentation pages: page switcher + in-page section list. */
export function DocShell({ current, sections, children }: { current: string; sections: readonly (readonly [string, string])[]; children: React.ReactNode }) {
  return (
    <div className="pt-10 sm:pt-14 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12">
      <nav aria-label="Documentation" className="mb-8 lg:mb-0">
        <div className="sticky top-24 space-y-6">
          <DocPages current={current} />
          <ul className="hidden space-y-1.5 border-l border-line pl-3 text-[13px] text-muted lg:block">
            {sections.map(([id, l]) => <li key={id}><a href={`#${id}`} className="hover:text-text">{l}</a></li>)}
          </ul>
        </div>
      </nav>
      <article className="min-w-0 space-y-16">{children}</article>
    </div>
  );
}

export function DocSection({ id, title, lede, children }: { id: string; title: string; lede?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-24 space-y-5">
      <h2 id={id} className="display text-[clamp(30px,3.6vw,46px)]">{title}</h2>
      {lede && <p className="max-w-[68ch] text-[15px] leading-7 text-muted">{lede}</p>}
      {children}
    </section>
  );
}

export function Figure({ caption, children }: { caption: React.ReactNode; children: React.ReactNode }) {
  return (
    <figure className="overflow-hidden rounded-card border border-line bg-surface-a">
      <div className="p-4 sm:p-6">{children}</div>
      <figcaption className="border-t border-line px-4 py-3 text-[12.5px] leading-5 text-muted sm:px-6">{caption}</figcaption>
    </figure>
  );
}
