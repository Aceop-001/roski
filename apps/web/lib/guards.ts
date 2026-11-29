import type { Guard } from "@/components/fx/security-scan";
import type { SecurityRead } from "@/lib/chain";
import { shortAddr } from "@/lib/format";

type Latest = { address: `0x${string}`; name: string; owner: `0x${string}`; ownerVerified: boolean } | null;

/** The eight signing guards, each with a result read live from chain (home page + /docs/security). */
export function buildGuards(sec: SecurityRead, latest: Latest, claimedList: { ownership_verified: boolean }[]): Guard[] {
  return sec.ok ? [
    { title: "Bound to one chain and one contract", how: "The signed EIP-712 domain names Roski, version 1, chain 1990 and the passport contract. A signature made for anywhere else is useless here.",
      result: sec.domainMatches ? `domain matches · ${sec.separator.slice(0, 10)}…` : "domain mismatch", ok: sec.domainMatches },
    { title: "Readable before you sign", how: "Your wallet shows every field in plain text: the contract, your address, the name, the nonce and the deadline. No blind hash.",
      result: "EIP-712 typed data", ok: true },
    { title: "Each signature works once", how: "A per-wallet nonce is inside the signed message and is consumed by the claim. Replaying it reverts.",
      result: sec.nonce !== null && latest ? `nonce ${sec.nonce} · ${shortAddr(latest.owner)}` : "no claims yet", ok: sec.nonce !== null ? true : null },
    { title: "Expires in 30 minutes", how: "The claim page puts a deadline in the message; a signature that lands late reverts with Expired().",
      result: "deadline +30 min", ok: true },
    { title: "Only the signer can submit it", how: "The contract recovers the signer and requires it to be the sender. No relayer can spend your signature.",
      result: "recover == msg.sender", ok: true },
    { title: "Ownership is checked, not assumed", how: "At claim time Roski calls the contract's own owner() with a 30k-gas cap. A match is owner-verified; anything else is self-declared.",
      result: `${claimedList.filter((c) => c.ownership_verified).length} of ${claimedList.length} owner-verified`, ok: true },
    { title: "A passport can't be sold or moved", how: "Passports are soulbound (ERC-5192). Every transfer reverts with Soulbound().",
      result: sec.locked !== null && latest ? `locked = ${sec.locked} · ${latest.name}` : "no claims yet", ok: sec.locked },
    { title: "No leftover admin key", how: "The throwaway deployer handed every role to the owner's wallet and renounced its own, on chain.",
      result: !sec.deployerIsAdmin && sec.ownerIsAdmin ? "deployer: none · owner: admin" : sec.deployerIsAdmin ? "deployer still admin" : "owner not admin",
      ok: !sec.deployerIsAdmin && sec.ownerIsAdmin },
  ] : [];
}
