import { describe, it, expect } from "vitest";
import { hashTypedData, recoverTypedDataAddress, keccak256, toBytes } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { validateName, claimTypedData, claimErrorMessage, CLAIM_TYPES, previewBlocker } from "../lib/claim";

describe("validateName mirrors BuildPassport._validateName (§6.4 step 3)", () => {
  it("accepts 1-64 of [a-z0-9-] without edge hyphens", () => {
    for (const ok of ["a", "a-0", "roski-app", "a".repeat(64)]) expect(validateName(ok)).toBeNull();
  });
  it("rejects with a reason", () => {
    expect(validateName("")).toMatch(/1–64/);
    expect(validateName("a".repeat(65))).toMatch(/1–64/);
    expect(validateName("-lead")).toMatch(/hyphen/);
    expect(validateName("trail-")).toMatch(/hyphen/);
    expect(validateName("Upper")).toMatch(/lowercase/);
    expect(validateName("dot.name")).toMatch(/lowercase/);
    expect(validateName("é")).toMatch(/lowercase/);          // multi-byte: rejected like the contract
  });
});

describe("claimTypedData (§6.3)", () => {
  const pk = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d" as const; // anvil #1 (public dev key)
  const acct = privateKeyToAccount(pk);
  const passport = "0x5FbDB2315678afecb367f032d93F642f64180aa3" as const;
  const td = claimTypedData({ chainId: 1990, passport, contractAddr: "0x" + "1".repeat(40), claimant: acct.address,
    name: "alpha", commitHash: ("0x" + "c".repeat(64)) as `0x${string}`, nonce: 3n, deadline: 1_800_000_000n });

  it("uses domain Roski/1/chainId/verifyingContract and the exact Claim type string", () => {
    expect(td.domain).toEqual({ name: "Roski", version: "1", chainId: 1990, verifyingContract: passport });
    expect(td.primaryType).toBe("Claim");
    expect(CLAIM_TYPES.Claim.map((f) => `${f.type} ${f.name}`).join(",")).toBe(
      "address contractAddr,address claimant,string name,bytes32 commitHash,uint256 nonce,uint256 deadline");
  });

  it("digest equals the contract's construction: keccak(CLAIM_TYPEHASH, addr, claimant, keccak(name), commit, nonce, deadline)", async () => {
    const digest = hashTypedData(td);
    const sig = await acct.signTypedData(td);
    expect(await recoverTypedDataAddress({ ...td, signature: sig })).toBe(acct.address);
    // independent recomputation, written the way BuildPassport does it (name hashed as bytes32)
    const { encodeAbiParameters, concat } = await import("viem");
    const typehash = keccak256(toBytes("Claim(address contractAddr,address claimant,string name,bytes32 commitHash,uint256 nonce,uint256 deadline)"));
    const structHash = keccak256(encodeAbiParameters(
      [{ type: "bytes32" }, { type: "address" }, { type: "address" }, { type: "bytes32" }, { type: "bytes32" }, { type: "uint256" }, { type: "uint256" }],
      [typehash, ("0x" + "1".repeat(40)) as `0x${string}`, acct.address, keccak256(toBytes("alpha")), ("0x" + "c".repeat(64)) as `0x${string}`, 3n, 1_800_000_000n]));
    const domainSep = keccak256(encodeAbiParameters(
      [{ type: "bytes32" }, { type: "bytes32" }, { type: "bytes32" }, { type: "uint256" }, { type: "address" }],
      [keccak256(toBytes("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)")), keccak256(toBytes("Roski")), keccak256(toBytes("1")), 1990n, passport]));
    expect(digest).toBe(keccak256(concat(["0x1901", domainSep, structHash])));
  });
});

describe("preview + errors", () => {
  const free = { claimed: false, revoked: false, owner: null as string | null };
  const me = "0x" + "a".repeat(40);
  it("previewBlocker mirrors the §6.4 step-5 gate and the name check", () => {
    expect(previewBlocker({ resolve: free, account: me, nameTaken: false })).toBeNull();
    expect(previewBlocker({ resolve: { claimed: true, revoked: false, owner: me }, account: me, nameTaken: false })).toMatch(/already has a live passport/);
    expect(previewBlocker({ resolve: { claimed: false, revoked: true, owner: "0x" + "b".repeat(40) }, account: me, nameTaken: false })).toMatch(/only the last holder/);
    expect(previewBlocker({ resolve: { claimed: false, revoked: true, owner: me }, account: me.toUpperCase().replace("0X", "0x"), nameTaken: false })).toBeNull();
    expect(previewBlocker({ resolve: free, account: me, nameTaken: true })).toMatch(/name is taken/);
  });
  it("maps every BuildPassport custom error to a sentence", () => {
    for (const e of ["Expired", "InvalidName", "NameTaken", "BadSignature", "AlreadyClaimed", "AlreadyRevoked", "ZeroAddress", "EnforcedPause"])
      expect(claimErrorMessage(e)).not.toMatch(/unexpected/i);
    expect(claimErrorMessage("Whatever")).toMatch(/unexpected/i);
  });
});
