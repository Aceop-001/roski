import { describe, it, expect } from "vitest";
import { shortAddr, fmtInt, relTime, identityBadge, sourceBadge, fmtBlocks } from "../lib/format";
import { exploreParams, contractsQuery, exploreHref } from "../lib/explore";

describe("format", () => {
  it("shortAddr keeps 0x + 4 … 4", () => {
    expect(shortAddr("0x19129053e9c379798c377c12c29feb006178e0ae")).toBe("0x1912…e0ae");
  });
  it("fmtInt uses thousands separators and renders null as an em dash (never 0)", () => {
    expect(fmtInt(13932)).toBe("13,932");
    expect(fmtInt(0)).toBe("0");
    expect(fmtInt(null)).toBe("—");
  });
  it("fmtBlocks pluralises", () => {
    expect(fmtBlocks(1)).toBe("1 block");
    expect(fmtBlocks(0)).toBe("0 blocks");
    expect(fmtBlocks(1500)).toBe("1,500 blocks");
    expect(fmtBlocks(null)).toBe("—");
  });
  it("relTime", () => {
    const now = 1_800_000_000;
    expect(relTime(now - 2, now)).toBe("just now");
    expect(relTime(now - 20, now)).toBe("20 s ago");
    expect(relTime(now - 180, now)).toBe("3 min ago");
    expect(relTime(now - 7200, now)).toBe("2 h ago");
    expect(relTime(now - 3 * 86400, now)).toBe("3 d ago");
    expect(relTime(null, now)).toBe("—");
  });
  it("identity and source are different axes; an unclaimed contract is never called 'unverified' (§11 rule 2)", () => {
    expect(identityBadge("claimed")).toEqual({ label: "passport", tone: "accent" });
    expect(identityBadge("unclaimed")).toEqual({ label: "no passport", tone: "muted" });
    expect(identityBadge("revoked")).toEqual({ label: "revoked", tone: "danger" });
    expect(sourceBadge(true)).toEqual({ label: "source published", tone: "ok" });
    expect(sourceBadge(false)).toEqual({ label: "source not published", tone: "muted" });
    for (const s of ["claimed", "unclaimed", "revoked"] as const) expect(identityBadge(s).label).not.toMatch(/unverified/i);
  });
});

describe("explore params", () => {
  it("keeps only valid values and defaults sort to activity", () => {
    expect(exploreParams({ q: "  oracle ", verified: "1", identity: "claimed", sort: "name", cursor: "abc" }))
      .toEqual({ q: "oracle", verified: "1", identity: "claimed", sort: "name", cursor: "abc" });
    expect(exploreParams({ verified: "yes", identity: "owned", sort: "random", q: "" })).toEqual({ sort: "activity" });
    expect(exploreParams({ q: ["a", "b"] })).toEqual({ q: "a", sort: "activity" });
  });
  it("contractsQuery builds the API query (limit 25) without empty keys", () => {
    expect(contractsQuery({ sort: "activity" })).toBe("sort=activity&limit=25");
    expect(contractsQuery({ q: "0xab", verified: "1", sort: "recent", cursor: "c1" })).toBe("q=0xab&verified=1&sort=recent&limit=25&cursor=c1");
  });
  it("exploreHref changes one filter and always drops the cursor (no stale page)", () => {
    const cur = { q: "x", identity: "claimed" as const, sort: "name" as const, cursor: "c9" };
    expect(exploreHref(cur, { sort: "recent" })).toBe("/explore?q=x&identity=claimed&sort=recent");
    expect(exploreHref(cur, { identity: undefined })).toBe("/explore?q=x&sort=name");
    expect(exploreHref({ sort: "activity" }, {})).toBe("/explore");
    expect(exploreHref(cur, { cursor: "c10" }, { keepCursor: true })).toBe("/explore?q=x&identity=claimed&sort=name&cursor=c10");
  });
});
