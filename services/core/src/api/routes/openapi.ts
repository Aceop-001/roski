import type { FastifyInstance } from "fastify";
import { z } from "zod";
import * as S from "@roski/shared";

/** /api/v1/openapi.json generated from the shared Zod schemas (§10). */
export function buildOpenApi() {
  const schema = (s: z.ZodType) => z.toJSONSchema(s, { io: "output", unrepresentable: "any" });
  const components = { Meta: S.Meta, ApiError: S.ApiErrorBody, ContractListItem: S.ContractListItem, ContractProfile: S.ContractProfile,
    Tx: S.Tx, Resolve: S.Resolve, Check: S.Check, Stats: S.Stats, Health: S.Health,
    DirectoryItem: S.DirectoryItem, Summary: S.Summary, Builder: S.Builder, Atlas: S.Atlas,
    Endorsements: S.Endorsements, LeaderboardRow: S.LeaderboardRow };
  const env = (data: object) => ({ type: "object", required: ["data", "meta", "error"], properties: {
    data: data, meta: { $ref: "#/components/schemas/Meta" }, error: { anyOf: [{ $ref: "#/components/schemas/ApiError" }, { type: "null" }] } } });
  const ref = (n: string) => ({ $ref: `#/components/schemas/${n}` });
  const json = (s: object, description = "OK") => ({ description, content: { "application/json": { schema: s } } });
  const errors = { 400: json(env({ type: "null" }), "invalid_address | invalid_cursor | invalid_query"), 429: json(env({ type: "null" }), "rate_limited"),
                   503: json(env({ type: "null" }), "indexer_unavailable") };
  const addr = { name: "address", in: "path", required: true, schema: { type: "string", pattern: "^0x[0-9a-fA-F]{40}$" } };
  const q = (name: string, s: object) => ({ name, in: "query", required: false, schema: s });
  return {
    openapi: "3.1.0",
    info: { title: "Roski API", version: "v1", description: "Verifiable names and owners for QIE contracts. Counts are ours unless labelled explorer." },
    paths: {
      "/api/v1/contracts": { get: { summary: "List contracts (keyset cursor)", parameters: [q("q", { type: "string" }),
        q("verified", { enum: ["0", "1"] }), q("identity", { enum: ["claimed", "unclaimed", "revoked"] }),
        q("sort", { enum: ["activity", "recent", "name", "created"] }), q("limit", { type: "integer", minimum: 1, maximum: 100 }), q("cursor", { type: "string" })],
        responses: { 200: json(env({ type: "array", items: ref("ContractListItem") })), ...errors } } },
      "/api/v1/contracts/{address}": { get: { summary: "Contract profile", parameters: [addr],
        responses: { 200: json(env(ref("ContractProfile"))), 404: json(env({ type: "null" }), "not_found"), ...errors } } },
      "/api/v1/contracts/{address}/transactions": { get: { summary: "Incoming transactions in the indexed window", parameters: [addr,
        q("limit", { type: "integer", minimum: 1, maximum: 100 }), q("cursor", { type: "string" })],
        responses: { 200: json(env({ type: "array", items: ref("Tx") })), 404: json(env({ type: "null" }), "not_found"), ...errors } } },
      "/api/v1/resolve/{address}": { get: { summary: "Passport resolution — 200 with claimed:false when absent, never 404", parameters: [addr],
        responses: { 200: json(env(ref("Resolve"))), ...errors } } },
      "/api/v1/check/{address}": { get: { summary: "Verdict + look-alike warnings against live names (advice, never a block)", parameters: [addr],
        responses: { 200: json(env(ref("Check"))), ...errors } } },
      "/api/v1/badge/{address}.svg": { get: { summary: "SVG badge: name and tier (owner-verified | self-declared | unnamed); 200 for any address; .svg suffix optional", parameters: [addr],
        responses: { 200: { description: "SVG", content: { "image/svg+xml": { schema: { type: "string" } } } } } } },
      "/api/v1/summary": { get: { summary: "Known, named (tier 0-3), owner-verified and verified-source counts",
        responses: { 200: json(env(ref("Summary"))), ...errors } } },
      "/api/v1/directory": { get: { summary: "Directory: every contract with its name, tier and name source (keyset cursor)",
        parameters: [q("filter", { enum: ["all", "named", "verified", "endorsed"], default: "named" }), q("limit", { type: "integer", minimum: 1, maximum: 100 }),
          q("cursor", { type: "string" })],
        responses: { 200: json(env({ type: "array", items: ref("DirectoryItem") })), ...errors } } },
      "/api/v1/builder/{address}": { get: { summary: "Builder profile: counts and up to 30 contracts deployed by this address (200 with zeros when none)",
        parameters: [addr], responses: { 200: json(env(ref("Builder"))), ...errors } } },
      "/api/v1/endorsements/{address}": { get: { summary: "RoskiEndorse: active endorsements of a contract, weighted = endorsers with their own indexed registry activity (200 with zeros when none)",
        parameters: [addr], responses: { 200: json(env(ref("Endorsements"))), ...errors } } },
      "/api/v1/leaderboard": { get: { summary: "Contracts by weighted endorsements, then total endorsements",
        parameters: [q("limit", { type: "integer", minimum: 1, maximum: 100, default: 50 })],
        responses: { 200: json(env({ type: "array", items: ref("LeaderboardRow") })), ...errors } } },
      "/api/v1/atlas": { get: { summary: "Roski Atlas: every contract, every wallet that called or deployed one, and the call / deploy links",
        responses: { 200: json(env(ref("Atlas"))), ...errors } } },
      "/api/v1/stats": { get: { summary: "Indexer + registry stats", responses: { 200: json(env(ref("Stats"))) } } },
      "/api/v1/health": { get: { summary: "Health (no envelope)", responses: { 200: json(ref("Health")), 503: json(ref("Health"), "indexer > 500 blocks behind") } } },
      "/api/v1/openapi.json": { get: { summary: "This document", responses: { 200: { description: "OpenAPI 3.1" } } } },
    },
    components: { schemas: Object.fromEntries(Object.entries(components).map(([k, v]) => [k, schema(v)])) },
  };
}

export function openapiRoutes(app: FastifyInstance) {
  const doc = buildOpenApi();
  app.get("/api/v1/openapi.json", async (_req, reply) => reply.header("Cache-Control", "public, max-age=3600").send(doc));
}
