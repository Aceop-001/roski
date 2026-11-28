/** Designed empty / degraded states (§11 rule 4) — never default browser text. */
export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-line px-6 py-12 text-center">
      <p className="display text-3xl text-text">{title}</p>
      {children && <div className="mx-auto mt-3 max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

export function ErrorState({ code, message }: { code: string; message: string }) {
  return (
    <div role="alert" className="rounded-md border border-danger/40 bg-danger/5 px-6 py-10">
      <p className="display text-3xl text-text">The registry is unreachable right now.</p>
      <p className="mt-3 text-sm text-muted">Nothing below is invented while the API is down — try again in a moment.</p>
      <p className="mt-4 font-mono text-xs text-danger">{code}: {message}</p>
    </div>
  );
}
