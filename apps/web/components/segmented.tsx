import Link from "next/link";

/**
 * Segmented control (same look as the Atlas toggles): a dark track whose active option is a raised pill.
 * Links, so filters stay shareable URLs and work without JavaScript.
 */
export type Segment = { href: string; label: React.ReactNode; active: boolean };

export function Segmented({ items, label, size = "md" }: { items: Segment[]; label: string; size?: "md" | "sm" }) {
  return (
    <nav aria-label={label} className="inline-flex max-w-full flex-wrap gap-0.5 rounded-full bg-text p-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]">
      {items.map((s) => (
        <Link key={s.href} href={s.href} aria-current={s.active ? "true" : undefined}
              className={`inline-flex items-center rounded-full font-medium transition-[background-color,color,transform,box-shadow] duration-200 ease-out active:scale-[0.96] ${size === "sm" ? "h-7 px-2.5 text-[11.5px]" : "h-8 px-3.5 text-xs"} ${s.active
                ? "bg-bg text-text shadow-[0_1px_2px_rgb(0_0_0/0.18),inset_0_1px_0_rgb(255_255_255/0.6)]"
                : "text-bg/65 hover:bg-bg/10 hover:text-bg"}`}>
          {s.label}
        </Link>
      ))}
    </nav>
  );
}
