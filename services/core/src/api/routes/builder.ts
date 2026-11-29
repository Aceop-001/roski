import type { FastifyInstance } from "fastify";
import { parseAddress } from "../errors.js";
import { meta, type ApiDeps } from "../context.js";

export const BUILDER_CAP = 30;
type Tier = "owner_verified" | "self_declared" | "unnamed";

/** Passport-based: a live passport whose owner() matched → owner_verified; any other live passport → self_declared. */
const TIER_SQL = `CASE WHEN identity_status = 'claimed' AND ownership_verified = 1 THEN 'owner_verified'
                       WHEN identity_status = 'claimed' THEN 'self_declared' ELSE 'unnamed' END`;
const hex = (n: number) => "0x" + n.toString(16);

export function builderRoutes(app: FastifyInstance, deps: ApiDeps) {
  const { db } = deps;
  const blockTime = new Map<number, string>();   // block timestamps never change: cache forever

  /** One read of a block's timestamp from chain (we prune blocks older than the window); null if the RPC fails. */
  async function timeOf(block: number | null): Promise<string | null> {
    if (block === null || !deps.rpc) return null;
    const hit = blockTime.get(block);
    if (hit) return hit;
    try {
      const [b] = (await Promise.race([deps.rpc.batch([{ method: "eth_getBlockByNumber", params: [hex(block), false] }]),
        new Promise<never>((_, no) => setTimeout(() => no(new Error("timeout")), deps.resolveTimeoutMs ?? 5000))])) as any[];
      if (!b?.timestamp) return null;
      const iso = new Date(Number(b.timestamp) * 1000).toISOString().replace(".000Z", "Z");
      blockTime.set(block, iso);
      return iso;
    } catch { return null; }
  }

  const agg = db.prepare(`SELECT count(*) AS contracts_deployed, coalesce(sum(is_verified), 0) AS source_verified,
      count(tier) AS named, coalesce(sum(CASE WHEN identity_status = 'claimed' AND ownership_verified = 1 THEN 1 ELSE 0 END), 0) AS owner_verified,
      coalesce(sum(tx_count_indexed), 0) AS total_transactions, min(creation_block) AS first_seen_block,
      (SELECT passport_name FROM v_contract_full WHERE address = @a AND identity_status = 'claimed') AS display_name,
      (SELECT ${TIER_SQL} FROM v_contract_full WHERE address = @a) AS builder_tier
    FROM v_contract_full WHERE creator = @a`);
  const rows = db.prepare(`SELECT address, directory_name, is_verified, tx_count_indexed, ${TIER_SQL} AS tier
    FROM v_contract_full WHERE creator = @a ORDER BY tx_count_indexed DESC, address ASC LIMIT ${BUILDER_CAP + 1}`);

  app.get<{ Params: { address: string } }>("/api/v1/builder/:address", async (req) => {
    const a = parseAddress(req.params.address);
    const s = agg.get({ a }) as any, list = rows.all({ a }) as any[];
    const contracts = list.slice(0, BUILDER_CAP).map((r) => ({
      address: r.address, name: r.directory_name ?? null, tier: r.tier as Tier, source_verified: r.is_verified === 1,
      transactions: r.tx_count_indexed, href: `/p/${r.address}`,
    }));
    return {
      data: {
        address: a, display_name: s.display_name ?? null, builder_tier: (s.builder_tier ?? "unnamed") as Tier,
        first_seen_block: s.first_seen_block ?? null, first_seen: await timeOf(s.first_seen_block ?? null),
        contracts_deployed: s.contracts_deployed, source_verified: s.source_verified, named: s.named,
        owner_verified: s.owner_verified, total_transactions: s.total_transactions,
        contracts, truncated: list.length > BUILDER_CAP,
      },
      meta: meta(db), error: null,
    };
  });
}
