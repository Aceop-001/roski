import "server-only";
import { readTransport } from "@/lib/rpc";
import { createPublicClient, defineChain, domainSeparator, parseAbi } from "viem";
import { ROSKI_ROLES } from "./contracts";

const ABI = parseAbi([
  "function eip712Domain() view returns (bytes1 fields, string name, string version, uint256 chainId, address verifyingContract, bytes32 salt, uint256[] extensions)",
  "function nonces(address) view returns (uint256)",
  "function locked(uint256) view returns (bool)",
  "function hasRole(bytes32, address) view returns (bool)",
  "function totalClaims() view returns (uint256)",
]);
const ADMIN = "0x0000000000000000000000000000000000000000000000000000000000000000" as const;

export type SecurityRead = {
  ok: true; block: bigint; passport: `0x${string}`; chainId: number;
  domain: { name: string; version: string; chainId: number; verifyingContract: string }; domainMatches: boolean; separator: string;
  latest: { address: `0x${string}`; name: string; owner: `0x${string}`; ownerVerified: boolean } | null;
  nonce: bigint | null; locked: boolean | null; deployerIsAdmin: boolean; ownerIsAdmin: boolean; totalClaims: bigint;
} | { ok: false; reason: string };

/**
 * Live security facts read straight from the passport contract on QIE mainnet (not from our API), each render.
 * Every external call is bounded by a timeout; a failure is reported, never papered over (v3 rule 3).
 */
export async function readSecurity(latest: { address: `0x${string}`; name: string; owner: `0x${string}`; ownerVerified: boolean } | null): Promise<SecurityRead> {
  const passport = process.env["NEXT_PUBLIC_PASSPORT_ADDRESS"] as `0x${string}` | undefined;
  const chainId = Number(process.env["NEXT_PUBLIC_CHAIN_ID"] ?? 1990);
  const rpc = process.env["NEXT_PUBLIC_RPC_URL"] ?? "https://rpc1mainnet.qie.digital";
  if (!passport) return { ok: false, reason: "no passport contract configured on this deployment" };
  const chain = defineChain({ id: chainId, name: "QIE", nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 }, rpcUrls: { default: { http: [rpc] } } });
  const c = createPublicClient({ chain, transport: readTransport(chainId, rpc, { timeout: 5000, retryCount: 1 }) });
  const read = <T,>(functionName: string, args: unknown[] = []) => c.readContract({ address: passport, abi: ABI, functionName: functionName as never, args: args as never }) as Promise<T>;
  try {
    const [block, dom, deployerIsAdmin, ownerIsAdmin, totalClaims, nonce, locked] = await Promise.all([
      c.getBlockNumber(),
      read<readonly [string, string, string, bigint, string, string, readonly bigint[]]>("eip712Domain"),
      read<boolean>("hasRole", [ADMIN, ROSKI_ROLES.deployer]),
      read<boolean>("hasRole", [ADMIN, ROSKI_ROLES.owner]),
      read<bigint>("totalClaims"),
      latest ? read<bigint>("nonces", [latest.owner]) : Promise.resolve(null),
      latest ? read<boolean>("locked", [BigInt(latest.address)]) : Promise.resolve(null),
    ]);
    const domain = { name: dom[1], version: dom[2], chainId: Number(dom[3]), verifyingContract: dom[4] };
    const expected = { name: "Roski", version: "1", chainId, verifyingContract: passport };
    const separator = domainSeparator({ domain: { ...domain, verifyingContract: domain.verifyingContract as `0x${string}` } });
    const domainMatches = separator === domainSeparator({ domain: expected });
    return { ok: true, block, passport, chainId, domain, domainMatches, separator, latest, nonce, locked, deployerIsAdmin, ownerIsAdmin, totalClaims };
  } catch (e) {
    return { ok: false, reason: `QIE RPC did not answer (${(e as Error).message.split("\n")[0]?.slice(0, 120)})` };
  }
}
