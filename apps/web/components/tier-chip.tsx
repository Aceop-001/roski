import { tierChip, type TierSource } from "@/lib/format";

const KIND = {
  filled: "border-ok bg-ok text-bg",
  "outline-ok": "border-ok text-ok",
  "outline-muted": "border-muted/60 text-muted",
  plain: "border-line text-muted",
  italic: "border-transparent italic text-muted",
} as const;

export function TierChip({ tier, source }: { tier: number | null; source: TierSource }) {
  const c = tierChip(tier, source);
  return (
    <span data-tier={tier ?? "none"} className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[11px] uppercase leading-4 tracking-[0.06em] ${KIND[c.kind]}`}>
      {c.label}
    </span>
  );
}
