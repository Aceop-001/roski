// @roski/shared — Zod schemas + TS types shared by api/sdk/web (§3). The API's openapi.json is generated from these.
import { z } from "zod";

export const Address = z.string().regex(/^0x[0-9a-f]{40}$/, "lowercase 0x-prefixed 20-byte address");

export const Meta = z.object({
  source: z.enum(["indexer", "chain", "cache"]),
  indexed_block: z.number().int().nullable(),   // == sync_state.indexed_through at read time (§10)
  indexed_at: z.string().nullable(),            // ISO time that block was indexed
  stale: z.boolean(),                           // head − indexed_through > 500, or /resolve fell back to cache
  partial: z.boolean(),                         // gaps recorded, or seed not complete
  schema: z.literal("v1"),
  cursor: z.string().nullable(),
});
export type Meta = z.infer<typeof Meta>;

export const ErrorCode = z.enum(["invalid_address", "invalid_cursor", "invalid_query", "not_found", "rate_limited",
  "rpc_error", "indexer_unavailable"]);
export const ApiErrorBody = z.object({ code: ErrorCode, message: z.string(), retryable: z.boolean() });

export const envelope = <T extends z.ZodType>(data: T) =>
  z.object({ data: data.nullable(), meta: Meta, error: ApiErrorBody.nullable() });

export const IdentityStatus = z.enum(["unclaimed", "claimed", "revoked"]);

/** Directory tier, as RoskiDirectory.tierOf: 3 attested · 2 owner-verified · 1 self-declared or self-proposed ·
 *  0 proposed by someone else · null unnamed. */
export const Tier = z.number().int().min(0).max(3).nullable();
/** Where the directory name comes from. "derived" = the explorer's contract name, never a claim. */
export const TierSource = z.enum(["passport", "proposal", "derived"]).nullable();

export const ContractListItem = z.object({
  address: Address,
  name: z.string().nullable(),                  // passport name when claimed, else DB display_name (§10)
  is_verified: z.boolean(),
  identity_status: IdentityStatus,
  ownership_verified: z.boolean(),
  tx_count_indexed: z.number().int(),           // ours: txs in the indexed window
  tx_count_explorer: z.number().int().nullable(), // third-party lifetime count from the explorer
  last_active_block: z.number().int().nullable(),
  last_active_at: z.number().int().nullable(),  // unix s, from blocks; null when that block is pruned
  origin: z.enum(["seed_explorer", "indexer", "both"]),
  tier: Tier.default(null),                     // RoskiDirectory tier; null = unnamed (default: older API builds)
  tier_source: TierSource.default(null),
});
export type ContractListItem = z.infer<typeof ContractListItem>;

export const ContractProfile = ContractListItem.extend({
  activity: z.object({
    tx_count_indexed: z.number().int(),
    tx_count_24h: z.number().int(),
    tx_count_72h: z.number().int(),
    last_active_at: z.number().int().nullable(),
    trend: z.object({ direction: z.enum(["up", "down", "flat"]), last_24h: z.number().int(), prev_24h: z.number().int() }).nullable(),
    window_start_block: z.number().int(),
  }),
  identity: z.object({
    status: IdentityStatus,
    token_id: z.string().nullable(),
    owner: Address.nullable(),
    name: z.string().nullable(),
    attested: z.boolean(),
    ownership_verified: z.boolean(),
    claimed_at: z.number().int().nullable(),
    revoked_at: z.number().int().nullable(),
    revocation_count: z.number().int(),
  }),
  directory: z.object({
    name: z.string().nullable(),
    proposer: Address.nullable(),
    proposal_block: z.number().int().nullable(),
  }).default({ name: null, proposer: null, proposal_block: null }),
  provenance: z.object({
    origin: z.enum(["seed_explorer", "indexer", "both"]),
    name_source: z.enum(["passport", "token", "explorer", "none"]),
    seeded_at: z.number().int().nullable(),
    compiler_version: z.string().nullable(),
    verified_at: z.number().int().nullable(),
    is_proxy: z.boolean().nullable(),
    creator: Address.nullable(),
    creation_tx: z.string().nullable(),
    creation_block: z.number().int().nullable(),
    creation_status: z.enum(["confirmed", "unresolved"]).nullable(),
    first_seen_block: z.number().int().nullable(),
  }),
});
export type ContractProfile = z.infer<typeof ContractProfile>;

