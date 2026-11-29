// @roski/sdk — typed client for the Roski REST API v1 (§12). Responses are validated against @roski/shared.
import { z } from "zod";
import { envelope, ContractListItem, ContractProfile, Resolve, type ListQuery } from "@roski/shared";

export const DEFAULT_API_URL = "https://roski-core-production.up.railway.app/api/v1";
export type { ContractListItem, ContractProfile, Resolve } from "@roski/shared";

/** code: an API error code (§10) such as `not_found`, or `transport` / `invalid_address` raised by the SDK itself. */
export class RoskiError extends Error {
  constructor(public code: string, message: string, public status = 0, public retryable = false) { super(message); this.name = "RoskiError"; }
}

export type Options = { apiUrl?: string; fetch?: typeof fetch; timeoutMs?: number };

/** ROSKI_API_URL is read at call time, so a process can change it without re-importing. */
const base = (o?: Options) => (o?.apiUrl ?? process.env.ROSKI_API_URL ?? DEFAULT_API_URL).replace(/\/+$/, "");

function addr(a: string): string {
  if (!/^0x[0-9a-fA-F]{40}$/.test(a)) throw new RoskiError("invalid_address", `not a 20-byte hex address: ${a.slice(0, 64)}`);
  return a.toLowerCase();
}

async function call<T extends z.ZodType>(path: string, schema: T, o?: Options): Promise<{ data: z.infer<T>; cursor: string | null }> {
  const doFetch = o?.fetch ?? fetch;
  let res: Response;
  try {
    res = await doFetch(base(o) + path, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(o?.timeoutMs ?? 10_000) });
  } catch (e) {
    throw new RoskiError("transport", `cannot reach ${base(o)}: ${(e as Error).message}`, 0, true);
  }
  let body: unknown;
  try { body = await res.json(); } catch { throw new RoskiError("transport", `non-JSON response (HTTP ${res.status})`, res.status, true); }
  const parsed = envelope(schema).safeParse(body);
  if (!parsed.success) throw new RoskiError("transport", `response does not match API v1 (HTTP ${res.status})`, res.status);
  const env = parsed.data as unknown as { data: z.infer<T> | null; meta: { cursor: string | null }; error: { code: string; message: string; retryable: boolean } | null };
  if (env.error) throw new RoskiError(env.error.code, env.error.message, res.status, env.error.retryable);
  if (env.data === null) throw new RoskiError("transport", `empty response (HTTP ${res.status})`, res.status);
  return { data: env.data, cursor: env.meta.cursor };
}

/** Passport resolution. Never throws not_found: an unclaimed address resolves with `claimed: false`. */
export async function resolve(address: string, o?: Options) {
  return (await call(`/resolve/${addr(address)}`, Resolve, o)).data;
}

/** Full registry profile. Throws RoskiError `not_found` when the contract is not in the registry. */
export async function getContract(address: string, o?: Options) {
  return (await call(`/contracts/${addr(address)}`, ContractProfile, o)).data;
}

export type ListParams = { q?: string; verified?: boolean; identity?: ListQuery["identity"]; sort?: ListQuery["sort"]; limit?: number; cursor?: string };

/** One page of the registry. Pass the returned cursor to get the next page (keyset; never offsets). */
export async function listContracts(p: ListParams = {}, o?: Options) {
  const u = new URLSearchParams();
  if (p.q) u.set("q", p.q);
  if (p.verified !== undefined) u.set("verified", p.verified ? "1" : "0");
  if (p.identity) u.set("identity", p.identity);
  u.set("sort", p.sort ?? "activity");
  u.set("limit", String(p.limit ?? 25));
  if (p.cursor) u.set("cursor", p.cursor);
  const r = await call(`/contracts?${u}`, z.array(ContractListItem), o);
  return { items: r.data, cursor: r.cursor };
}

/** SVG badge URL for READMEs: claimed | revoked | unclaimed. No request is made. */
export function badgeUrl(address: string, o?: Options) {
  return `${base(o)}/badge/${addr(address)}.svg`;
}
