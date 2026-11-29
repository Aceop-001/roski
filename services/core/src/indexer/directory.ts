import type Database from "better-sqlite3";
import { decodeEventLog, encodeEventTopics, parseAbi } from "viem";
import { RPC_BATCH_MAX, type Rpc } from "../rpc/client.js";
import { LOG_CHUNK } from "./passports.js";

/** Events exactly as emitted by RoskiDirectory.sol. */
export const DIRECTORY_EVENTS = parseAbi([
  "event NameProposed(address indexed target, address indexed proposer, string label)",
  "event ProposalWithdrawn(address indexed target, address indexed by)",
]);
const TOPICS = DIRECTORY_EVENTS.map((e) => encodeEventTopics({ abi: [e], eventName: e.name } as any)[0] as string);
const hex = (n: number) => "0x" + n.toString(16);

/**
 * Same pattern as syncPassports: chunks of getLogs from the committed cursor to head − confirmations, sorted by
 * (block, logIndex), applied together with the cursor in ONE transaction, so every event is applied exactly once.
 * A proposal for a contract not yet in the registry adds it (origin 'indexer', no name of its own).
 */
export async function syncDirectory(db: Database.Database, rpc: Pick<Rpc, "batch" | "call">,
    o: { directory: string; deployBlock: number; confirmations: number; now?: () => number }) {
  const directory = o.directory.toLowerCase(), now = o.now ?? (() => Math.floor(Date.now() / 1000));
  const set = db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
  const cursor = db.prepare("SELECT value FROM sync_state WHERE key='directory_cursor_block'").pluck().get() as string | undefined;
  const to = Number(await rpc.call("eth_blockNumber", [])) - o.confirmations;
  let from = cursor !== undefined ? Number(cursor) + 1 : o.deployBlock, applied = 0;

  const upsert = db.prepare(`INSERT INTO proposals(address,label,proposer,proposed_at,block) VALUES (?,?,?,?,?)
    ON CONFLICT(address) DO UPDATE SET label=excluded.label, proposer=excluded.proposer, proposed_at=excluded.proposed_at, block=excluded.block`);
  const remove = db.prepare("DELETE FROM proposals WHERE address = ?");
  const register = db.prepare(`INSERT INTO contracts(address, name_source, origin, updated_at) VALUES (?, 'none', 'indexer', ?)
    ON CONFLICT(address) DO NOTHING`);

  while (from <= to) {
    const chunkTo = Math.min(to, from + LOG_CHUNK - 1);
    const logs = (await rpc.call<any[]>("eth_getLogs", [{ address: directory, topics: [TOPICS], fromBlock: hex(from), toBlock: hex(chunkTo) }])) ?? [];
    const events = logs
      .filter((l) => String(l.address).toLowerCase() === directory)
      .map((l) => ({ block: Number(l.blockNumber), logIndex: Number(l.logIndex), ...decodeEventLog({ abi: DIRECTORY_EVENTS, topics: l.topics, data: l.data }) }))
      .sort((a, b) => a.block - b.block || a.logIndex - b.logIndex);

    const blocks = [...new Set(events.filter((e) => e.eventName === "NameProposed").map((e) => e.block))];
    const tsOf = new Map<number, number>();
    for (let i = 0; i < blocks.length; i += RPC_BATCH_MAX) {
      const part = blocks.slice(i, i + RPC_BATCH_MAX);
      const res = await rpc.batch(part.map((n) => ({ method: "eth_getBlockByNumber", params: [hex(n), false] })));
      part.forEach((n, j) => {
        const b: any = res[j];
        if (!b) throw new Error(`directory: missing block ${n}`);
        tsOf.set(n, Number(b.timestamp));
      });
    }

    db.transaction(() => {
      for (const e of events) {
        const a: any = e.args, target = String(a.target).toLowerCase();
        if (e.eventName === "NameProposed") {
          register.run(target, now());
          upsert.run(target, a.label, String(a.proposer).toLowerCase(), tsOf.get(e.block)!, e.block);
        } else remove.run(target);
        applied++;
      }
      set.run("directory_cursor_block", String(chunkTo));
    })();
    from = chunkTo + 1;
  }
  return { applied, cursor: to };
}
