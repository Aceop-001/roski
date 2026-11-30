import type { FastifyInstance } from "fastify";
import { Endorsements, LeaderboardQuery, LeaderboardRow } from "@roski/shared";
import { ApiError, parseAddress } from "../errors.js";
import { meta, memo, type ApiDeps } from "../context.js";

/** RoskiEndorse, read from the index. Every response is parsed against its shared Zod schema before it is sent. */
export function endorseRoutes(app: FastifyInstance, deps: ApiDeps) {
  const { db } = deps;
  const m30 = memo<any>(30_000);
  const endorsers = db.prepare(`SELECT endorser AS address, weighted, block, tx, at FROM v_endorsement_weighted
    WHERE target = ? AND active = 1 ORDER BY weighted DESC, block ASC, log_index ASC LIMIT 500`);
  const counts = db.prepare("SELECT endorsements, endorsements_weighted FROM v_endorse_counts WHERE address = ?");
  const board = db.prepare(`SELECT v.address, v.directory_name, v.tier, v.tier_source, e.endorsements, e.endorsements_weighted,
      e.last_endorsed_at, b.timestamp AS last_active_at
    FROM v_endorse_counts e JOIN v_contract_full v ON v.address = e.address LEFT JOIN blocks b ON b.number = v.last_seen_block
    ORDER BY e.endorsements_weighted DESC, e.endorsements DESC, e.last_endorsed_at DESC, v.address ASC LIMIT ?`);

  app.get<{ Params: { address: string } }>("/api/v1/endorsements/:address", async (req) => {
    const a = parseAddress(req.params.address);
    const c = counts.get(a) as any;
    const data = Endorsements.parse({ address: a, count: c?.endorsements ?? 0, weighted: c?.endorsements_weighted ?? 0,
      endorsers: (endorsers.all(a) as any[]).map((r) => ({ ...r, weighted: r.weighted === 1 })) });
    return { data, meta: meta(db), error: null };
  });

  app.get("/api/v1/leaderboard", async (req) => {
    const parsed = LeaderboardQuery.safeParse(req.query);
    if (!parsed.success) throw new ApiError(400, "invalid_query", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
    const data = m30(req.url, () => (board.all(parsed.data.limit) as any[]).map((r, i) => LeaderboardRow.parse({
      rank: i + 1, address: r.address, name: r.directory_name ?? null, tier: r.tier ?? null, tier_source: r.tier_source ?? null,
      endorsements: r.endorsements, endorsements_weighted: r.endorsements_weighted ?? 0,
      last_endorsed_at: r.last_endorsed_at ?? null, last_active_at: r.last_active_at ?? null,
    })));
    return { data, meta: meta(db), error: null };
  });
}
