import type { FastifyInstance } from "fastify";
import { ListQuery } from "@roski/shared";
import { ApiError, parseAddress } from "../errors.js";
import { decodeCursor, encodeCursor } from "../cursor.js";
import { meta, memo, syncState, type ApiDeps } from "../context.js";

const NAME_EXPR = "CASE WHEN v.identity_status = 'claimed' THEN COALESCE(v.passport_name, v.display_name) ELSE v.display_name END";
const SORTS = {   // key expression, direction, key type
  activity: { key: "v.tx_count_indexed", dir: "DESC", type: "number" },
  recent:   { key: "COALESCE(v.last_seen_block, -1)", dir: "DESC", type: "number" },
  created:  { key: "COALESCE(v.creation_block, -1)", dir: "DESC", type: "number" },
  name:     { key: `COALESCE(lower(${NAME_EXPR}), char(1114111))`, dir: "ASC", type: "string" },   // unnamed last
} as const;

const listItem = (r: any) => ({
  address: r.address, name: r.api_name ?? null, is_verified: r.is_verified === 1, identity_status: r.identity_status,
  ownership_verified: r.ownership_verified === 1, tx_count_indexed: r.tx_count_indexed, tx_count_explorer: r.tx_count_explorer,
  last_active_block: r.last_seen_block, last_active_at: r.last_active_at ?? null, origin: r.origin,
  tier: r.tier ?? null, tier_source: r.tier_source ?? null,
});

function requireIndexer(deps: ApiDeps) {
  if (syncState(deps.db).num("indexed_through") === null)
    throw new ApiError(503, "indexer_unavailable", "the indexer has not committed a block yet", true);
}

