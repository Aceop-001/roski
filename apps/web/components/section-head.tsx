import type { ReactNode } from "react";

/** The page's section header: eyebrow pill, H2 on the left (one italic-serif word), lede on the right, a hairline under both. */
export function SectionHead({ id, eyebrow, title, lede, action }: { id: string; eyebrow: string; title: ReactNode; lede?: ReactNode; action?: ReactNode }) {
  return (
    <header className="border-b border-line pb-10 sm:pb-14">
      <p className="eyebrow reveal">{eyebrow}</p>
      <div className="mt-5 grid gap-5 lg:grid-cols-[7fr_5fr] lg:items-end lg:gap-16">
        <h2 id={id} className="display h2 reveal">{title}</h2>
        <div className="reveal reveal-2">
          {lede && <p className="lede max-w-[46ch]">{lede}</p>}
          {action && <div className="mt-5">{action}</div>}
        </div>
      </div>
    </header>
  );
}

/** One word in the italic serif. Exactly one per heading. */
export const I = ({ children }: { children: ReactNode }) => <span className="serif-i">{children}</span>;
