import { getContractAddress } from "viem";
import { RPC_BATCH_MAX, type Rpc } from "../rpc/client.js";

export type TxRow = { hash: string; index: number; from: string; to: string | null; value: string; nonce: number };
export type BlockRow = { number: number; hash: string; parentHash: string; timestamp: number; txs: TxRow[] };
export type Creation = { address: string; txHash: string; block: number; creator: string };
export type BatchData = { from: number; to: number; blocks: BlockRow[]; creations: Creation[] };

const hex = (n: number) => "0x" + n.toString(16);

/**
 * Fetch blocks [from..to] (at most 5 = one RPC batch, §9.1) with full txs, then derive creation addresses (§9.3)
 * and keep only those whose latest code is non-empty. Any RPC error, including eth_getCode, fails the whole batch.
 */
export async function fetchBatch(rpc: Pick<Rpc, "batch">, from: number, to: number): Promise<BatchData> {
  const count = to - from + 1;
  if (count < 1 || count > RPC_BATCH_MAX) throw new Error(`fetchBatch: at most ${RPC_BATCH_MAX} blocks, got ${count}`);
  const raw = await rpc.batch(Array.from({ length: count }, (_, i) =>
    ({ method: "eth_getBlockByNumber", params: [hex(from + i), true] })));   // hex string + JSON literal true (§2.2)

  const blocks: BlockRow[] = raw.map((b: any, i) => {
    if (!b) throw new Error(`fetchBatch: missing block ${from + i}`);
    const number = Number(b.number);
    if (number !== from + i) throw new Error(`fetchBatch: asked for ${from + i}, got ${number}`);
    return {
      number, hash: String(b.hash).toLowerCase(), parentHash: String(b.parentHash).toLowerCase(), timestamp: Number(b.timestamp),
      txs: (b.transactions ?? []).map((t: any, j: number): TxRow => ({
        hash: String(t.hash).toLowerCase(),
        index: t.transactionIndex != null ? Number(t.transactionIndex) : j,
        from: String(t.from).toLowerCase(),
        to: t.to ? String(t.to).toLowerCase() : null,
        value: BigInt(t.value ?? 0).toString(),
        nonce: Number(t.nonce),
      })),
    };
  });

  // §9.3: address = keccak256(rlp([sender, tx.nonce]))[12:]; the tx's own nonce, never the account's current one.
  const candidates: Creation[] = [];
  for (const b of blocks) for (const t of b.txs) if (t.to === null) {
    candidates.push({ address: getContractAddress({ from: t.from as `0x${string}`, nonce: BigInt(t.nonce) }).toLowerCase(),
                      txHash: t.hash, block: b.number, creator: t.from });
  }
  const creations: Creation[] = [];
  for (let i = 0; i < candidates.length; i += RPC_BATCH_MAX) {
    const chunk = candidates.slice(i, i + RPC_BATCH_MAX);
    const codes = await rpc.batch(chunk.map((c) => ({ method: "eth_getCode", params: [c.address, "latest"] })));
    chunk.forEach((c, j) => { const code = String(codes[j] ?? "0x"); if (code.length > 2 && !/^0x0*$/.test(code)) creations.push(c); });
  }
  return { from, to, blocks, creations };
}
