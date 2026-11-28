import { CopyButton } from "@/components/copy";

export function Code({ label, code }: { label: string; code: string }) {
  return (
    <figure className="overflow-hidden rounded-md border border-line bg-surface">
      <figcaption className="flex items-center justify-between border-b border-line px-4 py-2 text-xs text-muted">
        <span>{label}</span><CopyButton value={code} label="Copy" />
      </figcaption>
      <pre className="overflow-x-auto px-4 py-4 font-mono text-[13px] leading-6 text-text"><code>{code}</code></pre>
    </figure>
  );
}
