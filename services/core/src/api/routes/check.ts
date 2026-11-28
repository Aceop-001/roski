import type { FastifyInstance } from "fastify";
import { parseAddress } from "../errors.js";
import { meta, memo, syncState, type ApiDeps } from "../context.js";
import { resolveFromDb } from "./resolve.js";
import { warningsFor } from "../../identity/similarity.js";

/** v3 P7: one verdict for an address plus impersonation warnings against live (unrevoked) names in SQLite. */
export function checkRoutes(app: FastifyInstance, deps: ApiDeps) {
  const { db } = deps, m2 = memo<object>(2_000);
  const live = db.prepare("SELECT address, name FROM passports WHERE revoked_at IS NULL AND name IS NOT NULL AND address != ?");
  app.get<{ Params: { address: string } }>("/api/v1/check/:address", async (req) => {
    const address = parseAddress(req.params.address);
    const data = m2(address, () => {
      const p = resolveFromDb(deps, address);
      const verdict = p.claimed ? "claimed" : p.revoked ? "revoked" : "none";
      return {
        address, verdict, name: p.name,
        attestation: !p.claimed ? "none" : p.owner_verified ? "owner-verified" : "self-declared",
        warnings: p.claimed && p.name ? warningsFor(p.name, live.all(address) as { address: string; name: string }[], address) : [],
      };
    });
    return { data: { ...data, indexed_block: syncState(db).num("indexed_through") }, meta: meta(db), error: null };   // block never memoised
  });
}
