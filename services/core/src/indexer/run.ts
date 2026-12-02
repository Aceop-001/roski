import type Database from "better-sqlite3";
import { createRpc, type Rpc } from "../rpc/client.js";
import { AdaptivePool } from "../rpc/pool.js";
import { fetchBatch } from "./blocks.js";
import { commitBatch, commitGap, fillGap, ReorgDetected } from "./commit.js";
import { runFrontier } from "./frontier.js";
import { rewind } from "./reorg.js";

export type IndexerConfig = { rpcUrl: string; chainId: number; windowHours: number; concurrency: number; maxConcurrency: number };

const BLOCK_TIME_S = 3.616;                                   // §2.1 measured; 72 h -> 71,681 blocks (§9.7)
const unix = () => Math.floor(Date.now() / 1000);
const hex = (n: number) => "0x" + n.toString(16);
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const STALL_MS = 10 * 60_000;                                 // watchdog: no progress this long while > 500 behind
const RETRY_CAP_MS = 60_000;                                  // boot / head-poll backoff: 1 s, 2 s, 4 s … then every 60 s

/** Watchdog decision: behind by more than 500 blocks and no committed progress for 10 minutes. */
export const isStalled = (s: { lag: number; lastProgressAt: number; now: number }) =>
  s.lag > 500 && s.now - s.lastProgressAt >= STALL_MS;

/** 72 h → 71,681 blocks at the measured 3.616 s block time (§2.1, §9.7). */
export const windowBlocksFor = (hours: number) => Math.floor((hours * 3600) / BLOCK_TIME_S);

/**
 * First boot: window_start = head − windowBlocks. The floor (`window_floor_block`) is recorded once — the window never
 * reaches back before the first block this database indexed. A v2 database (window set, no floor) gets floor = its
 * existing window start.
 */
export function initWindow(db: Database.Database, head: number, hours: number) {
  const set = db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
  const get = (k: string) => db.prepare("SELECT value FROM sync_state WHERE key=?").pluck().get(k) as string | undefined;
  let created = false;
  if (get("window_start_block") === undefined) { set.run("window_start_block", String(head - windowBlocksFor(hours))); created = true; }
  if (get("window_floor_block") === undefined) set.run("window_floor_block", get("window_start_block")!);
  return { windowStart: Number(get("window_start_block")), created };
}

