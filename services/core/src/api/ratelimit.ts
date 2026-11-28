import { isIP } from "node:net";
import { timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { ApiError } from "./errors.js";

/**
 * §10: 60 req/min/IP, burst 20 — a token bucket (capacity 20, refill 1 token/s). Keyed on req.ip, which with
 * trustProxy: 1 is the address the one trusted hop appended; falls back to the socket address if req.ip is not an IP.
 */
export function tokenBucket(o: { capacity?: number; perMinute?: number; now?: () => number; internalToken?: string | null } = {}) {
  const capacity = o.capacity ?? 20, rate = (o.perMinute ?? 60) / 60_000, now = o.now ?? Date.now;
  const buckets = new Map<string, { tokens: number; at: number }>();
  const secret = o.internalToken ? Buffer.from(o.internalToken) : null;
  /** D-020: the web app renders server-side, so all visitors arrive from its IP; it proves itself with a shared secret. */
  const isInternal = (req: FastifyRequest) => {
    const h = req.headers["x-roski-internal"];
    if (!secret || typeof h !== "string") return false;
    const got = Buffer.from(h);
    return got.length === secret.length && timingSafeEqual(got, secret);
  };
  return async function onRequest(req: FastifyRequest, reply: FastifyReply) {
    if (isInternal(req)) return;
    const key = req.ip && isIP(req.ip) ? req.ip : (req.socket.remoteAddress ?? "unknown");
    const t = now();
    const b = buckets.get(key) ?? { tokens: capacity, at: t };
    b.tokens = Math.min(capacity, b.tokens + (t - b.at) * rate); b.at = t;
    reply.header("X-RateLimit-Limit", String(o.perMinute ?? 60));
    if (b.tokens < 1) {
      buckets.set(key, b);
      reply.header("Retry-After", String(Math.max(1, Math.ceil((1 - b.tokens) / rate / 1000))));
      reply.header("X-RateLimit-Remaining", "0");
      throw new ApiError(429, "rate_limited", "rate limit: 60 requests/min per IP, burst 20", true);
    }
    b.tokens -= 1; buckets.set(key, b);
    reply.header("X-RateLimit-Remaining", String(Math.floor(b.tokens)));
    if (buckets.size > 50_000) for (const [k, v] of buckets) if (t - v.at > 120_000) buckets.delete(k);
  };
}
