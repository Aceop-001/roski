import type { FastifyInstance } from "fastify";
import { decodeFunctionResult, encodeFunctionData, keccak256, parseAbi, toBytes } from "viem";
import { parseAddress } from "../errors.js";
import { meta, type ApiDeps } from "../context.js";

export const PASSPORT_VIEW_ABI = parseAbi([
  "function resolve(address) view returns (bool claimed, address owner, bytes32 nameHash, bool attested, bool ownerVerified, uint64 claimedAt, bool revoked)",
  "function nameOf(address) view returns (string)",
]);
const ZERO = "0x0000000000000000000000000000000000000000";
const ZERO32 = "0x" + "0".repeat(64);

/** Cached passport row (or absence) in the /resolve shape. */
export function resolveFromDb(deps: ApiDeps, address: string) {
  const r = deps.db.prepare("SELECT * FROM passports WHERE address = ?").get(address) as any;
  const revoked = !!r && r.revoked_at !== null;
  return {
    address, claimed: !!r && !revoked, revoked, owner: r?.owner ?? null,
    name: r && !revoked ? r.name : null,
    name_hash: r && !revoked && r.name ? keccak256(toBytes(r.name)) : null,
    attested: !!r && r.attested === 1, owner_verified: !!r && !revoked && r.owner_verified === 1,
    claimed_at: r?.claimed_at ?? null, token_id: BigInt(address).toString(),
  };
}

async function resolveFromChain(deps: ApiDeps, address: string) {
  const call = (data: string) => ({ method: "eth_call", params: [{ to: deps.passport, data }, "latest"] });
  const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error("eth_call timeout")), deps.resolveTimeoutMs ?? 5000));
  const [res, nm] = (await Promise.race([deps.rpc!.batch([
    call(encodeFunctionData({ abi: PASSPORT_VIEW_ABI, functionName: "resolve", args: [address as `0x${string}`] })),
    call(encodeFunctionData({ abi: PASSPORT_VIEW_ABI, functionName: "nameOf", args: [address as `0x${string}`] })),
  ]), timeout])) as string[];
  const [claimed, owner, nameHash, attested, ownerVerified, claimedAt, revoked] =
    decodeFunctionResult({ abi: PASSPORT_VIEW_ABI, functionName: "resolve", data: res as `0x${string}` });
  const name = decodeFunctionResult({ abi: PASSPORT_VIEW_ABI, functionName: "nameOf", data: nm as `0x${string}` });
  const ownerLc = owner.toLowerCase();
  return {
    address, claimed, revoked, owner: ownerLc === ZERO ? null : ownerLc, name: name === "" ? null : name,
    name_hash: nameHash === ZERO32 ? null : nameHash, attested, owner_verified: ownerVerified,
    claimed_at: claimedAt === 0n ? null : Number(claimedAt), token_id: BigInt(address).toString(),
  };
}

export function resolveRoutes(app: FastifyInstance, deps: ApiDeps) {
  app.get<{ Params: { address: string } }>("/api/v1/resolve/:address", async (req, reply) => {
    const address = parseAddress(req.params.address);
    reply.header("Cache-Control", "no-store");                        // §10: never cached
    if (!deps.passport || !deps.rpc) return { data: resolveFromDb(deps, address), meta: meta(deps.db, { source: "indexer" }), error: null };
    try {
      return { data: await resolveFromChain(deps, address), meta: meta(deps.db, { source: "chain" }), error: null };
    } catch (e) {
      req.log.warn({ err: (e as Error).message }, "resolve: live eth_call failed, serving cached passport row");
      return { data: resolveFromDb(deps, address), meta: meta(deps.db, { source: "cache", stale: true }), error: null };
    }
  });
}
