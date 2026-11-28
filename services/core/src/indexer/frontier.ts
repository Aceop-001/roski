import { RateLimited } from "../rpc/client.js";
import type { BatchData } from "./blocks.js";

type Result = { kind: "data"; data: BatchData } | { kind: "gap"; from: number; to: number; reason: string };

export type FrontierOpts = {
  from: number; to: number; batchSize?: number;
  concurrency: () => number;                         // read live, so the adaptive pool can resize mid-run
  fetch: (from: number, to: number) => Promise<BatchData>;
  commit: (b: BatchData) => void;                    // the ONE committer; synchronous SQLite txn
  gap: (from: number, to: number, reason: string) => void;
  sleep: (ms: number) => Promise<void>;
  on429?: () => void;
  maxFailures?: number;
  onProgress?: (committedThrough: number) => void;
};

/**
 * §9.1 frontier: workers fetch in parallel; results wait in a reorder buffer (cap 2 x pool); a single committer
 * drains strictly in batch order. Batch k is committed only when k is the next index, so the checkpoint can never
 * pass an unwritten block. A commit error (e.g. ReorgDetected) stops dispatch and rejects.
 */
export function runFrontier(o: FrontierOpts): Promise<void> {
  const size = o.batchSize ?? 5, maxFailures = o.maxFailures ?? 5;
  const ranges: [number, number][] = [];
  for (let f = o.from; f <= o.to; f += size) ranges.push([f, Math.min(o.to, f + size - 1)]);

  async function fetchWithRetry([f, t]: [number, number]): Promise<Result> {
    let failures = 0;
    for (;;) {
      try { return { kind: "data", data: await o.fetch(f, t) }; }
      catch (e) {
        if (e instanceof RateLimited) { o.on429?.(); await o.sleep(e.retryAfterMs); continue; } // §9.6: not a batch failure
        failures++;
        if (failures >= maxFailures) return { kind: "gap", from: f, to: t, reason: `${maxFailures} consecutive failures: ${(e as Error).message}` };
        await o.sleep(Math.min(8000, 500 * 2 ** (failures - 1)));
      }
    }
  }

  return new Promise<void>((resolve, reject) => {
    if (!ranges.length) return resolve();
    const buffer = new Map<number, Result>();
    let next = 0, commitIdx = 0, inflight = 0, done = false;
    const finish = (err?: unknown) => { if (done) return; done = true; err ? reject(err) : resolve(); };

    const pump = () => {
      if (done) return;
      while (buffer.has(commitIdx)) {                  // committer: strictly in order
        const r = buffer.get(commitIdx)!; buffer.delete(commitIdx);
        try { r.kind === "data" ? o.commit(r.data) : o.gap(r.from, r.to, r.reason); }
        catch (e) { return finish(e); }
        o.onProgress?.(ranges[commitIdx][1]);
        commitIdx++;
      }
      if (commitIdx === ranges.length) return finish();
      const c = Math.max(1, o.concurrency()), cap = 2 * c;
      while (next < ranges.length && inflight < c && buffer.size + inflight < cap) {
        const i = next++; inflight++;
        fetchWithRetry(ranges[i]).then(
          (r) => { inflight--; buffer.set(i, r); pump(); },
          (e) => { inflight--; finish(e); });
      }
    };
    pump();
  });
}
