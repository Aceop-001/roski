/** Blockscout v2 cursor-paged GET. Cursor = the previous response's `next_page_params` (§2.3: `?page=N` is ignored). */
export type Page<T> = { items: T[]; next_page_params: Record<string, unknown> | null };

export function explorerFetcher<T>(baseUrl: string, path: string, timeoutMs = 30_000) {
  return async (cursor: Record<string, unknown> | null): Promise<Page<T>> => {
    const url = new URL(baseUrl.replace(/\/$/, "") + path);
    for (const [k, v] of Object.entries(cursor ?? {})) if (v !== null && v !== undefined) url.searchParams.set(k, String(v));
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`explorer ${res.status} ${url.pathname}`);
    const body = (await res.json()) as Page<T>;
    if (!Array.isArray(body.items)) throw new Error(`explorer: no items array at ${url.pathname}`);
    return body;
  };
}
