import { ApiError } from "./errors.js";

/** §10: cursor = base64url of {"k": <sort key>, "i": <tie-breaker>}; opaque to clients. Keyset only, never offset. */
export type Cursor = { k: string | number; i: string };

export const encodeCursor = (c: Cursor) => Buffer.from(JSON.stringify(c)).toString("base64url");

export function decodeCursor(raw: string | undefined, keyType: "number" | "string"): Cursor | null {
  if (raw === undefined || raw === "") return null;
  let c: any;
  try { c = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")); } catch { c = null; }
  if (!c || typeof c !== "object" || typeof c.i !== "string" || typeof c.k !== keyType || (keyType === "number" && !Number.isFinite(c.k)))
    throw new ApiError(400, "invalid_cursor", "cursor is not one this API issued for this sort");
  return { k: c.k, i: c.i };
}
