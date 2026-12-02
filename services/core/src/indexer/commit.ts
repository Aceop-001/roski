import type Database from "better-sqlite3";
import type { BatchData } from "./blocks.js";

export class ReorgDetected extends Error {
  constructor(public block: number) { super(`reorg: parent_hash of block ${block} does not match stored block ${block - 1}`); }
}

const setStateSql = "INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value";

/** §9.2 step 4: recompute — never increment — for the touched address set. Only existing contract rows are updated. */
export function recompute(db: Database.Database, addresses: Iterable<string>, windowStart: number, now: number) {
  const upd = db.prepare(`UPDATE contracts SET
      tx_count_indexed = (SELECT COUNT(*) FROM txs WHERE to_addr = @a AND block_number >= @w),
      last_seen_block  = (SELECT MAX(block_number) FROM txs WHERE to_addr = @a),
      updated_at = @now
    WHERE address = @a`);
  for (const a of new Set(addresses)) upd.run({ a, w: windowStart, now });
}

export function windowStartOf(db: Database.Database): number {
  const v = db.prepare("SELECT value FROM sync_state WHERE key='window_start_block'").pluck().get() as string | undefined;
  if (v === undefined) throw new Error("window_start_block is not set");
  return Number(v);
}

/** §9.2: one transaction per batch — parent check, inserts, creations, recompute, checkpoint. */
/**
 * §9.2 + v3 P3. With `windowBlocks`, the window rolls with the checkpoint: window_start = max(floor, current,
 * indexed_through − windowBlocks); rows below it are deleted and the counts of every address that lost txs are
 * recomputed — all inside the same transaction as the checkpoint, so no crash can leave a partial window.
 */
export function commitBatch(db: Database.Database, data: BatchData, o: { now: number; windowBlocks?: number }) {
  const storedHash = db.prepare("SELECT hash FROM blocks WHERE number = ?").pluck();
  const insBlock = db.prepare("INSERT OR IGNORE INTO blocks(number,hash,parent_hash,timestamp,tx_count,indexed_at) VALUES (?,?,?,?,?,?)");
  const insTx = db.prepare("INSERT OR IGNORE INTO txs(hash,block_number,tx_index,from_addr,to_addr,status,value_wei) VALUES (?,?,?,?,?,NULL,?)");
  const upCreation = db.prepare(`INSERT INTO contracts(address, origin, creator, creation_tx, creation_block, creation_status,
      first_seen_block, updated_at) VALUES (@address, 'indexer', @creator, @tx, @block, 'confirmed', @block, @now)
    ON CONFLICT(address) DO UPDATE SET
      origin = CASE WHEN contracts.origin = 'seed_explorer' THEN 'both' ELSE contracts.origin END,
      creator = excluded.creator, creation_tx = excluded.creation_tx, creation_block = excluded.creation_block,
      creation_status = 'confirmed', first_seen_block = COALESCE(contracts.first_seen_block, excluded.first_seen_block),
      updated_at = excluded.updated_at`);
  const markCreated = db.prepare("UPDATE txs SET created_contract = ? WHERE hash = ?");

  db.transaction(() => {
    const w = windowStartOf(db);
    let prev = storedHash.get(data.blocks[0]?.number - 1) as string | undefined;
    for (const b of data.blocks) {                                  // 1. parent continuity (§9.4)
      if (prev !== undefined && b.parentHash !== prev) throw new ReorgDetected(b.number);
      prev = b.hash;
    }
    const touched: string[] = [];
    for (const b of data.blocks) {                                  // 2. blocks, then txs
      insBlock.run(b.number, b.hash, b.parentHash, b.timestamp, b.txs.length, o.now);
      for (const t of b.txs) { insTx.run(t.hash, b.number, t.index, t.from, t.to, t.value); if (t.to) touched.push(t.to); }
    }
    for (const c of data.creations) {                               // 3. creations (§9.3): derived + confirmed only
      upCreation.run({ address: c.address, creator: c.creator, tx: c.txHash, block: c.block, now: o.now });
      markCreated.run(c.address, c.txHash);
      touched.push(c.address);
    }
    db.prepare(setStateSql).run("indexed_through", String(data.to)); // 5. checkpoint
    let ws = w;
    if (o.windowBlocks !== undefined) {                              // 6. roll the window (v3 P3)
      const floor = Number(db.prepare("SELECT value FROM sync_state WHERE key='window_floor_block'").pluck().get() ?? w);
      ws = Math.max(floor, w, data.to - o.windowBlocks);
      if (ws !== w) db.prepare(setStateSql).run("window_start_block", String(ws));
      const pruned = db.prepare("SELECT DISTINCT to_addr FROM txs WHERE block_number < ? AND to_addr IS NOT NULL").pluck().all(ws) as string[];
      db.prepare("DELETE FROM blocks WHERE number < ?").run(ws);    // cascades to txs
      touched.push(...pruned);
      if (db.prepare("DELETE FROM gaps WHERE to_block < ?").run(ws).changes > 0) recountGaps(db);   // aged out of the window
    }
    recompute(db, touched, ws, o.now);                              // 4. recompute against the (new) window
  })();
}