export async function startIndexer(db: Database.Database, cfg: IndexerConfig,
                                   o: { rpc?: Rpc; log?: (m: string) => void; stop?: () => boolean; pollMs?: number;
                                        sleep?: (ms: number) => Promise<void>; now?: () => number; onFatal?: () => void } = {}) {
  const rpc = o.rpc ?? createRpc(cfg.rpcUrl), log = o.log ?? console.log, stop = o.stop ?? (() => false);
  const sleep = o.sleep ?? wait, now = o.now ?? Date.now;
  /**
   * An unreachable RPC must never kill the process: the API shares it and keeps serving what is indexed. It used to
   * give up after 10 tries (≈ 4 min), and on 2026-12-02 an expired TLS certificate on the QIE endpoint took the API down
   * for 12 h. Now it retries for as long as it takes, backing off to once a minute.
   */
  const retrying = async <T>(what: string, f: () => Promise<T>): Promise<T> => {
    for (let attempt = 1; ; attempt++) {
      try { return await f(); } catch (e) {
        const ms = Math.min(1000 * 2 ** (attempt - 1), RETRY_CAP_MS);
        log(`indexer: ${what} failed (attempt ${attempt}): ${(e as Error).message} — retrying in ${ms / 1000} s`);
        await sleep(ms);
      }
    }
  };
  const set = db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
  const get = (k: string) => db.prepare("SELECT value FROM sync_state WHERE key=?").pluck().get(k) as string | undefined;

  const chainId = Number(await retrying("eth_chainId", () => rpc.call("eth_chainId", [])));
  if (chainId !== cfg.chainId) throw new Error(`indexer: RPC chain id ${chainId}, expected ${cfg.chainId}`);
  set.run("chain_id", String(chainId));                       // confirmed by the RPC, shown on /status
  let head = Number(await retrying("eth_blockNumber", () => rpc.call("eth_blockNumber", [])));
  set.run("head_block", String(head));                        // P0 finding: never serve the previous process's head
  const win = initWindow(db, head, cfg.windowHours);
  if (win.created) log(`indexer: first boot, window_start_block=${win.windowStart} (${windowBlocksFor(cfg.windowHours)} blocks ≈ ${cfg.windowHours} h)`);
  const windowBlocks = windowBlocksFor(cfg.windowHours);
  const pool = new AdaptivePool({ start: cfg.concurrency, max: cfg.maxConcurrency });
  let lastLog = 0, lastThrough = Number(get("indexed_through") ?? get("window_start_block")), lastT = Date.now();
  let progressMark = Number(get("indexed_through") ?? -1), lastProgressAt = now();
  const gapRetryAt = new Map<number, number>();               // gap id -> earliest next attempt (ms)

  while (!stop()) {
    head = Number(await retrying("eth_blockNumber", () => rpc.call("eth_blockNumber", [])));
    set.run("head_block", String(head));
    const from = get("indexed_through") !== undefined ? Number(get("indexed_through")) + 1 : Number(get("window_start_block"));
    if (from <= head) {
      try {
        await runFrontier({
          from, to: head, batchSize: 5, concurrency: () => pool.size, sleep: wait, on429: () => pool.on429(),
          fetch: async (f, t) => { const t0 = Date.now(); const b = await fetchBatch(rpc, f, t); pool.record(Date.now() - t0); pool.tick(); return b; },
          commit: (b) => commitBatch(db, b, { now: unix(), windowBlocks }),
          gap: (f, t, reason) => { log(`indexer: GAP ${f}-${t}: ${reason}`); commitGap(db, f, t, reason, { now: unix() }); },
          onProgress: (through) => {
            if (Date.now() - lastLog < 30_000) return;
            const p = pool.p95(); if (p !== null) set.run("rpc_p95_ms", String(p));
            const rate = (through - lastThrough) / ((Date.now() - lastT) / 1000);
            log(`indexer: through ${through} / head ${head} (lag ${head - through}), ${rate.toFixed(1)} blk/s, pool ${pool.size}, p95 ${p} ms`);
            lastLog = Date.now(); lastThrough = through; lastT = Date.now();
          },
        });
      } catch (e) {
        if (!(e instanceof ReorgDetected)) throw e;
        log(`indexer: ${e.message} — rewinding`);
        const ancestor = await rewind(db, async (n) => String(((await rpc.call<any>("eth_getBlockByNumber", [hex(n), false])) ?? {}).hash),
                                      e.block, { now: unix() });
        log(`indexer: rewound to common ancestor ${ancestor}`);
        continue;
      }
    }
    // Fill one recorded gap per pass, oldest first, if it is still inside the window. A gap is a batch that failed
    // 5 times; later the RPC usually serves it. If not, try that gap again in 10 minutes.
    const gap = db.prepare(`SELECT id, from_block AS f, to_block AS t FROM gaps WHERE from_block >= ? AND to_block <= ? ORDER BY from_block`)
      .all(Number(get("window_start_block")), Number(get("indexed_through") ?? -1)).find((g: any) => (gapRetryAt.get(g.id) ?? 0) <= now()) as
      { id: number; f: number; t: number } | undefined;
    if (gap) {
      try {
        const ok = fillGap(db, gap.id, await fetchBatch(rpc, gap.f, gap.t), { now: unix() });
        log(ok ? `indexer: filled gap ${gap.f}-${gap.t}` : `indexer: gap ${gap.f}-${gap.t} does not join its neighbours yet — kept`);
        if (!ok) gapRetryAt.set(gap.id, now() + 10 * 60_000);
      } catch (e) {
        log(`indexer: gap ${gap.f}-${gap.t} refetch failed: ${(e as Error).message} — kept`);
        gapRetryAt.set(gap.id, now() + 10 * 60_000);
      }
    }
    const p = pool.p95(); if (p !== null) set.run("rpc_p95_ms", String(p));
    const through = Number(get("indexed_through") ?? -1);
    if (through > progressMark) { progressMark = through; lastProgressAt = now(); }
    if (isStalled({ lag: head - through, lastProgressAt, now: now() })) {
      // Exiting used to take the API down with it, and the host stops restarting after a few crashes (2026-12-02).
      // Stay up: the API keeps serving, /health reports degraded, and the loop keeps trying.
      log(`indexer_stalled: indexed_through ${through}, head ${head}, no progress for ${Math.round((now() - lastProgressAt) / 60_000)} min — staying up and retrying`);
      if (o.onFatal) { o.onFatal(); return; }
      lastProgressAt = now();
    }
    await sleep(o.pollMs ?? 3000);
  }
}
