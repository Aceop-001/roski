/** Two-column fact table; every row can name its source (§13 "data honesty"). */
export function Facts({ rows }: { rows: [label: string, value: React.ReactNode, source?: string][] }) {
  return (
    <dl className="divide-y divide-line border-y border-line">
      {rows.map(([k, v, src]) => (
        <div key={k} className="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[minmax(0,14rem)_1fr] sm:gap-4">
          <dt className="text-xs text-muted">{k}{src && <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-muted/70">{src}</span>}</dt>
          <dd className="min-w-0 break-words font-mono text-sm text-text tabular">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
