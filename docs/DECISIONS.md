# Decisions

Deviations and resolutions recorded per §0.2 / §4 / §17 of the v2.3 spec. Spec remains the source of truth.

## D-001 — `claim()` check order: zero-address first, then explicit pause check (owner directive, 2026-11-28)

**Spec:** §6.4 step 0 = `tokenId = uint256(uint160(contractAddr))` then `if (contractAddr == address(0)) revert ZeroAddress();`;
step 1 = `whenNotPaused`.

**Ambiguity:** written as the `whenNotPaused` *modifier*, the pause check would execute **before** the
function body, i.e. before step 0 — the opposite of the stated order.

**Resolution:** `claim` does **not** carry the `whenNotPaused` modifier. The body begins:

```solidity
tokenId = uint256(uint160(contractAddr));              // step 0a
if (contractAddr == address(0)) revert ZeroAddress();  // step 0b
_requireNotPaused();                                   // step 1 — OZ 5.0.2 Pausable, reverts EnforcedPause()
// step 2 onward unchanged (§6.4)
```

No other function, interface, error, event, storage layout or acceptance criterion changes.

**Tests that prove both behaviours** — written failing-first in M1, in addition to §6.9's 34 + 2 fuzz:

| Test | Setup | Expected |
|---|---|---|
| `test_order_zeroAddressCheckedBeforePause` | contract paused; `claim(address(0), "zero", …, validSig)` | reverts `ZeroAddress()` (not `EnforcedPause()`) — proves step 0 precedes step 1 |
| `test_order_pauseCheckedForValidAddress` | contract paused; `claim(validAddr, "ok", …, validSig)` | reverts `EnforcedPause()`; paused **and** expired also reverts `EnforcedPause()` (not `Expired()`), pinning step 1 before step 2; `totalClaims == 0`, `nonces(holder) == 0`, `nameOwner[keccak256("ok")] == 0`, `ownerOf(id)` reverts; after `unpause` the same signature succeeds |

Mutation check (M1, run against the real contract, then restored):

| Mutation | Caught by |
|---|---|
| `whenNotPaused` modifier instead of in-body check (pause before zero-address) | `test_order_zeroAddressCheckedBeforePause` — `EnforcedPause() != ZeroAddress()` |
| pause check removed | `test_order_pauseCheckedForValidAddress`, `test_23_…` |
| pause check moved after nonce consumption | `test_order_pauseCheckedForValidAddress` — `Expired() != EnforcedPause()` |

Note: a revert rolls back `nonces[msg.sender]++`, so a misplaced guard is only observable through *which error wins*
when several checks fail. That is why the precedence assertion exists; a nonce assertion alone cannot pin position.

§6.9 test 23 (pause blocks claim but not `resolve`) and test 31 (zero-address leaves no trace) stay as specified.

## D-002 — M0 toolchain install deviations (this sandbox)

| Spec step | What happened | What was done |
|---|---|---|
| `curl -L https://foundry.paradigm.xyz \| bash` | egress proxy refused `foundry.paradigm.xyz` (HTTP 403 CONNECT) | installed the official release tarball `github.com/foundry-rs/foundry/releases/download/stable/foundry_stable_linux_amd64.tar.gz` into `~/.foundry/bin` → **forge 1.5.1-stable (b0a9dd9)** |
| solc auto-download | `binaries.soliditylang.org` refused (403) | placed the official `v0.8.24` `solc-static-linux` from `github.com/ethereum/solidity` releases at `~/.svm/0.8.24/solc-0.8.24` (reports `0.8.24+commit.e11b9ed9`, matching §5 M3 `compilerversion`) |
| `forge init --no-git --no-commit .` / `forge install … --no-commit` | Foundry 1.x removed `--no-commit` (not committing is now the default; `--commit` opts in) | ran `forge init --no-git --empty .`, deleted the unpinned forge-std clone and generated README it created, then `forge install foundry-rs/forge-std@v1.9.3` and `OpenZeppelin/openzeppelin-contracts@v5.0.2` as git submodules (pins in `.gitmodules` + `foundry.lock`) |
| `npx create-next-app@latest … --src-dir=false` | `@latest` is 16.4.6 today; §3 requires Next.js 15 | `create-next-app@15.5.29 … --no-src-dir --skip-install --no-turbopack --use-npm`; installed from the root so there is one lockfile; renamed to `@roski/web`; deleted its README |
| Workspace `test` scripts with no tests yet | `vitest run` exits 1 when no test files exist | `vitest run --passWithNoTests` until each package has tests; `@roski/web` `test` prints that E2E lands in M14 |

Environment drift vs §2.4 (informational): Node 22.23.5 (spec 22.23.4), git 2.43.0 (spec 2.47.3);
`pnpm` and `docker` are present here (spec says absent) — neither is used.

## D-003 — Deployment sequence (owner directive, overrides deployment *ordering* only)

§2.1 targets QIE mainnet (chain 1990). The owner requires: local → **QIE testnet** deploy + integration tests →
testnet verification/acceptance → **mainnet only after explicit human approval**. Consequences:

- No mainnet deployment is ever run automatically. `DEPLOYER_KEY` for mainnet stays empty in development.
- Testnet config lives in `.env.testnet` (template `.env.testnet.example`), mainnet in `.env` (template `.env.example`). Never shared.
- EIP-712 domain uses OZ `EIP712`, whose chain id is `block.chainid`, so the same bytecode yields chainId 1990 on mainnet
  and the testnet's own id on testnet — no code difference between environments.
- **Unverified:** the QIE testnet RPC URL, chain id and explorer API. They are left blank and must be confirmed from an
  official QIE source (or given by the owner) before M3's testnet step.

## D-004 — Details the spec leaves open (M1)

| Item | Choice | Why |
|---|---|---|
| Constructor | no args; `DEFAULT_ADMIN_ROLE`, `ATTESTOR_ROLE`, `PAUSER_ROLE` granted to `msg.sender` (the deployer) | §14.10 "admin key is the throwaway deployer wallet" |
| ERC-721 name / symbol | `"Roski Build Passport"` / `"ROSKI"` | not specified |
| `pause()` / `unpause()` | external, `onlyRole(PAUSER_ROLE)` | `PAUSER_ROLE` exists and test 23 needs a pause path |
| `revoke` while paused | allowed | §6.4/test 23 gate only `claim`; a holder can always withdraw a claim |
| `attest` on unclaimed / `address(0)` | `NotClaimed()` (`address(0)` never has a record) | §6.4 "NotClaimed is thrown by revoke and attest" |
| `attest` on a revoked passport | allowed | the attestation is about the contract and survives revocation (§6.6) |
| `attestBatch` | same check per address; one unclaimed entry reverts the whole batch | atomic; no partial state |
| `resolve().ownerVerified` | live `_control(c.owner, addr)` when `claimed`, else `false` | the `Claim` struct has no field for it (slot 0 is exactly full); the claim-time value is in the `Claimed` event |
| Signature recovery | `ECDSA.recover(digest, signature) != msg.sender` → `BadSignature()`, exactly §6.4 step 7. A **malformed** signature reverts inside OZ (`ECDSAInvalidSignature*`) | M1 used `tryRecover`; Slither flagged its discarded third return as Medium `unused-return`, so M2 reverted to the spec's literal form instead of suppressing |
| Steps 6–7 in `_checkSignature` | internal helper | `claim` hit stack-too-deep; `via_ir` rejected because it changes the compile settings M3 verifies against |
| `tokenURI` JSON | `name`, `description`, attributes `contract`, `owner`, `attested`, `claimedAt`, `revocations`; built from two `string.concat` halves | spec says only "data:application/json;base64"; a single 15-argument `abi.encodePacked` overflowed the stack |

## D-005 — Gas ceilings re-baselined to measured cold figures (owner decision, 2026-11-28)

