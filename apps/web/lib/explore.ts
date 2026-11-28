export type Sort = "activity" | "recent" | "name" | "created";
export type Identity = "claimed" | "unclaimed" | "revoked";
export type ExploreParams = { q?: string; verified?: "1"; identity?: Identity; sort: Sort; cursor?: string };

const SORTS: Sort[] = ["activity", "recent", "name", "created"];
const IDS: Identity[] = ["claimed", "unclaimed", "revoked"];
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Normalise Next searchParams: unknown values are dropped, not passed through to the API. */
export function exploreParams(sp: Record<string, string | string[] | undefined>): ExploreParams {
  const out: ExploreParams = { sort: "activity" };
  const q = one(sp.q)?.trim().slice(0, 80);
  if (q) out.q = q;
  if (one(sp.verified) === "1") out.verified = "1";
  const id = one(sp.identity) as Identity | undefined;
  if (id && IDS.includes(id)) out.identity = id;
  const s = one(sp.sort) as Sort | undefined;
  if (s && SORTS.includes(s)) out.sort = s;
  const c = one(sp.cursor);
  if (c) out.cursor = c;
  return out;
}

export function contractsQuery(p: ExploreParams, limit = 25) {
  const u = new URLSearchParams();
  if (p.q) u.set("q", p.q);
  if (p.verified) u.set("verified", p.verified);
  if (p.identity) u.set("identity", p.identity);
  u.set("sort", p.sort);
  u.set("limit", String(limit));
  if (p.cursor) u.set("cursor", p.cursor);
  return u.toString();
}

/** Link to /explore with one change applied. The cursor is dropped unless paging, so a new filter starts at page 1. */
export function exploreHref(cur: ExploreParams, change: Partial<ExploreParams>, o: { keepCursor?: boolean } = {}) {
  const next: Partial<ExploreParams> = { ...cur, ...change };
  if (!o.keepCursor) delete next.cursor;
  const u = new URLSearchParams();
  if (next.q) u.set("q", next.q);
  if (next.verified) u.set("verified", next.verified);
  if (next.identity) u.set("identity", next.identity);
  if (next.sort && next.sort !== "activity") u.set("sort", next.sort);
  if (o.keepCursor && next.cursor) u.set("cursor", next.cursor);
  const s = u.toString();
  return s ? `/explore?${s}` : "/explore";
}
