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
| Signature recovery | `ECDSA.tryRecover`; any recover error or wrong signer → `BadSignature()` | OZ 5 `recover` reverts with its own errors on malformed signatures; §6.4 step 7 wants `BadSignature` |
| Steps 6–7 in `_checkSignature` | internal helper | `claim` hit stack-too-deep; `via_ir` rejected because it changes the compile settings M3 verifies against |
| `tokenURI` JSON | `name`, `description`, attributes `contract`, `owner`, `attested`, `claimedAt`, `revocations`; built from two `string.concat` halves | spec says only "data:application/json;base64"; a single 15-argument `abi.encodePacked` overflowed the stack |