Measured per §6.9 with isolated cold calls (method in `docs/GAS.md`): claim repeat **203,562** vs ceiling 200,000;
resolve **20,974** vs ceiling 15,000. Root cause, not a structural fault: `Claim` packs into 4 slots; a cold `resolve`
costs 15,070 even with the live `owner()` probe removed, and the spec's own first/repeat figures differ by more than
the three slots that can differ — they were not measured cold. Owner chose to keep code and method and set:

| Op | Old ceiling | New ceiling |
|---|---:|---:|
| claim repeat | 200,000 | 215,000 |
| resolve | 15,000 | 22,000 |

All other ceilings unchanged (claim first ≤ 270 k, revoke ≤ 75 k, attest ≤ 35 k) and enforced in
`test/BuildPassport.gas.t.sol`.

## D-006 — Mainnet guard in deploy scripts; demo-claim script (M3)

- `script/Deploy.s.sol` and `script/ClaimDemo.s.sol` revert on chain id 1990 unless `ROSKI_MAINNET_APPROVED=true`.
  Enforces the owner's "never deploy to mainnet automatically" rule in code, not only in process. Proven on a local
  anvil with `--chain-id 1990`: reverted, nonce unchanged.
- `script/ClaimDemo.s.sol` makes the "5 real claims" of §5 M3 reproducible: deploys 5 `DemoTarget`s (owner() = claimant,
  so claims are owner-verified), claims each, then revokes and re-claims the first (§15 DoD revoke → re-claim item).
  Owner approved self-deployed targets for testnet (2026-11-28).
