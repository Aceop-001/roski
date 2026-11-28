/**
 * Minimal JSON-RPC batch client. Hand-rolled only because batching is required (§4); obeys §2.2 exactly:
 * batch cap 5, hex block numbers and JSON booleans are the caller's job and are asserted in tests.
 */
export const RPC_BATCH_MAX = 5;

export type RpcCall = { method: string; params: unknown[] };
export type Rpc = { batch(calls: RpcCall[]): Promise<unknown[]>; call<T = unknown>(method: string, params: unknown[]): Promise<T> };

export class RateLimited extends Error {
  constructor(public retryAfterMs: number) { super(`rpc 429 (retry after ${retryAfterMs} ms)`); }
}
export class RpcError extends Error {}

export function createRpc(url: string, o: { fetchImpl?: typeof fetch; timeoutMs?: number } = {}): Rpc {
  const doFetch = o.fetchImpl ?? fetch, timeoutMs = o.timeoutMs ?? 15_000;
  let nextId = 1;
  async function batch(calls: RpcCall[]): Promise<unknown[]> {
    if (calls.length > RPC_BATCH_MAX) throw new RpcError(`rpc batch max ${RPC_BATCH_MAX}, got ${calls.length}`);
    if (calls.length === 0) return [];
    const body = calls.map((c) => ({ jsonrpc: "2.0", id: nextId++, method: c.method, params: c.params }));
    const res = await doFetch(url, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status === 429) {
      const s = Number(res.headers.get("retry-after"));
      throw new RateLimited(Number.isFinite(s) && s > 0 ? s * 1000 : 2000);
    }
    if (!res.ok) throw new RpcError(`rpc http ${res.status}`);
    const out = (await res.json()) as any[];
    if (!Array.isArray(out)) throw new RpcError("rpc: batch response is not an array");
    const byId = new Map(out.map((r) => [r?.id, r]));
    return body.map((b) => {
      const r = byId.get(b.id);
      if (!r) throw new RpcError(`rpc: no response for id ${b.id} (${b.method})`);
      if (r.error !== undefined && r.error !== null) {
        // this gateway returns `"error": "Invalid bool"` (a string), standard nodes return {code, message}
        throw new RpcError(`rpc ${b.method}: ${typeof r.error === "string" ? r.error : r.error.message ?? JSON.stringify(r.error)}`);
      }
      return r.result;
    });
  }
  return { batch, call: async <T>(m: string, p: unknown[]) => (await batch([{ method: m, params: p }]))[0] as T };
}
