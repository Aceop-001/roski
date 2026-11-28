import type { Tone } from "@/lib/format";

const TONE: Record<Tone, string> = {
  accent: "border-accent/40 text-accent",
  ok: "border-ok/40 text-ok",
  muted: "border-line text-muted",
  danger: "border-danger/50 text-danger",
  warn: "border-warn/50 text-warn",
};

export function Badge({ label, tone, title }: { label: string; tone: Tone; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] leading-4 ${TONE[tone]}`}>
      {label}
    </span>
  );
}
