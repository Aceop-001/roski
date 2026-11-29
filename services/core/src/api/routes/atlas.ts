import type { FastifyInstance } from "fastify";
import { ApiError } from "../errors.js";
import { meta, memo, syncState, type ApiDeps } from "../context.js";

/**
 * Roski Atlas: the wallet ↔ contract graph we can actually observe.
 * Call links = top-level transactions from a wallet to a known contract inside the indexed window, one link per pair.
 * Deploy links = creator → contract, for every deployment our indexer saw. Nodes carry activity, never a score.
 */
export function atlasRoutes(app: FastifyInstance, deps: ApiDeps) {
  const { db } = deps;
  const m60 = memo<any>(60_000);

  app.get("/api/v1/atlas", async () => {
    const { num } = syncState(db);
    const ws = num("window_start_block"), through = num("indexed_through");
    if (ws === null || through === null) throw new ApiError(503, "indexer_unavailable", "the indexer has not committed a block yet", true);

    const data = m60(`atlas:${through}`, () => {
      const contracts = db.prepare(`SELECT address, directory_name, tier, tier_source, is_verified, tx_count_indexed FROM v_contract_full`).all() as any[];
      const calls = db.prepare(`SELECT t.from_addr AS source, t.to_addr AS target, count(*) AS count
          FROM txs t JOIN contracts c ON c.address = t.to_addr
          WHERE t.block_number >= ? AND t.from_addr IS NOT NULL
          GROUP BY t.from_addr, t.to_addr`).all(ws) as any[];
      const deploys = db.prepare(`SELECT creator AS source, address AS target FROM contracts WHERE creator IS NOT NULL`).all() as any[];

      const isContract = new Set(contracts.map((c) => c.address));
      const sent = new Map<string, number>(), deployed = new Map<string, number>();
      for (const l of calls) sent.set(l.source, (sent.get(l.source) ?? 0) + l.count);
      for (const l of deploys) deployed.set(l.source, (deployed.get(l.source) ?? 0) + 1);
      const wallets = [...new Set([...calls.map((l) => l.source), ...deploys.map((l) => l.source)])].filter((w) => !isContract.has(w)).sort();

      const nodes = [
        ...contracts.map((c) => ({ id: c.address, kind: "contract" as const, name: c.directory_name ?? null, tier: c.tier ?? null,
          tier_source: c.tier_source ?? null, verified: c.is_verified === 1, tx: c.tx_count_indexed, deployed: deployed.get(c.address) ?? 0 })),
        ...wallets.map((w) => ({ id: w, kind: "wallet" as const, name: null, tier: null, tier_source: null, verified: false,
          tx: sent.get(w) ?? 0, deployed: deployed.get(w) ?? 0 })),
      ];
      const links = [
        ...calls.map((l) => ({ source: l.source, target: l.target, kind: "call" as const, count: l.count })),
        ...deploys.map((l) => ({ source: l.source, target: l.target, kind: "deploy" as const, count: 1 })),
      ];
      return {
        nodes, links,
        window: { start_block: ws, end_block: through, hours: deps.windowHours },
        totals: { contracts: contracts.length, wallets: wallets.length, call_links: calls.length, deploy_links: deploys.length,
          calls: calls.reduce((s, l) => s + l.count, 0) },
      };
    });
    return { data, meta: meta(db), error: null };
  });
}
