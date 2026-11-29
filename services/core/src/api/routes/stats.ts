import type { FastifyInstance } from "fastify";
import { meta, memo, syncState, type ApiDeps } from "../context.js";

export function statsRoutes(app: FastifyInstance, deps: ApiDeps) {
  const { db } = deps, m10 = memo<unknown>(10_000);
  app.get("/api/v1/stats", async () => {
    const data = m10("stats", () => {
      const { raw, num } = syncState(db);
      const one = (sql: string) => db.prepare(sql).pluck().get() as number;
      const head = num("head_block"), through = num("indexed_through"), ws = num("window_start_block");
      const lastSync = db.prepare("SELECT max(indexed_at) FROM blocks").pluck().get() as number | null;
      return {
        head_block: head, indexed_through: through, lag_blocks: head !== null && through !== null ? head - through : null,
        window_start_block: ws, window_blocks: ws !== null && through !== null ? through - ws + 1 : null,
        window_hours: deps.windowHours, chain_id: num("chain_id"),
        contracts_total: one("SELECT count(*) FROM contracts"),                         // always COUNT(*) of our table (§8)
        contracts_verified: one("SELECT count(*) FROM contracts WHERE is_verified = 1"),
        contracts_with_passport: one("SELECT count(*) FROM passports WHERE revoked_at IS NULL"),
        seed_status: raw.seed_status ?? "pending", seed_contract_count: num("seed_contract_count"),
        seed_completed_at: num("seed_completed_at"), gaps: Number(raw.gaps ?? 0), reorgs_24h: Number(raw.reorgs_24h ?? 0),
        rpc_p95_ms: num("rpc_p95_ms"), last_sync: lastSync === null ? null : new Date(lastSync * 1000).toISOString(),
      };
    });
    return { data, meta: meta(db), error: null };
  });

  app.get("/api/v1/health", async (_req, reply) => {
    const { num } = syncState(db);
    const head = num("head_block"), through = num("indexed_through");
    const lag = head !== null && through !== null ? head - through : null;
    const ok = lag !== null && lag <= 500;
    return reply.code(ok ? 200 : 503).send({ status: ok ? "ok" : "degraded", lag_blocks: lag });   // no envelope (§10)
  });
}