- Testnet chain facts remain **unverified**. A web search returned only third-party pages (one lists "QIE Blockchain"
  as chain 5656, conflicting with the spec's 1990 and not stating mainnet/testnet). Nothing is configured from them.

## D-007 — Testnet source verification: two failures, root cause, path forward (M3, §17 stop condition)

Endpoint: `https://testnet.qie.digital/api` (Blockscout, etherscan-compatible), contract
`0x31B71Ebf5dfA57df2bdb279Bfde78C09145a3334`, compiler `v0.8.24+commit.e11b9ed9`, optimizer 200, shanghai.

| # | Submission | GUID | Result |
|---|---|---|---|
| 0 | flattened single-file, before the explorer knew the address | — | `The address is not a smart contract` (explorer indexing lag) |
| 1 | `solidity-single-file`, `forge flatten` output (the spec's literal `sourceCode@src/BuildPassport.sol` cannot compile: it imports OZ) | `…6b0a67e8` | `Fail - Unable to verify` |
| 2 | `solidity-standard-json-input` taken from forge build-info | `…6b0a67f6` | `Fail - Unable to verify` |
| 3 | standard-json with forge-only keys removed (`version`, `allowPaths`, `basePath`, `includePaths`) | `…6b0a682a` | `Fail - Unable to verify` |

Root cause, established by evidence, not guessed:

- Submission 2 was defective: forge build-info adds top-level keys solc rejects (`Unknown key "allowPaths"`, then
  `Unknown key "version"`). Fixed for #3.
- The #3 input is **proven correct**: compiled locally with solc 0.8.24 it yields 0 errors, **creation code byte-identical
  to the deploy tx input** (14,019 B), and runtime identical to chain code except 126 bytes inside `immutableReferences`.
- The explorer's record has `deployed_bytecode` but `creation_bytecode: null` and `creation_transaction_hash: null`; the
  deploy tx `0x4d4f48c1…9a92` and its block 10019043 return `Not found`. The explorer indexes blocks with gaps
  (e.g. 10019000, 10000000 also missing while neighbours exist). Without creation input it cannot resolve the EIP-712
  immutables, so runtime-only matching fails.

Update: redeployed as `0xdF5C43c7667a76EbEDAE202d2cA7C494f385b598` (tx `0xd4ed4298…9736`, block 10019292). After 10 min the
explorer had not indexed that creation tx either; it had indexed only 3 of 26 deployer txs overall. Further redeploys
were stopped as a gamble, not a fix. The owner is asked to have QIE re-index the deploy blocks.

Path forward: a background job submits the proven #3 input as soon as the explorer indexes the creation tx. On-chain
behaviour is unaffected and already passes every §15 contract check (`docs/DEPLOYMENTS.md`). If the explorer never
backfills that block, options for the owner: redeploy and verify once the new deploy's block is confirmed indexed, or ask the
QIE team to re-index block 10019043.

Reproducing the verified input: `forge build --build-info --force --skip test --skip script`, take `input` from the single
`out/build-info/*.json`, keep only `language`, `sources`, `settings`.

## D-008 — M3 closed on testnet without explorer source verification (owner decision, 2026-11-28)

Owner: "its qie testnet … lets move towards next". M3 is accepted with: contract deployed on QIE testnet 1983
(`0xdF5C43c7667a76EbEDAE202d2cA7C494f385b598`), 5 claims + revoke/re-claim, all §15 on-chain contract checks passing.
**Not met:** §5 M3 "source verified" — blocked by the testnet explorer not indexing the creation tx (D-007). The proven
standard-JSON input is reproducible from the repo. §5's acceptance names chain 1990: verification on **mainnet** is still
required and happens only at the owner-approved mainnet stage (D-003).

## D-009 — Schema gaps filled for §7 views (M4)

| Gap | Resolution |
|---|---|
| `v_contract_full.ownership_verified` has no source column: `passports` (§7) stores no owner-verified flag | `migrations/002_views.sql` adds `passports.owner_verified INTEGER` (nullable), to be filled in M7 from `Claimed.ownerVerified` (§6.8). `ownership_verified = 1` only when claimed, not revoked and `owner_verified = 1`; `NULL` → 0 |
| `metadata_status` values are not defined | `verified` (`is_verified = 1`) → `named` (`display_name` set) → `none` |
| `first_indexed_block` meaning (Appendix A row 15) | first block **inside our window** where the address received a tx — bounded by `window_start_block`, never "first ever" |
| `identity_status` after a re-claim | `revoked` iff `revoked_at IS NOT NULL`; M7 must clear `revoked_at` when a later `Claimed` arrives (highest `(block, logIndex)` wins, §9.5) |
| Required `sync_state` keys at boot | migrate seeds only keys with a true initial value: `seed_status=pending`, `gaps=0`, `reorgs_24h=0`, `schema_version`. Runtime keys (`head_block`, `indexed_through`, …) are written by their owners, never with placeholder numbers (§0.6) |
| Views in `001_init.sql`? | kept 001 verbatim; views + the column live in `002_views.sql` |

## D-010 — Seed details (M5)

| Item | Choice | Why |
|---|---|---|
| `display_name` / `name_source` from the explorer row's `name` | stored with `name_source='explorer'` when non-null; never overwrites a `passport` or `token` name | §7 already has the column and the `'explorer'` enum value; §8 step 2 is silent |
| `tx_count_explorer` | from the row's `transaction_count` | §7 column; labelled as the explorer's lifetime count, never shown as ours |
| Re-seed of an `indexer`-origin row | `origin` becomes `'both'` | §7 enum |
| Page retry | exponential backoff 1 s, 2 s; 3 consecutive failures → `seed_status='failed'`, cursor kept, exit 1 | §8 rule |
| Completion | `seed_cursor` deleted, `seed_status='complete'`, `seed_completed_at`, `seed_contract_count = COUNT(*)` | §8 step 4 |
| Second pass, verified contract not in `contracts` | not inserted; counted and logged as `notInTable` | §8 says "fill … where they are null", i.e. update only |
| Node `fetch` in this sandbox | run with `NODE_USE_ENV_PROXY=1` (Node's fetch ignores `HTTPS_PROXY` otherwise); not baked into `package.json` because production needs no proxy | sandbox-only |

## D-011 — Seed coverage: `/addresses` omits zero-balance addresses; second pass inserts verified contracts (M5)

Observed 2026-11-28 on `mainnet.qie.digital`: the §8 walk completed (2,868 pages, 0 failures, 33.5 min) but returned
only **80** contracts. The list is ordered by coin balance and stops at ~143,400 rows of the explorer's 158,480
addresses; every sampled missing verified contract (e.g. `0xf55614bC…6E29`, `is_contract: true`) has `coin_balance: 0`.
So most contracts, which hold no QIE, are structurally absent from that endpoint.

Change: `enrichVerified` (the §8 second pass over `/smart-contracts`, which lists all verified contracts) now **inserts**
a verified contract that is not yet in `contracts` (`origin='seed_explorer'`, `is_verified=1`, explorer name,
compiler, verified_at, is_proxy, tx_count_explorer) and refreshes `seed_contract_count = COUNT(*)`. Result: 210
inserted → **contracts_total 290**. `npm run seed` skips the walk when `seed_status='complete'` (`--rewalk` forces it).

Not reachable: ~690 unverified zero-balance contracts (explorer counter 982 − 290). No explorer list exposes them
(`filter=unverified` is ignored, §2.3). **Correction (M6):** they do *not* all enter via the indexer — §9.3 inserts only contracts whose creation tx is inside
the window (`origin='indexer'`). Activity to an unknown address never creates a row. Older unverified zero-balance
contracts stay out of the registry; that limitation is stated, not papered over.
The explorer's 982 stays a third-party claim and is never printed as our count (§8).

## D-012 — Indexer details (M6)

| Item | Choice | Why |
|---|---|---|
| `INDEX_CONFIRMATIONS=12` vs acceptance `lag_blocks < 12` | indexer follows **head** (no confirmation delay), protected by the §9.4 parent-hash check + rewind; the 12 confirmations apply to passport sync (`toBlock = head − 12`, §9.5). `lag_blocks = head_block − indexed_through` | holding the indexer 12 behind head would make `lag_blocks ≥ 12` by construction, so §5 M6 could never pass |
| Window | `window_start_block = head − floor(72 h × 3600 / 3.616 s) = head − 71,681` on first boot, fixed afterwards | §9.7; first boot 2026-11-28: head 12,228,181 → window_start 12,156,500 |
| Fetch unit | one RPC batch of 5 `eth_getBlockByNumber(hex, true)`; creations' `eth_getCode` in further batches of ≤ 5 | §2.2 / §9.1 |
| 429 handling | not counted as a batch failure; sleep `Retry-After` (else 2 s), `pool.on429()` halves, retry the same batch | §9.6 |
| Non-429 failure | backoff 0.5, 1, 2, 4 s; 5th consecutive failure → `gaps` row, frontier passes | §9.1 |
| Error format | gateway returns `"error": "Invalid bool"` (string); client accepts string or `{message}` | observed 2026-11-28 |
| Contract rows from activity | none: only existing contract rows get `tx_count_indexed`/`last_seen_block` recomputed; EOAs never become rows | §9.2 step 4 + §9.3 "never insert an address you did not derive" |
| Internal CREATE/CREATE2 | **undiscoverable** (no tracing on this gateway, §2.2); not reconstructed | §9.3 — recorded limitation |
| `reorgs_24h` | incremented per rewind; not yet decayed after 24 h | §9.4 says "increment" |
| A reorged-away creation | its `contracts` row is kept (only blocks/txs are deleted) | §9.4 lists blocks/txs only; QIE V3 reorgs not observed |
| RPC endpoint | spec's `https://mainnet.qie.digital/api/eth-rpc`; QIE docs' `rpc1`–`rpc5mainnet.qie.digital` also answered on 2026-11-28 (spec §2.1 called the former "the only working endpoint") | observed |
| Throughput | measured 83–105 blk/s at pool 8–16 on 2026-11-28 vs spec's 14.1 blk/s | observed; most QIE blocks are empty |

## D-013 — Passport sync semantics (M7)

| Item | Choice | Why |
|---|---|---|
| Event order | logs sorted by `(blockNumber, logIndex)` before applying | §9.5 "event order within a range is not trusted" |
| Replay safety | an event applies only if its block > the row's `last_synced_block` as it stood before the chunk; rows + `passport_cursor_block` commit in one transaction per 10k chunk (D-039) | §9.5; mutation test (guard removed → full-replay test fails on doubled `revocation_count`) |
| `Revoked` | `revoked_at` = block timestamp, `owner` kept, `name` → NULL | §9.5 keeps owner; contract's `nameOf` returns `""` while revoked (§6.6) |
| Re-claim (`Claimed` after `Revoked`) | `revoked_at` → NULL, `revocation_count` + 1, `attested` kept, new name/owner_verified | mirrors `BuildPassport` (`revocationCount++` on re-claim, attestation survives) |
| `claimed_at` / `revoked_at` | block timestamps via `eth_getBlockByNumber(hex, false)`, ≤ 5 per batch | events carry no timestamp; the contract's `claimedAt` is `block.timestamp` |
| `owner_verified` | from `Claimed.ownerVerified` (claim-time) | D-009 |
| `contracts.display_name` | not written by passport sync; the API composes name = passport name when claimed | avoids losing the explorer name on revoke |
| Testnet vs mainnet | passport is only on testnet (chain 1983) until the owner approves mainnet, so M7 ran against a **separate** DB `data/roski-testnet.db` with testnet RPC; the mainnet DB has no passport rows yet | owner rule D-003: keep testnet and mainnet separate |
| One-shot command | `tsx src/indexer/passports.ts` checks the chain id, syncs once, exits; `main.ts` repeats it every 30 s when `PASSPORT_ADDRESS` and `PASSPORT_DEPLOY_BLOCK` are set | — |

## D-014 — API details, and `trustProxy: 1` no longer works as §10 describes (M8)

**Security finding.** Fastify **5.12.8** (what `fastify@5` resolves to on 2026-11-28) makes a *numeric* `trustProxy`
fail closed — `lib/request.js`: `if (typeof tp === 'number') return function () { return false }`. With the spec's
literal `trustProxy: 1`, `X-Forwarded-For` is ignored and `req.ip` is the socket address — behind Railway, the edge proxy
for every visitor: one global 60/min bucket, the exact failure §10 warns about. Observed with `fastify.inject`:
`trustProxy: 1` → `ip 127.0.0.1` for any XFF; `true` → leftmost (spoofable). Resolution: `trustProxy: (addr, hop) => hop === 0`
— trust only the socket peer and take the address it appended, which is §10's stated intent. **Assumption:** every
request reaches the app through Railway's single edge proxy (a direct connection could set its own rightmost XFF).
If a CDN is added in front, trust `hop <= 1`. Regression tests: forged prefixes share a bucket; a different appended hop
gets its own; no-XFF direct client is keyed by socket.

| Item | Choice | Why |
|---|---|---|
| Rate limit | own token bucket (capacity 20, refill 1/s = 60/min) in `api/ratelimit.ts`, `X-RateLimit-Limit/Remaining`, `Retry-After`, 429 `rate_limited` | §10 asks for "60/min, burst 20"; `@fastify/rate-limit` is a fixed window with no burst. `@fastify/rate-limit` stays installed but unused |
| Memo vs meta | 30 s / 10 s memo holds **data only**; `meta` is rebuilt per response | §10: `meta.indexed_block` must equal `indexed_through` at read time |
| `/contracts` sorts (keyset) | activity = `tx_count_indexed` desc; recent = `last_seen_block` desc; created = `creation_block` desc; name = `lower(name)` asc; unknowns last; tie-break `address` asc; cursor `{k, i}` type-checked per sort | §10 cursor shape; never offset |
| `name` | passport name when claimed, else `display_name` | §10 mapping; D-013 |
| `q` | `0x…` → address prefix; otherwise case-insensitive name substring, LIKE wildcards escaped | §10 "address prefix or name" |
| `tx_count_24h`, `trend` | by block timestamp relative to the `indexed_through` block; `trend = {direction, last_24h, prev_24h}` or `null` unless the window start is ≥ 48 h before that block | §10 leaves `trend`'s shape open |
| `/transactions` | incoming txs (`to_addr = address`), newest first, cursor `{k: block, i: tx_index}`, `status: null` + `status_note` | §2.2 no receipts |
| `/resolve` | live `eth_call resolve()` + `nameOf()` in one batch, 5 s timeout; on error/timeout → cached passport row with `meta.source='cache'`, `stale: true`; no passport configured on this chain → DB (`source='indexer'`) | §10, §14.6 |
| Badge | three states `claimed` (with name) / `revoked` / `unclaimed`, from the passport table; all text XML-escaped | §10, §14.4 |
| `/health` | 200 `{status:'ok', lag_blocks}` when `head − indexed_through ≤ 500`, else 503 `degraded`; no envelope | §10 |
| 503 `indexer_unavailable` | contract routes before the first commit | §10 error list |
| Extra error code | `400 invalid_query` for out-of-range `limit` / bad enum params | §10's list has no code for a bad query parameter |
| OpenAPI | 3.1.0 built from `@roski/shared` Zod schemas via `z.toJSONSchema` | §10 |

## D-015 — Registry UI details (M9)

| Item | Choice | Why |
|---|---|---|
| Fonts | self-hosted from npm `@fontsource/instrument-serif`, `@fontsource-variable/inter-tight`, `@fontsource-variable/jetbrains-mono` (5.3.0) instead of `next/font/google` | Google Fonts hosts are blocked in this sandbox at build time, and a build/runtime dependency on a third-party font CDN "can fail on stage" (§11 spirit). Same three faces as §13 |
| Client components on `/explore` | only the search box; chips, sort and pagination are server-rendered links | §11 "client components only: wallet, filters, copy buttons"; works without JS |
| Pagination | forward keyset only: "Next page →" (API cursor) and "← First page"; no "previous" | §10 cursor is forward-only; never offset |
| Filter change | always drops the cursor | a cursor from another filter would be `invalid_cursor` |
| Invalid/expired cursor | designed "That page link has expired" state with a link to page 1 | §11 rule 4 |
| Badges | identity: `passport` (accent) / `no passport` (muted) / `revoked` (danger) + `owner-verified` (accent); source: `source published` (ok) / `source not published` (muted) | §11 rule 2 (never "unverified"), §13 two greens |
| Columns | "Txs (72 h)" = ours; "Explorer txs" = third-party lifetime count, labelled and tooltipped | §0.6 provenance |
| Home `/` | minimal, every number from `/stats`; full §11 home is M12 | §11 rule 5 |
| `/p/*`, `/docs`, `/status` | link targets render the designed 404 until M10/M13 | scope |
| `@roski/web` `test` | `vitest run` (unit tests of `lib/`); Playwright E2E lands in M14 | — |

## D-016 — Profile + checker (M10)

| Item | Choice | Why |
|---|---|---|
| Runtime network config in the web app | server code reads `process.env["NEXT_PUBLIC_API_URL"]` / `["NEXT_PUBLIC_EXPLORER_URL"]` (bracket access) | Next inlines `process.env.NEXT_PUBLIC_*` at build time; bracket access is read per request, so one build serves the mainnet and the testnet deployment |
| Verdicts | `found` (accent) / `revoked` (danger, last holder shown) / `none` (muted, "No passport"); `found` states owner-verified vs self-declared | §11 /check, rule 2 |
| Safety note | §11 rule 3 sentence verbatim on every verdict (constant `SAFETY_NOTE`, unit-tested) | §11 |
| "stale" on /check | the verdict card shows **"cached answer"** only when `/resolve` fell back to the DB (`meta.source='cache'`); §10's global `meta.stale` (indexer lag) is not shown on a live chain answer | a live `eth_call` verdict is not stale even while the indexer catches up |
| `/check?address=` | server redirect (307) to `/check/<lowercase>`; plain GET form, works without JS | — |
| Invalid address | designed page (HTTP 200 from Next) | Next server components cannot set 400 without a custom route handler; the page states `400 · invalid_address` |
| Not in registry | `/p/<a>` shows a designed state linking to `/check/<a>` (resolve works for any address) | §11 rule 4 |
| Testnet proof | mainnet has no passports yet, so claimed/revoked verdicts were proven on testnet: one **testnet** `revoke(roski-demo-5)` tx `0x32dcaf10217cf6a6f1da1fea09cb7ffca1d25a2c0ceb18e59020680b49c90ce2` (block 10,020,743), a separate testnet `core` (:4001, DB `roski-testnet.db`) and web (:3001) | D-003: testnet before mainnet; data kept separate |
| `relTime` < 5 s | "just now" | "0 s ago" read as broken |

## D-017 — /claim (M10b), and a QIE gas-estimation bug

**QIE node finding (testnet, observed 2026-11-28).** `eth_fillTransaction` with `from` returns `gas: 23,744` (≈ intrinsic
cost of the 356-byte calldata) for a `claim()` that `eth_estimateGas` prices at **161,331** on rpc4/rpc5 (with or
without block tag, value, type or fee fields); without `from` it errors `method handler crashed`. viem 2.58's
`prepareTransactionRequest` uses `eth_fillTransaction` for local accounts, so a local-account `sendTransaction` on QIE
sends an under-gassed tx. That happened once in testing — tx `0xd17cd071fdc44b4ec4999ef2d3cf789a022818173fed3a29e2fdadcc7c716267`,
block 10,020,903, status 0, gasUsed 23,744 (`gas floor (27860) exceeds the gas limit (23744)`); nothing was claimed and
the passport nonce was not consumed. **Rule:** any Roski code that sends from a local viem account on QIE passes `gas`
from `eth_estimateGas` (+20 %). The web app is unaffected: it sends `eth_sendTransaction` without `gas` and the user's
wallet estimates.

| Item | Choice | Why |
|---|---|---|
| Wallet stack | wagmi 2 + viem, **injected connector only**, imported from `wagmi` (not `wagmi/connectors`) | §11; the `wagmi/connectors` barrel pulls every connector SDK (Base Account → `@coinbase/cdp-sdk` → missing `@x402/evm`) and broke `next build` |
| Network for /claim | server reads `NEXT_PUBLIC_PASSPORT_ADDRESS`, `NEXT_PUBLIC_CHAIN_ID`, `NEXT_PUBLIC_RPC_URL`, `NEXT_PUBLIC_EXPLORER_URL` at request time and passes them to the client; no passport → designed "claims open when the passport contract is live on this network" state | one build serves testnet and mainnet; mainnet has no passport yet |
| Chain definition | `defineChain` from runtime config (§11's mainnet values when chain 1990) | testnet 1983 needs the same flow |
| Preview before signing | `resolve` (§6.4 step-5 gate), `nameOwner(keccak(name))`, `paused()`, target `owner()` → owner-verified vs self-declared; client-side name rules mirror `_validateName` | the user hears "no" before signing anything |
| Signing | `claimTypedData()` = §6.3 domain `Roski/1/chainId/passport`, exact `Claim(...)` type; nonce read from `nonces(account)`; deadline now + 30 min; optional note → `commitHash = keccak256(note)` else `0x0` | §6.3, §6.4 |
| Errors | custom errors decoded by name (`NameTaken`, `BadSignature`, …) into sentences; user rejection → "Nothing was signed or sent" | — |
| Web TS target | ES2020 (BigInt literals; viem is bigint-native); `typecheck` runs with `--incremental false` | a stale `tsconfig.tsbuildinfo` kept reporting ES2017 errors after the change |

## D-018 — SDK + CLI (M11)

| Item | Choice | Why |
|---|---|---|
| "`npx roski` from a fresh clone with no build step" | committed executable launcher `packages/cli/bin/roski.mjs` (`bin` target exists at link time) that imports `../dist/index.js`; **one root `prepare`** builds `shared → sdk → cli` during `npm ci` | a `bin` pointing at an unbuilt `dist/` is not linkable; per-workspace `prepare` scripts are **not** run in dependency order by npm (observed: `@roski/cli` compiled before `@roski/sdk` existed → `npm ci` exit 2) |
| Exit codes | 0 success (every `check` verdict, every `list`); **1 not_found** = `resolve` with no live passport (unclaimed or revoked) or any API 404; **2** = transport error, invalid address or usage error | §12 lists 0/1/2; `/resolve` never 404s, so `resolve` maps "no live passport" to 1 for scripting (`roski resolve x && …`) |
| SDK errors | `RoskiError { code, status, retryable }`; `code` is the API's §10 code, or `transport` / `invalid_address` from the SDK | — |
| SDK validation | every response parsed with the `@roski/shared` Zod envelope; mismatch → `transport` | the SDK never returns unvalidated data |
| `ROSKI_API_URL` | read at call time; default `https://api.roski.xyz/api/v1` (§12) — **that host is not live until the §16 deploy**, so today the env var must point at a running core | §12 |
| `listContracts` | returns `{ items, cursor }`; keyset cursor only | §10 |
| `check` text | same three verdicts as `/check` + §11 safety note verbatim; never "unverified" | §11 |
| No gas filling in SDK/CLI | read-only; no transactions | D-017 does not apply |

## D-019 — Design pass (M12)

| Item | Choice | Why |
|---|---|---|
| Home `/` | §11 sections: 3-line hero, live stat strip (`/stats`), problem/solution, 3 steps, 5-contract preview (`/contracts?sort=activity&limit=5`), CLI + SDK snippet, freshness footer; no hard-coded numbers | §11 rule 5 |
| Motion | GSAP + ScrollTrigger **only on `/`**: 0.6 s 3-line hero stagger + **one** pinned section (the 3 steps, desktop ≥ 1024 px, 500 px of scroll, steps 2–3 brighten from 0.4); Lenis on desktop with a fine pointer only; both **dynamically imported after first paint**; `prefers-reduced-motion` returns before any timeline exists | §13 motion budget; keeps `/` route JS at ~1 kB |
| Framer Motion | not used | budget is a ceiling; nothing needed it, and it would cost Lighthouse |
| `/status` | 7 rows from `/stats`: API, indexer lag (< 12 ok, ≤ 500 warn), indexed window, seed, gaps, reorgs (24 h), RPC p95 (< 800 ok, < 2000 warn) | §11 |
| Metadata in `<head>` | `next.config.ts` `htmlLimitedBots: /.*/` | Next 15 streams metadata into `<body>` for browser UAs on dynamic routes; Lighthouse (and some crawlers) then report "no meta description" — observed on `/` (SEO 90) |
| Lighthouse | `lighthouse@13.6.0` (published 2026-10-27) from the scratchpad against the pre-installed Chromium, mobile emulation (default), 3 runs per page | QA tool, not a project dependency |
| Nav | Explore · Check · Docs · Status | `/check` is a primary job; `/docs` arrives in M13 (until then its prefetch 404s in the console → Best Practices 96) |

## D-020 — Server-to-server token for the web app's API calls (M14)

The web app renders on its server, so every visitor's page view reaches the API **from the web server's IP**. With
§10's per-IP limit (60/min, burst 20) a handful of concurrent visitors makes the site rate-limit itself into its
"registry unreachable" state; an E2E run over ~15 pages at two widths would hit it. Fix: `core` accepts header
`X-Roski-Internal` equal to `ROSKI_INTERNAL_TOKEN` (constant-time compare) and skips the per-IP bucket for it;
`@roski/web` sends it from `server-only` code (`lib/api.ts`). The variable is **not** `NEXT_PUBLIC_`, never reaches a
browser bundle (build output grep: 0 files), and is empty in `.env.example`. Without a configured token the header
grants nothing. Direct API, SDK and CLI clients stay limited. Production: ≥ 32 random characters, set on both
Railway (core) and Vercel (web). Tests: token bypasses; wrong token is limited; no token configured → header ignored.

## D-021 — Home hero stagger in CSS, not GSAP (M14)

M12 animated the hero with a lazily-loaded GSAP `from({opacity: 0})`. Because GSAP loads after first paint, the
already-painted headline **disappeared and faded back in** — measured on 15/15 loads (line 2 opacity 1.00 → 0.00 → 1.00),
and caught by axe as a 1.9:1 contrast failure mid-fade (intermittent E2E failure). Eager GSAP would still run after
the server-rendered paint. The 3-line stagger is now a CSS keyframe (`.hero-line`, 600 ms, 90 ms stagger) that starts
at first paint: 0/15 loads flash, works without JS, disabled by the global `prefers-reduced-motion` rule. GSAP +
ScrollTrigger stay on `/` for the single pinned section, which now moves the steps (`y`) instead of dimming them — the
dimmed resting state failed WCAG contrast (2.16:1). Deviation from §13's literal "GSAP … hero stagger"; the effect is kept.

## D-022 — v3.0 upgrade: owner decisions and corrections to the prompt (2026-11-28)

Owner answers (AskUserQuestion, 2026-11-28):
- **Mainnet approved** with this procedure: a throwaway deployer key is generated in the build container (`.env`,
  git-ignored, never printed; address `0x656dCd8563Eea4AdD1A60939f666D5e3725B9178`), the owner funds it, and after
  deploying it grants every role to the owner's own wallet and renounces its own, so no long-lived authority stays
  in an ephemeral container.
- **Testnet first** for the new contracts (ValidatorNames, RoskiGate): local → testnet → mainnet. Overrides the
  prompt's "Mainnet only" header, consistent with D-003.
- **Name rules identical** to BuildPassport via one shared `NameRules` library and a parity test; `--` stays allowed
  (BuildPassport is frozen and allows it); `/check`'s hyphen-variant warning covers `--` lookalikes. Overrides the
  prompt's "no consecutive `--`".
- **Start the phases with no external dependency now.**

Corrections to the prompt (its §0 says measured values win and conflicts are recorded here):

| Prompt says | Measured / actual | Applied |
|---|---|---|
| `proThreshold` e.g. `25e18` QUSDC wei | QUSDC `0x3F43…5DA5` has **6** decimals (spec v2.3 §2.1) | 25 QUSDC = `25_000_000` |
| `/pricing` Free tier "API reads at 20 req/s"; Pro "higher rate limit, priority sync"; Protocol "directory placement, integration support" | API limit is 60/min per IP, burst 20; none of the other items can be enforced by an on-chain read | listed only what `RoskiGate` enforces (prompt §13: "if a tier cannot be enforced by a read, do not list it") |
| Verify with `solidity-single-file` (flattened) "proven" | the flattened file failed (D-007); the clean standard-JSON input reproduces the deploy bytecode byte-for-byte | standard-JSON input |
| P3 "counts self-correct from `v_activity`" | the API reads `contracts.tx_count_indexed` | pruning also recomputes rows whose txs were pruned |
| `trustProxy` "a function returning `1`" | implemented as `(addr, hop) => hop === 0` (trust exactly one hop, D-014) | unchanged |
| `pnpm -r test/lint/build` | repository uses npm workspaces | `npm run … --workspaces` |
| QIE ID resolver address | no official, verified address known | `address(0)` (criterion skipped, NatSpec-documented) unless the owner supplies one |

Open dependencies (owner): funding the deployer; owner wallet address for the role handover; hosting accounts +
domain (P2); a QIE validator operator to sign (P4/P5) and a **validator-set source** (without one, `/validators` would
let any address call itself a validator); other teams' owners to claim their own contracts (DoD #5). Roski will not
claim contracts it does not control.

## D-023 — ValidatorNames (v3 P4): three measured deviations from the prompt (2026-11-28)

1. **Gas ceiling for `attest` re-baselined, 90,000 → 115,000 (typical) / 132,000 (first ever).** The prompt's layout
   writes four fresh slots plus `count` (93,400 gas floor) before any logic; measured 113,828 cold. Packing
   `nonce`+`namedAt` was measured at 91,955 — still over, and a layout change — so the prompt's layout is kept and the
   ceiling moved, as with D-005. Cost difference at QIE's 1 gwei: ≈ 0.00002 QIE, once per validator. `release`
   (28,856 ≤ 40,000) and `nameOfValidator` (11,022 ≤ 12,000) meet the prompt as written. Detail: `docs/GAS.md`.
2. **A validator that already holds a name cannot attest a second one (`AlreadyNamed`).** Rule 4 as written only
   rejects re-attesting the *same* name; attesting a different free name would overwrite `_names` and leave the old
   `nameOwner` entry pointing at the validator forever. "Rename requires `release()` first" (rule 4) is enforced
   for every name. Test: `test_attest_reverts_second_name_without_release`.
3. **Malformed signature bytes revert inside OZ ECDSA, not with `BadSignature`.** Rule 6 writes `ECDSA.recover`, which
   reverts on malformed input (`ECDSAInvalidSignatureLength` etc.); a well-formed signature by any other key gives
   `BadSignature`. Same behaviour as `BuildPassport._checkSignature`. An earlier draft used `tryRecover` to map both to
   `BadSignature`; Slither flagged it (medium, unused-return) and it diverged from rule 6, so it was dropped.

Existence checks use `_names[v]` length, not `namedAt[v] == 0` (Slither medium, dangerous-strict-equality on a
timestamp-derived value). `hashClaim` returns the EIP-712 *struct* hash (it is `pure`, so it cannot include the
chain-bound domain separator) and reverts `ZeroAddress` for `validator == address(0)` (rule 1).
Name rules: `src/NameRules.sol` is BuildPassport's `_validateName` body as a library; BuildPassport stays frozen and keeps
its own copy; two fuzz tests compare the two on arbitrary and near-alphabet bytes (D-022).

## D-024 — RoskiGate (v3 P6): interpretation of "named" and of skipped dependencies (2026-11-28)

1. **"Named" = `BuildPassport.nameOf(who) != ""` or `ValidatorNames.nameOfValidator(who) != ""`.** BuildPassport names
   contracts, so a named `who` is a claimed, unrevoked contract (`nameOf` is `""` while revoked); an EOA that merely
   holds passports is not named itself. Matches the prompt's acceptance ("one named contract, one named validator,
   one stranger"). Test: `test_real_passport_name_counts_until_revoked` against the real BuildPassport.
2. **`passport` and `validators` cannot be `address(0)`** (constructor reverts `ZeroAddress`). Rule 2 ("address(0) →
   criterion skipped and treated as satisfied") applied to either would make *every* address "named"; the prompt's
   own code block marks only `qieIdResolver` and `qusdc` as "may be address(0)". Those two are skipped as specified.
3. **A failed balance read is "false", not a balance of 0**, so a zero `proThreshold` cannot pass on a broken token
   (rule 1: failure resolves to false). `describe` reports 0 for a failed read.
4. **No `abi.decode` on dependency answers.** Rule 3 asks for `returndatasize >= 64` before decoding; `abi.decode` can
   still revert on a bad offset or length, which rule 1 forbids. Strings are checked by hand (size ≥ 64, offset and
   length in bounds, length > 0) and at most two words are copied, so no answer can revert the gate or expand memory.
5. **Testnet deploy skips QUSDC and QIE ID** (`address(0)`): no testnet QUSDC or resolver is known. Mainnet uses QUSDC
   `0x3F43…5DA5` (spec v2.3 §2.1) and `address(0)` for the resolver unless the owner supplies one (D-022).

## D-025 — Similarity warnings (v3 P7): three precision choices (2026-11-28)

1. **One warning per existing name, the most specific**: digit_swap > hyphen_variant > contains > lookalike. Read
   literally, a hyphen variant is always also `lookalike(0)` and `bridge-v2` vs `bridge` is both `contains` and
   `lookalike(2)`; repeating one pair twice adds noise, not information.
2. **`lookalike` also needs distance < the shorter normalised length.** Two 2-letter names are always within distance
   2, so the literal rule would flag every short name against every other. With the guard, `ab`/`ac` warns and
   `ab`/`cd` does not. Table row 19.
3. **`digit_swap` is defined precisely**: same length after dropping non-`[a-z0-9]`, and every differing position has a
   digit in the checked name where the other name has that digit's look-alike letter (0→o 1→l 3→e 5→s).
   `un1swap` vs `uniswap` is therefore a `lookalike`, not a digit swap (1 looks like l, not i).

The route lives at `/api/v1/check/:address` in the standard envelope (`data` holds exactly the prompt's fields);
each warning also carries the other name's `address`, which the required wording prints. Warnings are computed only for
a live (claimed, unrevoked) name, against live names held by other addresses.

## D-026 — Mainnet deploy details (2026-11-29)

1. **QIE ID resolver = `0x76ec8ed377cc0d36d1b48027ac7892ec6799171e`** (the reverse resolver), not the resolver proxy
   `0x26cc…7223`. Probed read-only before deploying (constructor values are immutable): the proxy reverts on
   `resolve(address)`; the reverse resolver answers `resolve(address) → string` with real names (`kenz.qie`,
   `lavr.qie`, `julfi.qie` for addresses taken from its own event logs) — exactly the shape `RoskiGate._hasText`
   reads. Its source is not verified on the explorer, so the interface is established by behaviour, not by ABI.
2. **RoskiGate constructor is `(passport, validators, qieIdResolver, qusdc, proThreshold)`** — the tested contract,
   unchanged. The push prompt wrote `RoskiGate(passport, validators, qusdc, qieIdResolver, reverseResolver)`; the
   contract has no separate reverse-resolver argument and was not modified at deploy time.
3. **Broadcast through `rpc1mainnet.qie.digital`**: the `mainnet.qie.digital/api/eth-rpc` gateway answers forge's
   block-pinned account read with `"Query parameter 'block' is invalid"` (the known historical-state limitation).
4. **Source verification through the explorer API directly**: `forge verify-contract` first downloads the solc
   release list from `binaries.soliditylang.org`, which this sandbox's network blocks; the standard-JSON input from
   forge build-info was posted with `curl` instead. All three passed on the first attempt.

## D-027 — Light "blueprint" redesign with 19 motion effects (2026-11-29, owner-directed)

Owner brief: upgrade the front end with premium animation, using canvasui.dev and ui-layouts.com as references; owner
approved all 19 picks (from all 112 components, screenshotted in action) and a light theme.
- **Recreated, not copied.** canvasui effects are WebGL shaders and ui-layouts uses Framer Motion; both would be new
  dependencies (mainnet-push rule R2). Each effect is an original component in `apps/web/components/fx/` using Canvas 2D,
  SVG, CSS and React only. No new npm dependency.
- **Live data only.** Glyph rain streams real indexed tx hashes; counters are `/stats`; the block ticker polls this site's
  `/api/ticker` (server-side `/stats` read — the API's CORS list does not include roski.vercel.app, and a public proxy is
  avoided, D-T8); the terminal prints the CLI's exact `check` output built from the live `resolve` answer; seals show the
  on-chain name and owner-verified flag.
- **Palette:** paper #FAF9F6, ink #0B0B0C, graphite #4A4A48, rule #E3E1DA, stamp #C8342B (passports/seals only),
  verify #1F7A4D; warn darkened from the brief's #B4700E (3.9:1 on paper, fails WCAG AA) to #94590A (5.5:1).
- **Type:** Inter Tight for display and text, JetBrains Mono only for chain data; Instrument Serif dropped from the UI
  (still used by the generated OG card).
- **Accessibility:** every effect server-renders its final content, is `aria-hidden` with a screen-reader copy, pauses
  off-screen, and shows the static end state under `prefers-reduced-motion`. axe caught `aria-label` on role-less spans
  in the first draft; fixed with `sr-only` text. The axe E2E now waits only for finite animations (the design has
  deliberate endless loops).
- **Remotion** (owner suggestion) renders video, not web UI; it is reserved for the submission demo video.
- `components/home-motion.tsx` (pinned scroll + Lenis) removed as an orphan; the `lenis` package is left installed.

## D-028 — Dark mode, live signing-security section, architecture/security/legal docs (2026-11-29)
- **Dark mode overrides the mainnet-push "no dark-mode toggle" rule** at the owner's explicit request. Light stays the
  default for first visits unless the OS prefers dark; the choice is kept in `localStorage` (`roski-theme`), set before
  first paint by an inline head script so there is no flash.
- **Dark palette** after the references' dark themes: neutral near-black #0A0A0A, cards #121212/#1B1B1B, hairline
  #262626, inverted primary button. Stamp and verify colours are re-tuned to stay AA on black (#FF6B5E, #3FD99A).
  Canvas/SVG effects read colours from CSS variables (`components/fx/theme.ts`) so they follow the theme live.
- **"One signature, one claim"** (home) and **/docs/security** show eight signing guards; each result is read from QIE
  mainnet at render (`lib/chain.ts`: EIP-712 domain separator vs expected, nonce, `locked`, role holders, totals). If the
  read fails, the section is omitted rather than showing a stale or invented value.
- **/docs/architecture** draws each concept as an original animated SVG (`Flow`, `Frontier`, `Sequence`) whose captions
  carry live values from `/stats`, the registry and chain reads. The frontier animation is labelled a simulation of the
  rule; the real checkpoint is printed beside it.
- **/docs/legal** states only facts that hold in code and hosting: no cookies/analytics, server request logs, in-memory
  rate-limit buckets, contracts MIT, no repository licence file yet, no third-party audit. No company or contact invented.
- Writing the docs from source caught two wrong first drafts: claims are open to any wallet (owner() decides
  owner-verified vs self-declared; it does not gate the claim), and soulbound blocks transfers, not approvals.

## D-029 — Corrections from the outside review of the build report (2026-11-29)
- **CLI/SDK default URL** was `https://api.roski.xyz/api/v1`, a domain Roski never had, so `npx roski` failed even from
  a clone without `ROSKI_API_URL`. Default is now the live API. SDK test updated first (3 red) → fix → 7/7 green.
- **npm:** `@roski/sdk` and `@roski/cli` are `private` and unpublished. Every doc now says the CLI runs from a clone.
  Publishing needs the owner's npm account and is the owner's call.
- **`roski-demo` signer:** the report said all four claims came from the owner wallet; the demo claim was sent by
  the deployer (after it renounced its roles). The report now says so, with the block numbers.
- **LICENSE:** MIT added at the repository root, matching the contracts' SPDX headers; the legal page updated.

## D-030 — Nominate Tier: RoskiDirectory, tiers and the directory (2026-11-29)
Owner brief "Nominate Tier v1.0", with three owner decisions after recon:
- **Tier from `resolve().ownerVerified`, not from "has a passport".** The brief mapped every passport to OWNER; that
  would label `buildpassport`, `validatornames` and `roskigate` (self-declared on chain) as owner-verified. A passport
  without an owner match is tier 1 SELF-DECLARED. ATTESTED uses BuildPassport's existing `attested` flag rather than a
  second attestation counter.
- **`name_source` unchanged.** It already exists with `passport|token|explorer|none`; the directory adds `tier` and
  `tier_source` (`passport|proposal|derived|null`) instead of redefining it.
- **No ecosystem sweep.** No address list exists, and naming other teams' contracts without them is against R6.
- **Design kept** (dark mode, Inter Tight, AA colours) instead of the brief's frozen token list; tier chips use the
  existing palette. Home figures render static, as the brief asked.
- Labels 3–32 bytes of `[a-z0-9-]`, no edge hyphen, not `0x`+hex; proposals only for addresses with code (a contract
  may name itself from its constructor). Admin set at construction to the owner wallet.
- `resolve()` is read as raw words with a length check so `tierOf` never reverts (also removes Slither's Medium
  `unused-return` that the try/catch form raised).
- New response fields default to `null` in the shared schema so a web/SDK build never rejects an older API response
  during a staggered deploy.

## D-031 — Builder Profiles and the Roski Lattice (2026-11-29)
Owner brief "Builder Profiles", after recon and four owner decisions:
- `first_seen`: the contracts table holds block numbers only, and block timestamps are kept for 72 h. The API returns
  `first_seen_block` (earliest creation block) plus `first_seen` read once from chain and cached; null if the RPC fails.
- Coverage disclosed: deployers are known only for contracts our indexer saw being deployed (80 of 334 at recon).
- Tiers are passport-based: live passport + owner match → owner_verified, other live passport → self_declared, the
  rest (proposals included) → unnamed.
- `/directory` gains a small "by 0x…" builder link from a new additive `creator` field; no new column.
- `display_name` is the builder address's own passport name, else null (Roski has no wallet names).
- Responses keep the API's `{data, meta, error}` envelope (repo convention wins).
- Geometry fixes to the brief, each with a test: plates fill from the top spoke (`spoke = (i + 4) % 6`) so a single
  contract sits on the top spoke as the brief requires; plates rotate by θ + 90° so the long edge is tangential; outer
  struts start at the inner plate's outer edge so no strut crosses a plate; the empty slots are drawn as a faint frame.
- Invalid addresses are rejected before any streaming boundary, so the status is a real 404.

## D-032 — Roski Atlas: the live wallet ↔ contract map (2026-11-29)
Owner request: an interactive, zoomable relationship map of QIE ("like a bubble map"), with a home-page title.
- **Data** (`GET /api/v1/atlas`): every contract in the registry; every wallet that called a contract inside the
  indexed 72 h window or deployed one our indexer saw; one call link per wallet/contract pair with a count, one deploy
  link per known creator. A creator that is itself a contract stays a contract node. Cached 60 s per indexed block.
- **Layout**: hand-written deterministic force simulation (`lib/atlas-sim.ts`, no dependency, no randomness): repulsion,
  springs, collision, and one anchor per connected cluster so clusters settle as islands. Runs on animation frames only
  until it cools, then stops.
- **Encoding**: size = activity (log scale); fill colour = cluster (structure, not a judgement; hues chosen away from the
  tier green/amber); a green or amber ring = the Roski tier; dashed outline = source not published. Copy says it shows
  connection, not trustworthiness.
- **Interaction**: drag bubbles, drag to pan, wheel/pinch/buttons to zoom, hover to light neighbours, click for a panel
  of relationships, search, toggles for wallets / calls / deploys / unlinked contracts, keyboard pan and zoom. The home
  preview needs Ctrl/⌘ + scroll to zoom and lets a one-finger swipe scroll the page, so it never traps scrolling.
- This page draws circles; the "no circles" rule belongs to the Builder Lattice only.

## D-033 — Atlas: Roski's own shapes and controls (2026-11-29)
Owner feedback: the round-bubble look was too close to an existing product. Contracts are now pentagons and wallets
rounded rectangles with a slot mark; the on-map zoom/fit/release buttons are removed (scroll, pinch, drag, double-click
and the keyboard remain; the map still fits itself when the layout settles). Controls follow the owner's reference
sites: a rounded search field with an icon and a "/" shortcut, and a dark segmented multi-toggle whose active options
are raised pills with a shape glyph. All copy now says nodes and shapes, not bubbles.

## D-034 — Atlas: contracts as living cells (2026-11-29)
Owner request: keep the wallet rectangles; draw contracts as circles that feel alive (jellyfish, blood cells) and stay
in place, with a different kind of circle per category. `lib/atlas-cell.ts` (tested): the membrane ripples with two
slow travelling waves (3 and 5 lobes) bounded to ±9% of the radius, the whole cell breathes ±3%, and each address has its
own phase. Positions never change from the animation. Owner-verified = cell with a drifting nucleus (green membrane),
self-declared = double membrane (amber), proposed = flagella, no Roski name = jelly with an inner bell; source not
published = dotted membrane. The loop pauses when the map is off-screen or the tab is hidden, and draws once, still,
under prefers-reduced-motion.

## D-035 — Motion pass: dock navigation, spring cursor, gliding lists (2026-11-29)
Owner references: ui-layouts Mac-Genie (dock), cursify Canvas Cursor, aurabulk leaderboards.
- Home Atlas preview zooms with the plain wheel, like /atlas (the Ctrl/⌘ requirement and hint are removed, at the
  owner's request). One-finger swipes on phones still scroll the page.
- Navigation behaves like a desktop dock (`components/fx/dock.tsx`): links swell up to 16% by distance to the cursor
  and settle back; an accent dot marks the current page. Fine pointers only; off under reduced motion.
- Cursor (`components/fx/canvas-cursor.tsx`): Roski's own implementation of the spring-chain trail technique (16 strands
  × 34 nodes, warm hue drifting around the stamp red; additive in dark, normal blend in light). The cursify source was
  read for behaviour only — the repository carries no licence file, so none of its code is used. Draws only while the
  strands move; fine pointers only; off under reduced motion.
- Lists (`components/fx/glide-list.tsx`): rows rise in with a 32 ms stagger and one highlight glides between rows
  (home "Most active", /explore, /directory). Stats count up (home, directory, atlas) with the real value in the DOM
  for screen readers and tests.
- aurabulk.xyz and cursify.ui-layouts.com do not resolve from the build sandbox; the leaderboard motion follows the
  owner's description, not a viewed page.

## D-036 — Signing desk, vital signs, explorable diagrams, segmented filters (2026-11-29)
Owner request, built with the frontend-design guidance (one orchestrated moment, motion that answers the reader).
- Home "One signature, one claim" is now the signing desk: the live EIP-712 message beside the eight protections;
  selecting one lights the exact fields it guards. A single guided tour runs the first time the desk is seen; any
  click hands control to the reader and the tour never restarts on its own (a first build restarted it after a click
  that scrolled the desk into view — caught on screenshot, fixed).
- /status leads with a heartbeat that beats on each block the indexer commits (polled every 4 s), lag against the 12 and
  500 thresholds, and RPC latency samples labelled as taken while the page is open; the eight checks stay, each with a
  light and a plain note.
- Architecture and security diagrams are explorable (hover, tap or tab a box: its links light, a note explains it);
  the claim sequence steps, plays and pauses; the frontier can pause and hold one batch to show the checkpoint waiting.
- Explore and Directory filters use the Atlas's segmented control (links, so filters stay shareable).
- axe caught unselected desk rows at 45 % opacity (contrast) and diagram aria-labels that differed from visible text;
  both fixed (dimming removed; visible text is the accessible name).

## D-037 — Builder Atlas and the drifting dot field (2026-11-29)
- Every builder page with known deployments shows "This builder on the Atlas": the builder, every contract it
  deployed and every wallet that called them (`lib/atlas-subgraph.ts`, tested), fully interactive, opening with the
  builder selected.
- Behind every Atlas map sits a braille dot field (`components/fx/ascii-field.tsx`) that drifts on its own: three wave
  sources on slow independent paths; no pointer input. Roski's own implementation of the wave-interference technique
  read in cursify's "delicate ASCII dots" (no licence file there, so no code reused). The first build cost the map
  ~70 % of its frame rate (one fillStyle per glyph); batching into six opacity levels, 18 px cells and 12 fps brought it
  to 44 fps vs 56 without the field in the same software-rendered test. Paused off-screen and in hidden tabs; a still
  frame under reduced motion.

## D-038 — Builder pages show only the Atlas; slower blue dot field (2026-11-29)
Owner request. The Roski Lattice (D-031) is removed from builder pages along with its component, geometry module and
10 tests (no other page used them); the builder's Atlas now sits directly under the stats, with a plain empty state
when no deployments are known. The tier labels the contracts table needs live in `lib/builder-tier.ts`. The dot field
behind every Atlas drifts at 30 % of its former speed and redraws at 20 fps for smaller, smoother steps, in blue
(#60A5FA on dark, #2563EB on paper).

## D-039 — getLogs chunks of 10,000 blocks (2026-11-30)
QIE's RPC rejects `eth_getLogs` spans wider than 10,000 blocks ("maximum [from, to] blocks distance: 10000"), measured
while adding the RoskiEndorse sync. The passport and directory syncs chunked at 50k; they only worked because both were
already near head. All three syncs now share `LOG_CHUNK = 10_000`, so a core that falls far behind catches up instead
of failing every retry. Endorse sync also asks for one topic per call (two calls per chunk), per the RPC's limits.

## D-040 — The endorsement ranking lives in the directory (2026-11-30)
Owner decision. A separate /leaderboard page duplicated the directory with one extra number, and while mainnet has no
endorsements it was an empty page in the main nav. The directory now has an Endorsed column and a "Most endorsed"
filter (`/directory?filter=endorsed`, ranked by weighted then total endorsements, one page of up to 100, no cursor).
`/leaderboard` permanently redirects there so old links keep working; `GET /api/v1/leaderboard` stays for API users.
Learn takes the freed nav slot.

## D-041 — The Atlas dot field is red (2026-11-30)
Owner request. The drifting braille field behind the Atlas (D-037, D-038) now uses the site accent instead of blue:
`#ff2e36` on dark, `#c42b20` on light, at the same low opacity, so it matches the red theme and stays behind the map.

## D-042 — Faster pages: cached home, ranked RPC endpoints, navigation feedback (2026-11-30)
The home page took about 2 s on every visit: six API calls, then a second live resolve, then seven direct RPC reads,
all uncached and in sequence. It is now cached and re-rendered in the background (revalidate 10–15 s), as are
/docs/architecture and /docs/security; each still names the block its figures were read at. QIE has six public RPC
endpoints whose latency differs 4× (0.2–1 s measured); the API's live reads (resolve, check, builder) now go to the
fastest of `QIE_RPC_URLS` with failover (`rpc/multi.ts`), and the site's own chain reads use viem `fallback` with
latency ranking. The indexer stays on one endpoint so its head never steps backwards. A thin progress bar starts on
every internal click. A root loading.tsx was tried and dropped: it hid page content from clients without JavaScript
and turned malformed-address 404s into 200s; middleware now returns a real 404 for malformed addresses on all four
address pages. The search and scan inputs read the box itself on submit and work as plain GET forms before hydration.

## D-043 — An unreachable RPC never takes the API down (2026-12-02 incident)
At 04:23 UTC the QIE endpoint the indexer used served an expired TLS certificate. The indexer gave up after 10
boot attempts (about 4 min) and exited; the API shares the process, so it went down too, and Railway (restart policy
ON_FAILURE, max 10) stopped restarting it. The API returned 502 for about 12.5 h until a manual restart at 17:03.
Now: the indexer retries for as long as it takes (backoff to once a minute); the stall watchdog logs instead of
exiting; main.ts restarts a stopped indexer after 60 s without touching the API; the indexer and syncs use the
configured endpoint first and fail over to the other QIE endpoints (`createMultiRpc(..., { sticky: true })`); Railway
restart policy is ALWAYS. Verified locally with a dead primary endpoint: API up at once, indexer kept going on rpc5.

## D-044 — Gaps are filled in later and age out with the window (2026-12-02)
A batch that fails 5 times becomes a gap and the frontier passes it (§9.1). Nothing ever re-fetched them, so after the
D-043 outage production showed 9 gaps and every API response said `partial: true`. Now the indexer re-fetches one
in-window gap per pass (`fillGap`): the blocks are written only if they join the stored neighbours on both sides
(parent hashes), the checkpoint and window are left alone, and a gap that still fails is retried 10 minutes later.
Gaps entirely below the rolling window are deleted when the window rolls and no longer counted.
