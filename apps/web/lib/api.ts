import "server-only";
import { z } from "zod";
import { envelope, ContractListItem, ContractProfile, Tx, Resolve, Stats, Check, Summary, DirectoryItem, Builder, Atlas, Endorsements, LeaderboardRow } from "@roski/shared";

// Bracket access: read at request time on the server instead of being inlined at build, so one build can serve
// mainnet and testnet deployments (D-016).
export const API_URL = (process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:4000/api/v1").replace(/\/$/, "");

/** D-020: server-only shared secret so visitor traffic rendered here is not rate-limited as one IP. Never NEXT_PUBLIC_. */
const internalHeaders = (): Record<string, string> => {
  const t = process.env["ROSKI_INTERNAL_TOKEN"];
  return t ? { "x-roski-internal": t } : {};
};

type Meta = z.infer<ReturnType<typeof envelope>>["meta"];
export type ApiResult<T> =
  | { ok: true; data: T; meta: Meta }
  | { ok: false; status: number; code: string; message: string; meta: Meta | null };

/**
 * Server-side fetch of one API route, validated against the shared Zod envelope. Never throws for HTTP or network
 * errors: pages render a designed degraded state instead (§11 rule 4).
 */
async function get<T extends z.ZodType>(path: string, schema: T, revalidate: number): Promise<ApiResult<z.infer<T>>> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { next: { revalidate }, signal: AbortSignal.timeout(8000), headers: internalHeaders() });
  } catch (e) {
    return { ok: false, status: 0, code: "unreachable", message: `API unreachable (${(e as Error).message})`, meta: null };
  }
  let body: unknown;
  try { body = await res.json(); } catch { return { ok: false, status: res.status, code: "bad_response", message: "API returned non-JSON", meta: null }; }
  const parsed = envelope(schema).safeParse(body);
  if (!parsed.success) return { ok: false, status: res.status, code: "bad_response", message: "API response did not match the v1 schema", meta: null };
  const env = parsed.data as { data: z.infer<T> | null; meta: Meta; error: { code: string; message: string } | null };
  if (env.error || env.data === null) return { ok: false, status: res.status, code: env.error?.code ?? "empty", message: env.error?.message ?? "no data", meta: env.meta };
  return { ok: true, data: env.data as z.infer<T>, meta: env.meta };
}

/** Raw OpenAPI document (not enveloped). */
async function openapi(): Promise<{ ok: true; doc: unknown } | { ok: false; message: string }> {
  try {
    const r = await fetch(`${API_URL}/openapi.json`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000), headers: internalHeaders() });
    if (!r.ok) return { ok: false, message: `HTTP ${r.status}` };
    return { ok: true, doc: await r.json() };
  } catch (e) { return { ok: false, message: (e as Error).message }; }
}

export const api = {
  openapi,
  stats: () => get("/stats", Stats, 10),
  contracts: (query: string) => get(`/contracts?${query}`, z.array(ContractListItem), 30),
  contract: (a: string) => get(`/contracts/${a}`, ContractProfile, 30),
  transactions: (a: string, limit = 10) => get(`/contracts/${a}/transactions?limit=${limit}`, z.array(Tx), 30),
  resolve: (a: string) => get(`/resolve/${a}`, Resolve, 0),
  check: (a: string) => get(`/check/${a}`, Check, 0),
  summary: () => get("/summary", Summary, 10),
  atlas: () => get("/atlas", Atlas, 60),
  builder: (a: string) => get(`/builder/${a.toLowerCase()}`, Builder, 60),
  directory: (query: string) => get(`/directory?${query}`, z.array(DirectoryItem), 30),
  endorsements: (a: string) => get(`/endorsements/${a.toLowerCase()}`, Endorsements, 0),
  leaderboard: (limit = 50) => get(`/leaderboard?limit=${limit}`, z.array(LeaderboardRow), 30),
};