export const Tx = z.object({
  hash: z.string(),
  block_number: z.number().int(),
  tx_index: z.number().int(),
  from: Address,
  to: Address.nullable(),
  value_wei: z.string(),
  status: z.null(),                             // receipts are not fetched (§2.2)
  timestamp: z.number().int().nullable(),
  status_note: z.string(),
});
export type Tx = z.infer<typeof Tx>;

export const Resolve = z.object({
  address: Address,
  claimed: z.boolean(),                         // false when unclaimed OR revoked; 200 either way, never 404
  revoked: z.boolean(),
  owner: Address.nullable(),                    // after a revoke: the last holder (the only one who may re-claim)
  name: z.string().nullable(),
  name_hash: z.string().nullable(),
  attested: z.boolean(),
  owner_verified: z.boolean(),
  claimed_at: z.number().int().nullable(),
  token_id: z.string(),
});
export type Resolve = z.infer<typeof Resolve>;

export const Warning = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("lookalike"), of: z.string(), address: Address, distance: z.number().int() }),
  z.object({ kind: z.literal("contains"), of: z.string(), address: Address }),
  z.object({ kind: z.literal("digit_swap"), of: z.string(), address: Address }),
  z.object({ kind: z.literal("hyphen_variant"), of: z.string(), address: Address }),
]);
export type Warning = z.infer<typeof Warning>;

/** GET /api/v1/check/:address (v3 P7): verdict + impersonation warnings against live names. */
export const Check = z.object({
  address: Address,
  verdict: z.enum(["claimed", "revoked", "none"]),
  name: z.string().nullable(),
  attestation: z.enum(["owner-verified", "self-declared", "none"]),
  warnings: z.array(Warning),
  indexed_block: z.number().int().nullable(),
});
export type Check = z.infer<typeof Check>;

export const Stats = z.object({
  head_block: z.number().int().nullable(),
  indexed_through: z.number().int().nullable(),
  lag_blocks: z.number().int().nullable(),
  window_start_block: z.number().int().nullable(),
  window_blocks: z.number().int().nullable(),          // indexed_through - window_start_block + 1 (v3 P3)
  window_hours: z.number(),
  chain_id: z.number().int().nullable(),               // eth_chainId as confirmed by the indexer at boot
  contracts_total: z.number().int(),
  contracts_verified: z.number().int(),
  contracts_with_passport: z.number().int(),
  seed_status: z.enum(["pending", "partial", "complete", "failed"]),
  seed_contract_count: z.number().int().nullable(),
  seed_completed_at: z.number().int().nullable(),
  gaps: z.number().int(),
  reorgs_24h: z.number().int(),
  rpc_p95_ms: z.number().nullable(),
  last_sync: z.string().nullable(),
});
export type Stats = z.infer<typeof Stats>;

export const Health = z.object({ status: z.enum(["ok", "degraded"]), lag_blocks: z.number().int().nullable() });

export const DirectoryItem = z.object({
  address: Address,
  name: z.string().nullable(),
  tier: Tier,
  tier_source: TierSource,
  proposer: Address.nullable(),                 // set only when tier_source is "proposal"
  creator: Address.nullable().default(null),    // deployer, when our indexer saw the deployment
  is_verified: z.boolean(),
  tx_count_indexed: z.number().int(),
  last_active_at: z.number().int().nullable(),
  endorsements: z.number().int().default(0),           // active RoskiEndorse endorsements
  endorsements_weighted: z.number().int().default(0),  // of those, endorsers with their own indexed registry activity
});
export type DirectoryItem = z.infer<typeof DirectoryItem>;

