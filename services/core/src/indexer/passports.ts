import type Database from "better-sqlite3";
import { decodeEventLog, encodeEventTopics, parseAbi } from "viem";
import { pathToFileURL } from "node:url";
import { RPC_BATCH_MAX, createRpc, type Rpc } from "../rpc/client.js";

/** §6.8 events, exactly as emitted by BuildPassport.sol. */
export const PASSPORT_EVENTS = parseAbi([
  "event Claimed(address indexed contractAddr, address indexed owner, string name, bytes32 commitHash, bool ownerVerified)",
  "event Revoked(address indexed contractAddr, address indexed by)",
  "event Attested(address indexed contractAddr, address indexed attestor, bool value)",
]);
export const LOG_CHUNK = 10_000;   // QIE rejects getLogs spans over 10,000 blocks ("maximum [from, to] blocks distance: 10000", 2026-11-30)
const TOPICS = PASSPORT_EVENTS.map((e) => encodeEventTopics({ abi: [e], eventName: e.name } as any)[0] as string);

const hex = (n: number) => "0x" + n.toString(16);
type Decoded = { block: number; logIndex: number; name: "Claimed" | "Revoked" | "Attested"; args: any };

/**
 * §9.5 passport sync. fromBlock = passport_cursor_block + 1 (first run: passport_deploy_block), toBlock = head − confirmations.
 * Per 50k chunk: fetch logs, sort by (blockNumber, logIndex) — gateway order is not trusted — apply, and advance the
 * cursor in the SAME transaction. An event applies only if its block is newer than the row's last_synced_block as it
 * was before this chunk, so any replay is a no-op.
 */
