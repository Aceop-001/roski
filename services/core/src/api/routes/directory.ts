import type { FastifyInstance } from "fastify";
import { DirectoryItem, DirectoryQuery, Summary } from "@roski/shared";
import { ApiError } from "../errors.js";
import { decodeCursor, encodeCursor } from "../cursor.js";
import { meta, memo, syncState, type ApiDeps } from "../context.js";

const FILTERS = { all: "1 = 1", named: "tier IS NOT NULL", verified: "tier >= 2" } as const;
const ENDORSED_MAX = 100;   // endorsed contracts are few: one page, ranked, no cursor

export const directoryItem = (r: any) => ({
  address: r.address, name: r.directory_name ?? null, tier: r.tier ?? null, tier_source: r.tier_source ?? null,
  proposer: r.tier_source === "proposal" ? r.proposal_proposer : null, creator: r.creator ?? null, is_verified: r.is_verified === 1,
  tx_count_indexed: r.tx_count_indexed, last_active_at: r.last_active_at ?? null,
  endorsements: r.endorsements ?? 0, endorsements_weighted: r.endorsements_weighted ?? 0,
});

export function directoryRoutes(app: FastifyInstance, deps: ApiDeps) {
  const { db } = deps;
  const m30 = memo<any>(30_000);
  const requireIndexer = () => {
    if (syncState(db).num("indexed_through") === null)
      throw new ApiError(503, "indexer_unavailable", "the indexer has not committed a block yet", true);
  };

  /** Three numbers, three meanings: every contract we know, those with a name at tier 0-3, and owner-verified passports. */
  app.get("/api/v1/summary", async () => {
    requireIndexer();
    const data = m30("summary", () => db.prepare(`SELECT count(*) AS known,
        count(tier) AS named,
        sum(CASE WHEN identity_status = 'claimed' AND owner_verified = 1 THEN 1 ELSE 0 END) AS owner_verified,
        sum(is_verified) AS verified_source,
        (SELECT count(*) FROM endorsements WHERE active = 1) AS endorsements_total,
        (SELECT count(DISTINCT endorser) FROM endorsements WHERE active = 1) AS endorsers_distinct FROM v_contract_full`).get());
    return { data: Summary.parse({ known: data.known, named: data.named, owner_verified: data.owner_verified ?? 0, verified_source: data.verified_source ?? 0,
        endorsements_total: data.endorsements_total, endorsers_distinct: data.endorsers_distinct }),
      meta: meta(db), error: null };
  });

  app.get("/api/v1/directory", async (req) => {
    requireIndexer();
    const parsed = DirectoryQuery.safeParse(req.query);
    if (!parsed.success) throw new ApiError(400, "invalid_query", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
    const q = parsed.data;
    if (q.filter === "endorsed") {
      // ranked like the leaderboard: weighted endorsements, then total, then most recent endorsement
      const data = m30(req.url, () => (db.prepare(`SELECT v.*, b.timestamp AS last_active_at, e.endorsements, e.endorsements_weighted
          FROM v_endorse_counts e JOIN v_contract_full v ON v.address = e.address LEFT JOIN blocks b ON b.number = v.last_seen_block
          ORDER BY e.endorsements_weighted DESC, e.endorsements DESC, e.last_endorsed_at DESC, v.address ASC LIMIT ?`)
        .all(Math.min(q.limit, ENDORSED_MAX)) as any[]).map((r) => DirectoryItem.parse(directoryItem(r))));
      return { data, meta: meta(db, { cursor: null }), error: null };
    }
    const filter = q.filter, cur = decodeCursor(q.cursor, "number");   // narrowed: "endorsed" returned above
    const out = m30(req.url, () => {
      const rows = db.prepare(`SELECT v.*, b.timestamp AS last_active_at, e.endorsements, e.endorsements_weighted FROM v_contract_full v
          LEFT JOIN blocks b ON b.number = v.last_seen_block LEFT JOIN v_endorse_counts e ON e.address = v.address
        WHERE ${FILTERS[filter]} ${cur ? "AND (v.tx_count_indexed < @k OR (v.tx_count_indexed = @k AND v.address > @i))" : ""}
        ORDER BY v.tx_count_indexed DESC, v.address ASC LIMIT @limit`).all({ k: cur?.k, i: cur?.i, limit: q.limit + 1 }) as any[];
      const page = rows.slice(0, q.limit), last = page.at(-1);
      return { data: page.map((r) => DirectoryItem.parse(directoryItem(r))), cursor: rows.length > q.limit && last ? encodeCursor({ k: last.tx_count_indexed, i: last.address }) : null };
    });
    return { data: out.data, meta: meta(db, { cursor: out.cursor }), error: null };
  });
}
