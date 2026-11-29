import { describe, it, expect, afterEach } from "vitest";
import { resolve, getContract, listContracts, badgeUrl, RoskiError, DEFAULT_API_URL } from "../src/index.js";

const meta = { source: "indexer", indexed_block: 1, indexed_at: null, stale: false, partial: false, schema: "v1", cursor: null };
const A = "0x" + "a".repeat(40);
const resolveData = { address: A, claimed: true, revoked: false, owner: "0x" + "e".repeat(40), name: "alpha", name_hash: "0x" + "1".repeat(64),
  attested: true, owner_verified: true, claimed_at: 1_800_000_000, token_id: BigInt(A).toString() };

function fakeFetch(handler: (url: string) => { status: number; body: unknown } | Error) {
  const urls: string[] = [];
  const f = (async (u: any) => {
    urls.push(String(u));
    const r = handler(String(u));
    if (r instanceof Error) throw r;
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
  return Object.assign(f, { urls });
}
afterEach(() => { delete process.env.ROSKI_API_URL; });

describe("@roski/sdk (§12)", () => {
  it("defaults to the live Roski API and honours ROSKI_API_URL at call time", async () => {
    expect(DEFAULT_API_URL).toBe("https://roski-core-production.up.railway.app/api/v1");
    const f = fakeFetch(() => ({ status: 200, body: { data: resolveData, meta, error: null } }));
    await resolve(A, { fetch: f });
    process.env.ROSKI_API_URL = "http://localhost:4000/api/v1/";
    await resolve(A.toUpperCase().replace("0X", "0x"), { fetch: f });
    expect(f.urls).toEqual([`https://roski-core-production.up.railway.app/api/v1/resolve/${A}`, `http://localhost:4000/api/v1/resolve/${A}`]);
  });

  it("resolve returns the validated passport answer", async () => {
    const r = await resolve(A, { fetch: fakeFetch(() => ({ status: 200, body: { data: resolveData, meta, error: null } })) });
    expect(r).toEqual(resolveData);
  });

  it("getContract maps API 404 to RoskiError not_found", async () => {
    const f = fakeFetch(() => ({ status: 404, body: { data: null, meta, error: { code: "not_found", message: "no contract", retryable: false } } }));
    const e = await getContract(A, { fetch: f }).catch((x) => x);
    expect(e).toBeInstanceOf(RoskiError);
    expect(e).toMatchObject({ code: "not_found", status: 404, retryable: false });
  });

  it("network failure and malformed bodies are RoskiError transport", async () => {
    const down = await resolve(A, { fetch: fakeFetch(() => new TypeError("fetch failed")) }).catch((x) => x);
    expect(down).toMatchObject({ code: "transport", status: 0 });
    const junk = await resolve(A, { fetch: fakeFetch(() => ({ status: 200, body: { hello: "world" } })) }).catch((x) => x);
    expect(junk).toMatchObject({ code: "transport" });
  });

  it("invalid address is rejected locally without a request", async () => {
    const f = fakeFetch(() => ({ status: 200, body: {} }));
    await expect(resolve("0x123", { fetch: f })).rejects.toMatchObject({ code: "invalid_address" });
    expect(f.urls).toEqual([]);
  });

  it("listContracts builds the query and returns items + cursor", async () => {
    const item = { address: A, name: "alpha", is_verified: true, identity_status: "claimed", ownership_verified: true, tx_count_indexed: 3,
      tx_count_explorer: 9, last_active_block: 5, last_active_at: 6, origin: "both" };
    const f = fakeFetch(() => ({ status: 200, body: { data: [item], meta: { ...meta, cursor: "c2" }, error: null } }));
    const r = await listContracts({ verified: true, limit: 10, sort: "name", q: "al" }, { fetch: f });
    expect(r).toEqual({ items: [{ ...item, tier: null, tier_source: null }], cursor: "c2" });   // older API: directory fields default to null
    expect(f.urls[0]).toBe("https://roski-core-production.up.railway.app/api/v1/contracts?q=al&verified=1&sort=name&limit=10");
  });

  it("badgeUrl is a pure URL builder", () => {
    expect(badgeUrl(A)).toBe(`https://roski-core-production.up.railway.app/api/v1/badge/${A}.svg`);
    expect(() => badgeUrl("nope")).toThrow(RoskiError);
  });
});
