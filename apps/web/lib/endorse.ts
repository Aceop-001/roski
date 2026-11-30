import { parseAbi } from "viem";

/** RoskiEndorse on QIE mainnet (deployed 2026-11-29, block 12256147, source verified). */
export const MAINNET_ENDORSE = "0x2f5E5199F874356AD196226C4B96f1FFbd52A38b" as const;

export const ENDORSE_ABI = parseAbi([
  "function endorse(address target)",
  "function revoke(address target)",
  "function endorsementCount(address target) view returns (uint256)",
  "function hasEndorsed(address target, address endorser) view returns (bool)",
  "error AlreadyEndorsed()",
  "error NotEndorsed()",
  "error SelfEndorsement()",
]);

/** Plain-language reasons for RoskiEndorse's custom errors. */
export function endorseErrorMessage(name: string): string {
  switch (name) {
    case "AlreadyEndorsed": return "This wallet has already endorsed this contract.";
    case "NotEndorsed": return "This wallet has not endorsed this contract, so there is nothing to revoke.";
    case "SelfEndorsement": return "A contract cannot endorse itself.";
    default: return `The contract rejected the transaction (${name}).`;
  }
}
