import { CopyButton } from "@/components/copy";

export function Code({ label, code }: { label: string; code: string }) {
  return (
    <figure className="overflow-hidden rounded-md border border-line bg-surface-a">
      <figcaption className="flex items-center justify-between border-b border-line px-4 py-2 text-xs text-muted">
        <span>{label}</span><CopyButton value={code} label="Copy" />
      </figcaption>
      {/* tabIndex: horizontally scrollable code must be reachable by keyboard (WCAG 2.1.1, axe scrollable-region-focusable) */}
      <pre tabIndex={0} aria-label={`${label} code`} className="overflow-x-auto px-4 py-4 font-mono text-[13px] leading-6 text-text focus-visible:outline-accent"><code>{code}</code></pre>
    </figure>
  );
}
