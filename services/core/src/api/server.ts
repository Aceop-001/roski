import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import compress from "@fastify/compress";
import { ApiError } from "./errors.js";
import { meta, type ApiDeps } from "./context.js";
import { tokenBucket } from "./ratelimit.js";
import { contractRoutes } from "./routes/contracts.js";
import { directoryRoutes } from "./routes/directory.js";
import { builderRoutes } from "./routes/builder.js";
import { endorseRoutes } from "./routes/endorse.js";
import { atlasRoutes } from "./routes/atlas.js";
import { checkRoutes } from "./routes/check.js";
import { resolveRoutes } from "./routes/resolve.js";
import { badgeRoutes } from "./routes/badge.js";
import { statsRoutes } from "./routes/stats.js";
import { openapiRoutes } from "./routes/openapi.js";

export const CORS_ORIGINS: (string | RegExp)[] = ["https://roski.xyz", "https://www.roski.xyz", "http://localhost:3000",
  /^https:\/\/roski-.*\.vercel\.app$/];

/**
 * §10 intent of `trustProxy: 1`: trust only the hop nearest the socket (Railway's single edge proxy) and take the
 * address it appended. Fastify 5.12 turned numeric trustProxy into "trust nothing" (req.ip = socket = the proxy for
 * every visitor), so the hop is expressed as a function: index 0 is the socket peer. Never `true` (leftmost XFF is
 * caller-written). Assumes all traffic arrives through that one proxy (D-014).
 */
export const TRUST_ONE_HOP = (_addr: string, hop: number) => hop === 0;

export async function buildServer(deps: ApiDeps & { logger?: boolean }): Promise<FastifyInstance> {
  const app = Fastify({
    trustProxy: TRUST_ONE_HOP, // §10 "exactly one hop" — see D-014: numeric `1` fails closed in Fastify 5.12
    bodyLimit: 64 * 1024,     // §14.8
    logger: deps.logger ?? false,
  });
  await app.register(cors, { origin: CORS_ORIGINS, credentials: false, methods: ["GET", "HEAD", "OPTIONS"] });
  await app.register(compress);
  app.addHook("onRequest", tokenBucket({ internalToken: deps.internalToken ?? null }));

  app.setErrorHandler((err: unknown, req, reply) => {
    const sc = (err as { statusCode?: number }).statusCode;
    const e = err instanceof ApiError ? err
      : sc && sc < 500 ? new ApiError(sc, "invalid_query", (err as Error).message)
      : new ApiError(500, "rpc_error", "internal error", true);
    if (!(err instanceof ApiError)) req.log.error(err);
    const status = e.status === 500 ? 502 : e.status;
    reply.code(status).send({ data: null, meta: meta(deps.db), error: { code: e.code, message: e.message, retryable: e.retryable } });
  });
  app.setNotFoundHandler((req, reply) =>
    reply.code(404).send({ data: null, meta: meta(deps.db), error: { code: "not_found", message: `no route ${req.method} ${req.url}`, retryable: false } }));

  contractRoutes(app, deps);
  directoryRoutes(app, deps);
  builderRoutes(app, deps);
  endorseRoutes(app, deps);
  atlasRoutes(app, deps);
  resolveRoutes(app, deps);
  checkRoutes(app, deps);
  badgeRoutes(app, deps);
  statsRoutes(app, deps);
  openapiRoutes(app);
  return app;
}
