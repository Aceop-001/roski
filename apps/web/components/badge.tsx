import type { Tone } from "@/lib/format";

const TONE: Record<Tone, string> = {
  accent: "border-accent/40 text-accent",
  ok: "border-line-strong text-text",   /* source axis: neutral, so it never reads like the red identity seal (§13) */
  muted: "border-line text-muted",
  danger: "border-danger/50 text-danger",
  warn: "border-warn/50 text-warn",
};

/** Same look as Badge, as an outbound link (never nest inside another link). */
export function LinkBadge({ label, tone, href }: { label: string; tone: Tone; href: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener"
       className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[11px] leading-4 hover:underline ${TONE[tone]}`}>
      {label} ↗
    </a>
  );
}

export function Badge({ label, tone, title }: { label: string; tone: Tone; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] leading-4 ${TONE[tone]}`}>
      {label}
    </span>
  );
}