export const Summary = z.object({
  known: z.number().int(),                      // contracts in the registry
  named: z.number().int(),                      // tier 0-3
  owner_verified: z.number().int(),             // live passports whose owner() matched at claim
  verified_source: z.number().int(),            // source published on the explorer
  endorsements_total: z.number().int().default(0),   // active endorsements, all contracts
  endorsers_distinct: z.number().int().default(0),   // wallets with at least one active endorsement
});
export type Summary = z.infer<typeof Summary>;

/** RoskiEndorse, as indexed. "weighted" = the endorser has an indexed transaction of their own that calls or creates a
 *  registry contract (calls to RoskiEndorse itself don't count). A signal of real activity, never a rating. */
export const Endorser = z.object({ address: Address, weighted: z.boolean(), block: z.number().int(), tx: z.string(), at: z.number().int() });
export const Endorsements = z.object({ address: Address, count: z.number().int(), weighted: z.number().int(), endorsers: z.array(Endorser) });
export type Endorsements = z.infer<typeof Endorsements>;
export const LeaderboardRow = z.object({
  rank: z.number().int(), address: Address, name: z.string().nullable(), tier: Tier, tier_source: TierSource,
  endorsements: z.number().int(), endorsements_weighted: z.number().int(),
  last_endorsed_at: z.number().int().nullable(), last_active_at: z.number().int().nullable(),
});
export type LeaderboardRow = z.infer<typeof LeaderboardRow>;
export const LeaderboardQuery = z.object({ limit: z.coerce.number().int().min(1).max(100).default(50) });

export const BuilderTier = z.enum(["owner_verified", "self_declared", "unnamed"]);
export const Builder = z.object({
  address: Address,
  display_name: z.string().nullable(),          // the builder address's own passport name, if it holds one
  builder_tier: BuilderTier,
  first_seen_block: z.number().int().nullable(),  // earliest creation block among its known contracts
  first_seen: z.string().nullable(),            // that block's timestamp, read from chain; null if unavailable
  contracts_deployed: z.number().int(),
  source_verified: z.number().int(),
  named: z.number().int(),                      // directory tier 0-3
  owner_verified: z.number().int(),
  total_transactions: z.number().int(),         // ours, indexed window
  contracts: z.array(z.object({
    address: Address, name: z.string().nullable(), tier: BuilderTier, source_verified: z.boolean(),
    transactions: z.number().int(), href: z.string(),
  })),
  truncated: z.boolean(),                       // more than 30 contracts; the list holds the 30 most active
});
export type Builder = z.infer<typeof Builder>;

/** Roski Atlas: the observable wallet <-> contract graph. Sizes are activity, never a rating. */
export const AtlasNode = z.object({
  id: Address,
  kind: z.enum(["contract", "wallet"]),
  name: z.string().nullable(),
  tier: Tier,
  tier_source: TierSource,
  verified: z.boolean(),                        // contracts: source published on the explorer
  tx: z.number().int(),                         // contracts: txs received in the window; wallets: calls sent to contracts
  deployed: z.number().int(),                   // contracts deployed by this address that our indexer saw
});
export const AtlasLink = z.object({ source: Address, target: Address, kind: z.enum(["call", "deploy"]), count: z.number().int() });
export const Atlas = z.object({
  nodes: z.array(AtlasNode),
  links: z.array(AtlasLink),
  window: z.object({ start_block: z.number().int(), end_block: z.number().int(), hours: z.number() }),
  totals: z.object({ contracts: z.number().int(), wallets: z.number().int(), call_links: z.number().int(),
    deploy_links: z.number().int(), calls: z.number().int() }),
});
export type Atlas = z.infer<typeof Atlas>;
export type AtlasNode = z.infer<typeof AtlasNode>;
export type AtlasLink = z.infer<typeof AtlasLink>;

export const DirectoryQuery = z.object({
  filter: z.enum(["all", "named", "verified", "endorsed"]).default("named"),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().optional(),
});

export const ListQuery = z.object({
  q: z.string().max(80).optional(),
  verified: z.enum(["0", "1"]).optional(),
  identity: IdentityStatus.optional(),
  sort: z.enum(["activity", "recent", "name", "created"]).default("activity"),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().optional(),
});
export type ListQuery = z.infer<typeof ListQuery>;