export async function syncPassports(db: Database.Database, rpc: Pick<Rpc, "batch" | "call">,
    o: { passport: string; deployBlock: number; confirmations: number; now?: () => number; log?: (m: string) => void }) {
  const passport = o.passport.toLowerCase(), log = o.log ?? (() => {});
  const set = db.prepare("INSERT INTO sync_state(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value");
  const get = (k: string) => db.prepare("SELECT value FROM sync_state WHERE key=?").pluck().get(k) as string | undefined;
  if (get("passport_deploy_block") === undefined) set.run("passport_deploy_block", String(o.deployBlock));
  const deploy = Number(get("passport_deploy_block"));

  const head = Number(await rpc.call("eth_blockNumber", []));
  const to = head - o.confirmations;
  const cursor = get("passport_cursor_block");
  let from = cursor !== undefined ? Number(cursor) + 1 : deploy;
  let applied = 0, inserted = 0;

  const rowStmt = db.prepare("SELECT * FROM passports WHERE address = ?");
  const upsert = db.prepare(`INSERT INTO passports(address, token_id, owner, name, attested, claimed_at, revoked_at,
      revocation_count, last_synced_block, owner_verified)
    VALUES (@address, @token_id, @owner, @name, @attested, @claimed_at, @revoked_at, @revocation_count, @last_synced_block, @owner_verified)
    ON CONFLICT(address) DO UPDATE SET owner=excluded.owner, name=excluded.name, attested=excluded.attested,
      claimed_at=excluded.claimed_at, revoked_at=excluded.revoked_at, revocation_count=excluded.revocation_count,
      last_synced_block=excluded.last_synced_block, owner_verified=excluded.owner_verified`);

  while (from <= to) {
    const chunkTo = Math.min(to, from + LOG_CHUNK - 1);
    const logs = (await rpc.call<any[]>("eth_getLogs", [{ address: passport, topics: [TOPICS], fromBlock: hex(from), toBlock: hex(chunkTo) }])) ?? [];
    const events: Decoded[] = logs
      .filter((l) => String(l.address).toLowerCase() === passport)
      .map((l) => {
        const d = decodeEventLog({ abi: PASSPORT_EVENTS, topics: l.topics, data: l.data });
        return { block: Number(l.blockNumber), logIndex: Number(l.logIndex), name: d.eventName, args: d.args } as Decoded;
      })
      .sort((a, b) => a.block - b.block || a.logIndex - b.logIndex);

    // block timestamps for Claimed/Revoked (claimed_at, revoked_at), ≤ 5 per RPC batch
    const needTs = [...new Set(events.filter((e) => e.name !== "Attested").map((e) => e.block))];
    const tsOf = new Map<number, number>();
    for (let i = 0; i < needTs.length; i += RPC_BATCH_MAX) {
      const part = needTs.slice(i, i + RPC_BATCH_MAX);
      const blocks = await rpc.batch(part.map((n) => ({ method: "eth_getBlockByNumber", params: [hex(n), false] })));
      part.forEach((n, j) => {
        const b: any = blocks[j];
        if (!b) throw new Error(`passports: missing block ${n}`);
        tsOf.set(n, Number(b.timestamp));
      });
    }

    db.transaction(() => {
      const before = new Map<string, number>();       // last_synced_block per address as of chunk start
      const cur = new Map<string, any>();
      for (const e of events) {
        const a = String(e.args.contractAddr).toLowerCase();
        if (!cur.has(a)) {
          const r = rowStmt.get(a) as any;
          cur.set(a, r ? { ...r } : null);
          before.set(a, r ? r.last_synced_block : -1);
        }
        if (e.block <= before.get(a)!) continue;       // already applied by an earlier run
        let r = cur.get(a);
        if (e.name === "Claimed") {
          const wasRevoked = r !== null && r.revoked_at !== null;
          if (r === null) inserted++;
          r = { address: a, token_id: BigInt(a).toString(), attested: 0, revocation_count: 0, ...(r ?? {}),
                owner: String(e.args.owner).toLowerCase(), name: e.args.name, claimed_at: tsOf.get(e.block)!,
                revoked_at: null, owner_verified: e.args.ownerVerified ? 1 : 0, last_synced_block: e.block };
          if (wasRevoked) r.revocation_count += 1;     // mirrors BuildPassport: revocationCount++ on re-claim
        } else if (e.name === "Revoked") {
          if (r === null) { log(`passports: Revoked for unknown ${a} at ${e.block}, skipped`); continue; }
          r = { ...r, revoked_at: tsOf.get(e.block)!, name: null, last_synced_block: e.block }; // owner kept (§9.5)
        } else {
          if (r === null) { log(`passports: Attested for unknown ${a} at ${e.block}, skipped`); continue; }
          r = { ...r, attested: e.args.value ? 1 : 0, last_synced_block: e.block };
        }
        cur.set(a, r); applied++;
      }
      for (const r of cur.values()) if (r) upsert.run(r);
      set.run("passport_cursor_block", String(chunkTo));
    })();
    from = chunkTo + 1;
  }
  return { applied, inserted, cursor: Number(get("passport_cursor_block") ?? from - 1), toBlock: to };
}

/** One-shot: `tsx src/indexer/passports.ts` — sync once against the configured chain and exit. */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { config } = await import("../config.js");
  const { openDb } = await import("../db/index.js");
  const { migrate } = await import("../db/migrate.js");
  if (!config.passportAddress || config.passportDeployBlock === null) throw new Error("set PASSPORT_ADDRESS and PASSPORT_DEPLOY_BLOCK");
  const rpc = createRpc(config.rpcUrl);
  const chainId = Number(await rpc.call("eth_chainId", []));
  if (chainId !== config.chainId) throw new Error(`passports: RPC chain id ${chainId}, expected ${config.chainId}`);
  const db = openDb(config.dbPath); migrate(db);
  const r = await syncPassports(db, rpc, { passport: config.passportAddress, deployBlock: config.passportDeployBlock,
    confirmations: config.confirmations, log: console.log });
  console.log(`passports: chain ${chainId}, applied ${r.applied} events, inserted ${r.inserted} rows, cursor ${r.cursor} (toBlock ${r.toBlock}), db ${config.dbPath}`);
  db.close();
}
