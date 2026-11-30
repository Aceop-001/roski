import type Database from "better-sqlite3";
import { decodeEventLog, encodeEventTopics, parseAbi } from "viem";
import { RPC_BATCH_MAX, type Rpc } from "../rpc/client.js";

/** Events exactly as emitted by RoskiEndorse.sol. */
export const ENDORSE_EVENTS = parseAbi([
  "event Endorsed(address indexed target, address indexed endorser, uint256 newCount)",
  "event EndorsementRevoked(address indexed target, address indexed endorser, uint256 newCount)",
]);
const TOPICS = ENDORSE_EVENTS.map((e) => encodeEventTopics({ abi: [e], eventName: e.name } as any)[0] as string);
const hex = (n: number) => "0x" + n.toString(16);
/** QIE's RPC rejects eth_getLogs spans over 10,000 blocks ("maximum [from, to] blocks distance: 10000"), measured 2026-11-30. */
export const ENDORSE_LOG_CHUNK = 10_000;

/**
 * Same pattern as syncDirectory, within QIE's getLogs limits: one address and ONE topic per call (so two calls per
 * chunk), chunks of ENDORSE_LOG_CHUNK blocks. Both event kinds are merged, sorted by (block, logIndex), and applied with the
 * cursor in one transaction, so each event is applied exactly once.
 */
export async function syncEndorse(db: Database.Database, rpc: Pick<Rpc, "batch" | "call">,
    o: { endorse: string; deployBlock: number; confirmations: number; now?: () => number }) {
  const endorse = o.endorse.toLowerCase(), now = o.now ?? (() => Math.floor(Date.now() / 1000));
  const set = db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
  set.run("endorse_address", endorse);   // read by v_endorsement_weighted: calls to RoskiEndorse itself don't weight
  const cursor = db.prepare("SELECT value FROM sync_state WHERE key='endorse_cursor_block'").pluck().get() as string | undefined;
  const to = Number(await rpc.call("eth_blockNumber", [])) - o.confirmations;
  let from = cursor !== undefined ? Number(cursor) + 1 : o.deployBlock, applied = 0;

  const upsert = db.prepare(`INSERT INTO endorsements(target,endorser,active,block,log_index,tx,at,active_wallet)
      VALUES (@target,@endorser,@active,@block,@logIndex,@tx,@at,@wallet)
    ON CONFLICT(target,endorser) DO UPDATE SET active=excluded.active, block=excluded.block, log_index=excluded.log_index,
      tx=excluded.tx, at=excluded.at, active_wallet=max(endorsements.active_wallet, excluded.active_wallet)`);
  const register = db.prepare(`INSERT INTO contracts(address, name_source, origin, updated_at) VALUES (?, 'none', 'indexer', ?)
    ON CONFLICT(address) DO NOTHING`);
  const hasActivity = db.prepare(`SELECT EXISTS (SELECT 1 FROM txs t JOIN contracts c ON c.address = coalesce(t.to_addr, t.created_contract)
      WHERE t.from_addr = ? AND coalesce(t.to_addr, '') <> ?)`).pluck();

  while (from <= to) {
    const chunkTo = Math.min(to, from + ENDORSE_LOG_CHUNK - 1);
    const logs: any[] = [];
    for (const topic of TOPICS)
      logs.push(...((await rpc.call<any[]>("eth_getLogs", [{ address: endorse, topics: [topic], fromBlock: hex(from), toBlock: hex(chunkTo) }])) ?? []));
    const events = logs
      .filter((l) => String(l.address).toLowerCase() === endorse)
      .map((l) => ({ block: Number(l.blockNumber), logIndex: Number(l.logIndex), tx: String(l.transactionHash).toLowerCase(),
        ...decodeEventLog({ abi: ENDORSE_EVENTS, topics: l.topics, data: l.data }) }))
      .sort((a, b) => a.block - b.block || a.logIndex - b.logIndex);

    const blocks = [...new Set(events.map((e) => e.block))];
    const tsOf = new Map<number, number>();
    for (let i = 0; i < blocks.length; i += RPC_BATCH_MAX) {
      const part = blocks.slice(i, i + RPC_BATCH_MAX);
      const res = await rpc.batch(part.map((n) => ({ method: "eth_getBlockByNumber", params: [hex(n), false] })));
      part.forEach((n, j) => {
        const b: any = res[j];
        if (!b) throw new Error(`endorse: missing block ${n}`);
        tsOf.set(n, Number(b.timestamp));
      });
    }

    db.transaction(() => {
      for (const e of events) {
        const a: any = e.args, target = String(a.target).toLowerCase(), endorser = String(a.endorser).toLowerCase();
        register.run(target, now());
        upsert.run({ target, endorser, active: e.eventName === "Endorsed" ? 1 : 0, block: e.block, logIndex: e.logIndex, tx: e.tx,
          at: tsOf.get(e.block)!, wallet: hasActivity.get(endorser, endorse) ? 1 : 0 });
        applied++;
      }
      set.run("endorse_cursor_block", String(chunkTo));
    })();
    from = chunkTo + 1;
  }
  return { applied, cursor: to };
}
