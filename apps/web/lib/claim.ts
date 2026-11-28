import { parseAbi } from "viem";

/** BuildPassport surface used by /claim (§6). Errors included so viem can decode reverts by name. */
export const PASSPORT_ABI = parseAbi([
  "function claim(address contractAddr, string name, bytes32 commitHash, uint256 deadline, bytes signature) returns (uint256)",
  "function nonces(address) view returns (uint256)",
  "function nameOwner(bytes32) view returns (uint256)",
  "function resolve(address) view returns (bool claimed, address owner, bytes32 nameHash, bool attested, bool ownerVerified, uint64 claimedAt, bool revoked)",
  "function paused() view returns (bool)",
  "error Expired()", "error InvalidName()", "error NameTaken()", "error BadSignature()", "error AlreadyClaimed()",
  "error AlreadyRevoked(address contractAddr)", "error Soulbound()", "error NotOwner()", "error ZeroAddress()", "error NotClaimed()",
  "error EnforcedPause()",
]);
export const OWNER_ABI = parseAbi(["function owner() view returns (address)"]);

/** §6.3 — the exact type string the contract hashes. */
export const CLAIM_TYPES = {
  Claim: [
    { name: "contractAddr", type: "address" },
    { name: "claimant", type: "address" },
    { name: "name", type: "string" },
    { name: "commitHash", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

export function claimTypedData(p: {
  chainId: number; passport: `0x${string}`; contractAddr: string; claimant: `0x${string}`;
  name: string; commitHash: `0x${string}`; nonce: bigint; deadline: bigint;
}) {
  return {
    domain: { name: "Roski", version: "1", chainId: p.chainId, verifyingContract: p.passport },
    types: CLAIM_TYPES,
    primaryType: "Claim" as const,
    message: { contractAddr: p.contractAddr as `0x${string}`, claimant: p.claimant, name: p.name,
               commitHash: p.commitHash, nonce: p.nonce, deadline: p.deadline },
  };
}

/** Mirrors BuildPassport._validateName so the user hears "no" before signing anything. */
export function validateName(name: string): string | null {
  const bytes = new TextEncoder().encode(name).length;
  if (bytes < 1 || bytes > 64) return "Names are 1–64 characters.";
  if (!/^[a-z0-9-]+$/.test(name)) return "Use lowercase letters, digits and hyphens only.";
  if (name.startsWith("-") || name.endsWith("-")) return "A name cannot start or end with a hyphen.";
  return null;
}

/** §6.4 step-5 gate + name availability, evaluated on the preview screen. */
export function previewBlocker(p: { resolve: { claimed: boolean; revoked: boolean; owner: string | null }; account: string; nameTaken: boolean }) {
  if (p.resolve.claimed) return "This contract already has a live passport. Only its holder can revoke it.";
  if (p.resolve.revoked && p.resolve.owner?.toLowerCase() !== p.account.toLowerCase())
    return "This passport was revoked; only the last holder can re-claim it.";
  if (p.nameTaken) return "That name is taken by another contract. Pick a different one.";
  return null;
}

const MESSAGES: Record<string, string> = {
  Expired: "The signature expired before the transaction landed. Sign again.",
  InvalidName: "The contract rejected the name: lowercase letters, digits and inner hyphens, 1–64 characters.",
  NameTaken: "Someone took that name between preview and transaction. Pick another.",
  BadSignature: "The signature did not match your wallet or was already used. Sign again from this page.",
  AlreadyClaimed: "This contract was claimed by someone else moments ago.",
  AlreadyRevoked: "This passport is revoked and you are not its last holder.",
  ZeroAddress: "The zero address cannot be claimed.",
  EnforcedPause: "Claims are paused on the passport contract right now.",
};
export const claimErrorMessage = (errorName: string) => MESSAGES[errorName] ?? `The transaction failed with an unexpected error (${errorName}).`;
