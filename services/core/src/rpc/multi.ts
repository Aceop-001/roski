import { createRpc, type Rpc, type RpcCall } from "./client.js";

/**
 * One Rpc over several QIE endpoints (rpc1..rpc5mainnet, the explorer gateway). QIE's public endpoints answer at
 * very different speeds (measured 0.2 s to 1 s for the same eth_blockNumber), so each call goes to the endpoint with
 * the lowest smoothed latency; a failure falls through to the next one within the same call and is penalised.
 * Every `exploreEvery`-th call tries the runner-up first, so a recovered or newly faster endpoint takes over.
 *
 * For live reads that a page waits on (resolve, check, builder). The indexer keeps a single endpoint: different
 * endpoints can be a block or two apart, and a head that moves backwards between calls would only cause retries.
 */
export type MultiRpc = Rpc & { endpoints(): { url: string; ms: number | null; failures: number }[] };

const ALPHA = 0.3;              // weight of the newest sample in the smoothed latency
const FAIL_PENALTY_MS = 5_000;  // added to an endpoint's latency each time it fails

export function createMultiRpc(urls: string[], o: { fetchImpl?: typeof fetch; timeoutMs?: number; now?: () => number; exploreEvery?: number } = {}): MultiRpc {
  if (urls.length === 0) throw new Error("createMultiRpc: no endpoints");
  const now = o.now ?? (() => performance.now()), exploreEvery = o.exploreEvery ?? 20;
  const eps = urls.map((url) => ({ url, rpc: createRpc(url, o), ms: null as number | null, failures: 0 }));
  let calls = 0;

  const ranked = () => [...eps].sort((a, b) => (a.ms ?? -1) - (b.ms ?? -1));   // unmeasured first, then fastest
  const record = (e: (typeof eps)[number], sample: number) => { e.ms = e.ms === null ? sample : (1 - ALPHA) * e.ms + ALPHA * sample; };

  async function batch(c: RpcCall[]): Promise<unknown[]> {
    const order = ranked();
    if (++calls % exploreEvery === 0 && order.length > 1 && order[0]!.ms !== null) [order[0], order[1]] = [order[1]!, order[0]!];
    let last: unknown;
    for (const e of order) {
      const t0 = now();
      try {
        const out = await e.rpc.batch(c);
        record(e, now() - t0);
        return out;
      } catch (err) {
        e.failures++;
        record(e, now() - t0 + FAIL_PENALTY_MS);
        last = err;
      }
    }
    throw last;
  }

  return {
    batch,
    call: async <T>(m: string, p: unknown[]) => (await batch([{ method: m, params: p }]))[0] as T,
    endpoints: () => ranked().map((e) => ({ url: e.url, ms: e.ms === null ? null : Math.round(e.ms), failures: e.failures })),
  };
}
