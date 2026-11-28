/** §10 error codes. Thrown by route handlers, rendered by the server's error handler inside the envelope. */
export type ErrorCode = "invalid_address" | "invalid_cursor" | "invalid_query" | "not_found" | "rate_limited" | "rpc_error" | "indexer_unavailable";

export class ApiError extends Error {
  constructor(public status: number, public code: ErrorCode, message: string, public retryable = false) { super(message); }
}

export const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
export function parseAddress(raw: string): string {
  if (!ADDRESS_RE.test(raw)) throw new ApiError(400, "invalid_address", `not a 20-byte hex address: ${raw.slice(0, 64)}`);
  return raw.toLowerCase();
}