/** §9.1: a batch that failed 5 times becomes a visible gap and the frontier passes it. */
export function commitGap(db: Database.Database, from: number, to: number, reason: string, o: { now: number }) {
  db.transaction(() => {
    db.prepare("INSERT INTO gaps(from_block,to_block,reason,created_at) VALUES (?,?,?,?)").run(from, to, reason, o.now);
    db.prepare(setStateSql).run("gaps", String(db.prepare("SELECT COUNT(*) FROM gaps").pluck().get()));
    db.prepare(setStateSql).run("indexed_through", String(to));
  })();
}

function recountGaps(db: Database.Database) {
  db.prepare(setStateSql).run("gaps", String(db.prepare("SELECT COUNT(*) FROM gaps").pluck().get()));
}

/**
 * Fill a recorded gap with its blocks, fetched again later. Only if they join up with the stored neighbours on both
 * sides (parent hashes match); otherwise nothing is written and false is returned. The checkpoint and the window are
 * not touched: the frontier has already passed this range.
 */
export function fillGap(db: Database.Database, gapId: number, data: BatchData, o: { now: number }): boolean {
  const insBlock = db.prepare("INSERT OR IGNORE INTO blocks(number,hash,parent_hash,timestamp,tx_count,indexed_at) VALUES (?,?,?,?,?,?)");
  const insTx = db.prepare("INSERT OR IGNORE INTO txs(hash,block_number,tx_index,from_addr,to_addr,status,value_wei) VALUES (?,?,?,?,?,NULL,?)");
  const upCreation = db.prepare(`INSERT INTO contracts(address, origin, creator, creation_tx, creation_block, creation_status,
      first_seen_block, updated_at) VALUES (@address, 'indexer', @creator, @tx, @block, 'confirmed', @block, @now)
    ON CONFLICT(address) DO UPDATE SET
      origin = CASE WHEN contracts.origin = 'seed_explorer' THEN 'both' ELSE contracts.origin END,
      creator = excluded.creator, creation_tx = excluded.creation_tx, creation_block = excluded.creation_block,
      creation_status = 'confirmed', first_seen_block = COALESCE(contracts.first_seen_block, excluded.first_seen_block),
      updated_at = excluded.updated_at`);
  return db.transaction(() => {
    const gap = db.prepare("SELECT from_block, to_block FROM gaps WHERE id = ?").get(gapId) as { from_block: number; to_block: number } | undefined;
    if (!gap || data.blocks.length !== gap.to_block - gap.from_block + 1 || data.blocks[0]!.number !== gap.from_block) return false;
    const hashAt = db.prepare("SELECT hash FROM blocks WHERE number = ?").pluck();
    const parentAt = db.prepare("SELECT parent_hash FROM blocks WHERE number = ?").pluck();
    let prev = hashAt.get(gap.from_block - 1) as string | undefined;
    for (const b of data.blocks) {
      if (prev !== undefined && b.parentHash !== prev) return false;
      prev = b.hash;
    }
    const nextParent = parentAt.get(gap.to_block + 1) as string | undefined;
    if (nextParent !== undefined && nextParent !== prev) return false;
    const touched: string[] = [];
    for (const b of data.blocks) {
      insBlock.run(b.number, b.hash, b.parentHash, b.timestamp, b.txs.length, o.now);
      for (const t of b.txs) { insTx.run(t.hash, b.number, t.index, t.from, t.to, t.value); if (t.to) touched.push(t.to); }
    }
    for (const c of data.creations) {
      upCreation.run({ address: c.address, creator: c.creator, tx: c.txHash, block: c.block, now: o.now });
      db.prepare("UPDATE txs SET created_contract = ? WHERE hash = ?").run(c.address, c.txHash);
      touched.push(c.address);
    }
    db.prepare("DELETE FROM gaps WHERE id = ?").run(gapId);
    recountGaps(db);
    recompute(db, touched, windowStartOf(db), o.now);
    return true;
  })();
}
