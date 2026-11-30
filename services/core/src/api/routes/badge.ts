import type { FastifyInstance } from "fastify";
import { ApiError, parseAddress } from "../errors.js";
import type { ApiDeps } from "../context.js";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

export type BadgeTier = "owner-verified" | "self-declared" | "unnamed";
const COLOR: Record<BadgeTier, string> = { "owner-verified": "#1F7A4D", "self-declared": "#94590A", unnamed: "#6B6B6B" };
const MAX_NAME = 22;

/** Names over 22 characters keep their first 21 and an ellipsis. */
export const truncateName = (n: string) => ([...n].length > MAX_NAME ? [...n].slice(0, MAX_NAME - 1).join("") + "…" : n);

/**
 * Flat two-tone chip, pure vector (sharp at any scale): "Roski" on a neutral left half, then "<name> · <tier>" (or
 * "unnamed") on the tier colour. No shadow, no gradient. Every user-derived string is escaped — proposal labels are free text.
 */
export function badgeSvg(tier: BadgeTier, name: string | null) {
  const right = tier !== "unnamed" && name ? `${truncateName(name)} · ${tier}` : "unnamed";
  const lw = 48, rw = Math.max(64, Math.round([...right].length * 6.6 + 16)), w = lw + rw;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" viewBox="0 0 ${w} 20" role="img" aria-label="Roski: ${esc(right)}">` +
    `<title>Roski: ${esc(right)}</title>` +
    `<rect width="${lw}" height="20" fill="#2B2B2B"/><rect x="${lw}" width="${rw}" height="20" fill="${COLOR[tier]}"/>` +
    `<g fill="#FFFFFF" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle">` +
    `<text x="${lw / 2}" y="14">Roski</text><text x="${lw + rw / 2}" y="14">${esc(right)}</text></g></svg>`;
}

export function badgeRoutes(app: FastifyInstance, deps: ApiDeps) {
  // directory tier (D-030): 2-3 owner-verified passport · 1 self-declared passport or self-proposal · otherwise unnamed
  const row = deps.db.prepare("SELECT tier, directory_name FROM v_contract_full WHERE address = ?");
  app.get<{ Params: { file: string } }>("/api/v1/badge/:file", async (req, reply) => {
    const m = /^(0x[0-9a-fA-F]{40})(\.svg)?$/.exec(req.params.file);
    if (!m) throw new ApiError(400, "invalid_address", "expected /badge/<address>.svg");
    const r = row.get(parseAddress(m[1]!)) as { tier: number | null; directory_name: string | null } | undefined;
    const tier: BadgeTier = r?.tier != null && r.tier >= 2 ? "owner-verified" : r?.tier === 1 ? "self-declared" : "unnamed";
    reply.header("Content-Type", "image/svg+xml; charset=utf-8").header("Cache-Control", "public, max-age=60, s-maxage=300");
    return reply.send(badgeSvg(tier, r?.directory_name ?? null));
  });
}
