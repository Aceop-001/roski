import type { FastifyInstance } from "fastify";
import { ApiError, parseAddress } from "../errors.js";
import { resolveFromDb } from "./resolve.js";
import type { ApiDeps } from "../context.js";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

/** Shields-style SVG with three states (§10). All text is escaped even though passport names are [a-z0-9-]. */
export function badgeSvg(state: "claimed" | "revoked" | "unclaimed", name: string | null) {
  const right = state === "claimed" && name ? `claimed · ${name}` : state;
  const color = state === "claimed" ? "#2f9e44" : state === "revoked" ? "#c92a2a" : "#868e96";
  const lw = 46, rw = Math.max(64, Math.round(right.length * 6.6 + 14)), w = lw + rw;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="roski: ${esc(right)}">` +
    `<title>roski: ${esc(right)}</title><rect width="${lw}" height="20" fill="#24292f"/>` +
    `<rect x="${lw}" width="${rw}" height="20" fill="${color}"/>` +
    `<g fill="#fff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle">` +
    `<text x="${lw / 2}" y="14">roski</text><text x="${lw + rw / 2}" y="14">${esc(right)}</text></g></svg>`;
}

export function badgeRoutes(app: FastifyInstance, deps: ApiDeps) {
  app.get<{ Params: { file: string } }>("/api/v1/badge/:file", async (req, reply) => {
    const m = /^(.+)\.svg$/.exec(req.params.file);
    if (!m) throw new ApiError(400, "invalid_address", "expected /badge/<address>.svg");
    const r = resolveFromDb(deps, parseAddress(m[1]));
    reply.header("Content-Type", "image/svg+xml; charset=utf-8").header("Cache-Control", "public, max-age=60, s-maxage=300");
    return reply.send(badgeSvg(r.claimed ? "claimed" : r.revoked ? "revoked" : "unclaimed", r.name));
  });
}
