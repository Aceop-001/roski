import type Database from "better-sqlite3";
import { createRpc, type Rpc } from "../rpc/client.js";
import { AdaptivePool } from "../rpc/pool.js";
import { fetchBatch } from "./blocks.js";
import { commitBatch, commitGap, ReorgDetected } from "./commit.js";
import { runFrontier } from "./frontier.js";
import { rewind } from "./reorg.js";

export type IndexerConfig = { rpcUrl: string; chainId: number; windowHours: number; concurrency: number; maxConcurrency: number };

const BLOCK_TIME_S = 3.616;                                   // §2.1 measured; 72 h -> 71,681 blocks (§9.7)
const unix = () => Math.floor(Date.now() / 1000);
const hex = (n: number) => "0x" + n.toString(16);
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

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
                                   o: { rpc?: Rpc; log?: (m: string) => void; stop?: () => boolean; pollMs?: number } = {}) {
  const rpc = o.rpc ?? createRpc(cfg.rpcUrl), log = o.log ?? console.log, stop = o.stop ?? (() => false);
  const set = db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
  const get = (k: string) => db.prepare("SELECT value FROM sync_state WHERE key=?").pluck().get(k) as string | undefined;

  const chainId = Number(await rpc.call("eth_chainId", []));
  if (chainId !== cfg.chainId) throw new Error(`indexer: RPC chain id ${chainId}, expected ${cfg.chainId}`);
  set.run("chain_id", String(chainId));                       // confirmed by the RPC, shown on /status
  let head = Number(await rpc.call("eth_blockNumber", []));
  set.run("head_block", String(head));                        // P0 finding: never serve the previous process's head
  const win = initWindow(db, head, cfg.windowHours);
  if (win.created) log(`indexer: first boot, window_start_block=${win.windowStart} (${windowBlocksFor(cfg.windowHours)} blocks ≈ ${cfg.windowHours} h)`);
  const windowBlocks = windowBlocksFor(cfg.windowHours);
  const pool = new AdaptivePool({ start: cfg.concurrency, max: cfg.maxConcurrency });
  let lastLog = 0, lastThrough = Number(get("indexed_through") ?? get("window_start_block")), lastT = Date.now();

  while (!stop()) {
    head = Number(await rpc.call("eth_blockNumber", []));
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
    const p = pool.p95(); if (p !== null) set.run("rpc_p95_ms", String(p));
    await wait(o.pollMs ?? 3000);
  }
}
