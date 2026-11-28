# Audit evidence (§15)

## Contract — M2 (local only, nothing deployed)

| Check | Command (in `packages/contracts`) | Result |
|---|---|---|
| Unit + fuzz | `forge test` | **49 passed, 0 failed** (42 functional incl. §6.9 tests 1–34, lifecycle suite, 2 D-001 order tests; 3 fuzz at 256 runs; 7 gas) |
| Coverage | `forge coverage --no-match-path test/BuildPassport.gas.t.sol --report summary` | `src/BuildPassport.sol`: lines **100 % (98/98)**, statements 99.26 %, branches 94.74 % (18/19), funcs 100 % |
| Static | `slither .` (Slither 0.11.6, `slither.config.json` filters `lib/` and `test/`) | **0 High, 0 Medium**, 2 Low, 2 Informational |

Gas suite is excluded from coverage because coverage compiles without the optimizer (resolve read 23,516 there).

Uncovered branch: `_control`'s `if (who == address(0)) return false;` — unreachable by construction (claim passes
`msg.sender`, which must equal a non-zero ECDSA signer; resolve calls it only when `claimed`, i.e. owner ≠ 0). Kept
because it is §6.5 verbatim.

### Slither — `src/BuildPassport.sol`

| Impact | Detector | Disposition |
|---|---|---|
| Low | return-bomb (`_control`) | accepted: callee has 30 k gas, which bounds the return data it can produce; `ret.length != 32` rejects anything else |
| Low | timestamp (`claim` deadline) | accepted: deadline is intended to be wall-clock; ±seconds of validator drift is harmless |
| Info | assembly (`_control`) | accepted: §6.5 reads the raw word on purpose (`abi.decode` reverts on dirty bits) |
| Info | low-level-calls (`_control`) | accepted: the 30 k `staticcall` is the only external call (§14.9) |

A Medium `unused-return` on `ECDSA.tryRecover` (discarded error-detail word) was **fixed in code**, not suppressed:
step 7 now uses `ECDSA.recover` exactly as §6.4 writes it (see D-004).

### Slither — unfiltered (`lib/`, OpenZeppelin v5.0.2), not our code

Running without the config adds 1 High + 9 Medium, all inside OZ v5.0.2 and all in `lib/`: `incorrect-exp` and
`divide-before-multiply` in `Math.mulDiv` (the `^` is intended XOR in the modular-inverse step) and
`divide-before-multiply` in `Base64.encode`. Library code is pinned and not edited.

### Mutation checks (each run, then reverted)

| Mutation | Caught by |
|---|---|
| `whenNotPaused` modifier (pause before zero-address) | `test_order_zeroAddressCheckedBeforePause` |
| pause check removed | `test_order_pauseCheckedForValidAddress`, `test_23_…` |
| pause check after nonce use | `test_order_pauseCheckedForValidAddress` (`Expired() != EnforcedPause()`) |
| re-claim without re-mint | `test_lifecycle_claim_revoke_reclaim` |
| `tokenId` assigned late | 6 tests incl. `test_28_exactTokenId` |
| `abi.decode` in `_control` | `test_30_dirtyOwnerWord` |

## Seed — M5 (QIE mainnet explorer, read-only), 2026-11-28

| Check | Result |
|---|---|
| `npm run test -w @roski/core` | **22 passed** (DB 14 + seed 8: walk/lowercase/contracts-only, cursor resume, retry, atomic page commit, idempotent re-run, passport name kept, enrich fill-nulls, enrich insert) |
| `/addresses` walk | `seed_status=complete`, 2,868 pages, 0 page failures, 33.5 min (log every 50 pages) |
| `/smart-contracts` pass | 5 pages, 222 rows: 12 updated, 210 inserted (D-011) |
| `seed_contract_count` / `contracts_total` (`COUNT(*)`) | **290** |
| verified / with compiler_version / named / proxies | 227 / 222 / 230 / 9 |
| malformed addresses (not lowercase or ≠ 42 chars) | 0 |
| explorer's own counters (third-party, not ours) | 982 contracts, 222 verified, 158,480 addresses |