export function contractRoutes(app: FastifyInstance, deps: ApiDeps) {
  const { db } = deps;
  const m30 = memo<any>(30_000);   // data only; meta is rebuilt per response

  app.get("/api/v1/contracts", async (req) => {
    requireIndexer(deps);
    const parsed = ListQuery.safeParse(req.query);
    if (!parsed.success) throw new ApiError(400, "invalid_query", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
    const q = parsed.data, s = SORTS[q.sort];
    const cur = decodeCursor(q.cursor, s.type);
    const out = m30(req.url, () => {
      const where: string[] = [], p: Record<string, unknown> = { limit: q.limit + 1 };
      if (q.q) {
        if (/^0x[0-9a-f]*$/i.test(q.q)) { where.push("address LIKE @prefix"); p.prefix = q.q.toLowerCase() + "%"; }
        else { where.push("lower(api_name) LIKE @like ESCAPE '\\'"); p.like = "%" + q.q.toLowerCase().replace(/[\\%_]/g, (c) => "\\" + c) + "%"; }
      }
      if (q.verified !== undefined) { where.push("is_verified = @verified"); p.verified = Number(q.verified); }
      if (q.identity) { where.push("identity_status = @identity"); p.identity = q.identity; }
      if (cur) {
        where.push(`(sk ${s.dir === "DESC" ? "<" : ">"} @k OR (sk = @k AND address > @i))`);
        p.k = cur.k; p.i = cur.i;
      }
      const rows = db.prepare(`SELECT * FROM (
          SELECT v.*, ${NAME_EXPR} AS api_name, b.timestamp AS last_active_at, ${s.key} AS sk
          FROM v_contract_full v LEFT JOIN blocks b ON b.number = v.last_seen_block)
        ${where.length ? "WHERE " + where.join(" AND ") : ""}
        ORDER BY sk ${s.dir}, address ASC LIMIT @limit`).all(p) as any[];
      const more = rows.length > q.limit, page = rows.slice(0, q.limit);
      const last = page.at(-1);
      return { data: page.map(listItem), cursor: more && last ? encodeCursor({ k: last.sk, i: last.address }) : null };
    });
    return { data: out.data, meta: meta(db, { cursor: out.cursor }), error: null };
  });

  app.get<{ Params: { address: string } }>("/api/v1/contracts/:address", async (req) => {
    requireIndexer(deps);
    const address = parseAddress(req.params.address);
    const data = m30("p:" + address, () => {
      const r = db.prepare(`SELECT v.*, ${NAME_EXPR} AS api_name, b.timestamp AS last_active_at
        FROM v_contract_full v LEFT JOIN blocks b ON b.number = v.last_seen_block WHERE v.address = ?`).get(address) as any;
      if (!r) return null;
      const { num } = syncState(db);
      const ws = num("window_start_block")!, through = num("indexed_through")!;
      const tsOf = (n: number) => db.prepare("SELECT timestamp FROM blocks WHERE number = ?").pluck().get(n) as number | undefined;
      const headTs = tsOf(through) ?? (db.prepare("SELECT max(timestamp) FROM blocks").pluck().get() as number | null);
      const wsTs = tsOf(ws);
      const count = (fromTs: number, toTs: number) => db.prepare(`SELECT count(*) FROM txs t JOIN blocks b ON b.number = t.block_number
        WHERE t.to_addr = ? AND b.timestamp >= ? AND b.timestamp < ? AND t.block_number >= ?`).pluck().get(address, fromTs, toTs, ws) as number;
      const last24 = headTs == null ? 0 : count(headTs - 86_400, headTs + 1);
      const prev24 = headTs == null ? 0 : count(headTs - 172_800, headTs - 86_400);
      const trendOk = headTs != null && wsTs != null && wsTs <= headTs - 172_800;   // both 24 h windows inside the index
      const tx72 = db.prepare("SELECT count(*) FROM txs WHERE to_addr = ? AND block_number >= ?").pluck().get(address, ws) as number;
      return {
        ...listItem(r),
        activity: { tx_count_indexed: r.tx_count_indexed, tx_count_24h: last24, tx_count_72h: tx72, last_active_at: r.last_active_at ?? null,
          trend: trendOk ? { direction: last24 > prev24 ? "up" : last24 < prev24 ? "down" : "flat", last_24h: last24, prev_24h: prev24 } : null,
          window_start_block: ws },
        identity: { status: r.identity_status, token_id: r.token_id ?? null, owner: r.passport_owner ?? null,
          name: r.identity_status === "claimed" ? r.passport_name : null, attested: r.attested === 1,
          ownership_verified: r.ownership_verified === 1, claimed_at: r.claimed_at ?? null, revoked_at: r.revoked_at ?? null,
          revocation_count: r.revocation_count ?? 0 },
        directory: { name: r.directory_name ?? null, proposer: r.tier_source === "proposal" ? r.proposal_proposer : null,
          proposal_block: r.tier_source === "proposal" ? r.proposal_block : null },
        provenance: { origin: r.origin, name_source: r.name_source, seeded_at: r.seeded_at, compiler_version: r.compiler_version,
          verified_at: r.verified_at, is_proxy: r.is_proxy === null ? null : r.is_proxy === 1, creator: r.creator,
          creation_tx: r.creation_tx, creation_block: r.creation_block, creation_status: r.creation_status, first_seen_block: r.first_seen_block },
      };
    });
    if (!data) throw new ApiError(404, "not_found", `no contract ${address} in the registry`);
    return { data, meta: meta(db), error: null };
  });

  app.get<{ Params: { address: string }; Querystring: { limit?: string; cursor?: string } }>("/api/v1/contracts/:address/transactions", async (req) => {
    requireIndexer(deps);
    const address = parseAddress(req.params.address);
    const limit = Number(req.query.limit ?? 25);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new ApiError(400, "invalid_query", "limit must be 1–100");
    const cur = decodeCursor(req.query.cursor, "number");
    if (cur && !/^\d+$/.test(cur.i)) throw new ApiError(400, "invalid_cursor", "cursor is not one this API issued");
    const out = m30(req.url, () => {
      if (!db.prepare("SELECT 1 FROM contracts WHERE address = ?").get(address)) return null;
      const rows = db.prepare(`SELECT t.*, b.timestamp FROM txs t LEFT JOIN blocks b ON b.number = t.block_number
        WHERE t.to_addr = @a ${cur ? "AND (t.block_number < @k OR (t.block_number = @k AND t.tx_index < @i))" : ""}
        ORDER BY t.block_number DESC, t.tx_index DESC LIMIT @limit`).all({ a: address, k: cur?.k, i: cur ? Number(cur.i) : 0, limit: limit + 1 }) as any[];
      const page = rows.slice(0, limit), last = page.at(-1);
      return {
        data: page.map((t) => ({ hash: t.hash, block_number: t.block_number, tx_index: t.tx_index, from: t.from_addr, to: t.to_addr,
          value_wei: t.value_wei, status: null, timestamp: t.timestamp ?? null,
          status_note: "receipt status not fetched: this gateway has no eth_getBlockReceipts (§2.2)" })),
        cursor: rows.length > limit && last ? encodeCursor({ k: last.block_number, i: String(last.tx_index) }) : null,
      };
    });
    if (!out) throw new ApiError(404, "not_found", `no contract ${address} in the registry`);
    return { data: out.data, meta: meta(db, { cursor: out.cursor }), error: null };
  });
}
