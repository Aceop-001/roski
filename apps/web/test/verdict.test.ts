import { describe, it, expect } from "vitest";
import { verdictOf, SAFETY_NOTE } from "../lib/verdict";
import { fmtQie, explorerTx, explorerAddress, isAddress } from "../lib/format";

const base = { address: "0x" + "1".repeat(40), name_hash: null, attested: false, owner_verified: false, claimed_at: null, token_id: "1" };
const OWNER = "0x" + "e".repeat(40);

describe("verdictOf (§11 /check)", () => {
  it("found: claimed passport names the owner and the name", () => {
    const v = verdictOf({ ...base, claimed: true, revoked: false, owner: OWNER, name: "alpha", owner_verified: true });
    expect(v).toMatchObject({ kind: "found", tone: "accent", title: "Passport found" });
    expect(v.summary).toContain("alpha");
    expect(v.summary).toContain("0xeeee…eeee");
    expect(v.summary).toMatch(/owner\(\) matched/);
  });
  it("found but self-declared says so instead of implying control", () => {
    const v = verdictOf({ ...base, claimed: true, revoked: false, owner: OWNER, name: "alpha", owner_verified: false });
    expect(v.summary).toMatch(/self-declared/);
  });
  it("revoked: shows the last holder, danger tone", () => {
    const v = verdictOf({ ...base, claimed: false, revoked: true, owner: OWNER, name: null });
    expect(v).toMatchObject({ kind: "revoked", tone: "danger", title: "Passport revoked" });
    expect(v.summary).toContain("0xeeee…eeee");
  });
  it("none: never says 'unverified' (§11 rule 2)", () => {
    const v = verdictOf({ ...base, claimed: false, revoked: false, owner: null, name: null });
    expect(v).toMatchObject({ kind: "none", tone: "muted", title: "No passport" });
    expect(JSON.stringify(v)).not.toMatch(/unverified/i);
  });
  it("the safety note is verbatim from §11 rule 3", () => {
    expect(SAFETY_NOTE).toBe("Verified source code means the source was published. It does not mean the owner controls this contract or that it is safe.");
  });
});

describe("format helpers for /p", () => {
  it("fmtQie converts wei exactly, trimming zeros", () => {
    expect(fmtQie("0")).toBe("0 QIE");
    expect(fmtQie("1000000000000000000")).toBe("1 QIE");
    expect(fmtQie("1500000000000000000")).toBe("1.5 QIE");
    expect(fmtQie("1000")).toBe("0.000000000000001 QIE");
    expect(fmtQie("123456789000000000000000")).toBe("123,456.789 QIE");
  });
  it("explorer links and address validation", () => {
    expect(explorerTx("0xab", "https://mainnet.qie.digital")).toBe("https://mainnet.qie.digital/tx/0xab");
    expect(explorerAddress("0xcd", "https://testnet.qie.digital/")).toBe("https://testnet.qie.digital/address/0xcd");
    expect(isAddress("0x" + "A".repeat(40))).toBe(true);
    expect(isAddress("0x123")).toBe(false);
  });
});
