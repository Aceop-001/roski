import { describe, it, expect } from "vitest";
import { run } from "../src/run.js";

const meta = { source: "chain", indexed_block: 1, indexed_at: null, stale: false, partial: false, schema: "v1", cursor: null };
const A = "0x" + "a".repeat(40), OWNER = "0x" + "e".repeat(40);
const passport = (o: object) => ({ address: A, claimed: true, revoked: false, owner: OWNER, name: "alpha", name_hash: "0x" + "1".repeat(64),
  attested: true, owner_verified: true, claimed_at: 1_800_000_000, token_id: "1", ...o });

function io(handler: (url: string) => { status: number; body: unknown } | Error) {
  const out: string[] = [], err: string[] = [];
  const fetch = (async (u: any) => { const r = handler(String(u)); if (r instanceof Error) throw r;
    return new Response(JSON.stringify(r.body), { status: r.status }); }) as unknown as typeof globalThis.fetch;
  return { deps: { fetch, stdout: (s: string) => out.push(s), stderr: (s: string) => err.push(s) }, out, err };
}
const ok = (data: unknown, m = meta) => () => ({ status: 200, body: { data, meta: m, error: null } });

describe("roski CLI (§12) — exit 0 success, 1 not_found, 2 transport/usage", () => {
  it("resolve prints name, owner, attested and exits 0", async () => {
    const t = io(ok(passport({})));
    expect(await run(["resolve", A], t.deps)).toBe(0);
    const s = t.out.join("\n");
    expect(s).toMatch(/name\s+alpha/); expect(s).toMatch(new RegExp(`owner\\s+${OWNER}`)); expect(s).toMatch(/attested\s+yes/);
  });

  it("resolve exits 1 (not_found) when there is no live passport — unclaimed or revoked", async () => {
    const none = io(ok(passport({ claimed: false, owner: null, name: null, attested: false, owner_verified: false })));
    expect(await run(["resolve", A], none.deps)).toBe(1);
    expect(none.out.join("\n")).toMatch(/no passport/i);
    const rev = io(ok(passport({ claimed: false, revoked: true, name: null })));
    expect(await run(["resolve", A], rev.deps)).toBe(1);
    expect(rev.out.join("\n")).toMatch(/revoked.*last holder/is);
  });

  it("check prints one verdict + the safety note and exits 0 for all three", async () => {
    for (const [p, word] of [[passport({}), "Passport found"], [passport({ claimed: false, revoked: true, name: null }), "Passport revoked"],
                             [passport({ claimed: false, owner: null, name: null }), "No passport"]] as const) {
      const t = io(ok(p));
      expect(await run(["check", A], t.deps)).toBe(0);
      const s = t.out.join("\n");
      expect(s).toContain(word);
      expect(s).toContain("Verified source code means the source was published. It does not mean the owner controls this contract or that it is safe.");
      expect(s.toLowerCase()).not.toContain("unverified");
    }
  });

  it("list --verified --limit 10 sends the filter and prints one row per contract", async () => {
    const urls: string[] = [];
    const item = { address: A, name: "alpha", is_verified: true, identity_status: "claimed", ownership_verified: true, tx_count_indexed: 3,
      tx_count_explorer: 9, last_active_block: 5, last_active_at: 6, origin: "both" };
    const t = io((u) => { urls.push(u); return { status: 200, body: { data: [item, { ...item, address: "0x" + "b".repeat(40), name: null }], meta, error: null } }; });
    expect(await run(["list", "--verified", "--limit", "10"], t.deps)).toBe(0);
    expect(urls[0]).toMatch(/\/contracts\?verified=1&sort=activity&limit=10$/);
    expect(t.out.filter((l) => l.includes("0x")).length).toBe(2);
    expect(t.out.join("\n")).toContain("(unnamed)");
  });

  it("transport failure exits 2; invalid address exits 2 without a request; unknown command exits 2", async () => {
    expect(await run(["resolve", A], io(() => new TypeError("fetch failed")).deps)).toBe(2);
    let called = false;
    const t = io(() => { called = true; return { status: 200, body: {} }; });
    expect(await run(["resolve", "0x12"], t.deps)).toBe(2);
    expect(called).toBe(false);
    expect(t.err.join("\n")).toMatch(/invalid address/i);
    expect(await run(["frobnicate"], io(() => ({ status: 200, body: {} })).deps)).toBe(2);
  });

  it("API 404 maps to exit 1", async () => {
    const t = io(() => ({ status: 404, body: { data: null, meta, error: { code: "not_found", message: "no route", retryable: false } } }));
    expect(await run(["list"], t.deps)).toBe(1);
  });
});
