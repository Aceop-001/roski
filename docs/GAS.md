# Gas — BuildPassport (M2)

solc 0.8.24, optimizer 200 runs, EVM shanghai, Forge 1.5.1. Source of truth: `test/BuildPassport.gas.t.sol`
(`forge test --match-path test/BuildPassport.gas.t.sol -vv`).

**Method.** Each operation runs alone in its own test function, with every precondition built in `setUp`, so the
measured call meets cold accounts, cold slots and clean original values — the pricing of a standalone transaction.
Figures are the call's execution gas: they **exclude** the 21,000 intrinsic cost, calldata cost and end-of-tx refunds.
Targets are owner-verified (`owner()` returns the claimant), i.e. `_control` runs its full path.
`vm.cool` was rejected after a probe showed it leaves the account warm and keeps same-transaction SSTORE pricing.

| Operation | Measured | Ceiling | Spec §6.9 figure | Status |
|---|---:|---:|---:|---|
| claim, first (holder's first, 9-byte name) | 253,821 | 270,000 | 249,770 | pass |
| claim, repeat (same holder, second contract, 13-byte name) | 203,562 | **215,000** (D-005; spec 200,000) | 172,037 | pass |
| re-claim after revoke | 158,682 | — | — | recorded |
| revoke | 47,276 | 75,000 | 68,495 | pass |
| attest | 17,096 | 35,000 | 31,934 | pass |
| resolve (live `owner()` probe) | 20,974 | **22,000** (D-005; spec 15,000) | 12,115 | pass |
| nameOf | 11,145 | — | 11,160 | recorded |

Bytecode: runtime **12,662 B**, initcode **14,019 B** (limit 24,576 B). Spec: 12,057 / 13,397.

Decomposition (experiments, code restored afterwards):

- `resolve` with the `_control` probe removed: **15,070** — over 15,000 before the probe; the probe adds ~5.9 k
  (cold target account + its `owner` slot). A cold `resolve` cannot meet 15 k with any storage layout.
- `claim` repeat with `_control` removed: 197,924 — the probe adds ~5.6 k.
- first − repeat = 50,259 ≈ three zero→non-zero writes (balance, nonce, `totalClaims`, ~17 k each). The spec's own
  pair differs by 77,733, which three slots cannot explain; its figures were most likely taken with partly warm state.
- `Claim` is 128 bytes = 4 slots (`forge inspect … storageLayout`), so §6.9's structural-fault trigger does not apply.

For reference, `forge test --gas-report` (partly warm, not used for ceilings): claim max 269,981, revoke 49,292,
attest 31,548, resolve 13,339, nameOf 3,598.

# Gas — ValidatorNames (v3 P4)

Same method as above (`test/ValidatorNames.gas.t.sol`, one contract per operation, preconditions in `setUp`, 11-byte
name). Execution gas only.

| Operation | Measured | Ceiling | Prompt figure | Status |
|---|---:|---:|---:|---|
| attest, typical (registry `count` already > 0) | 113,828 | **115,000** (D-023) | 90,000 | pass |
| attest, first ever (`count` 0 → 1) | 130,928 | 132,000 (D-023) | — | pass |
| release | 28,856 | 40,000 | 40,000 | pass |
| nameOfValidator | 11,022 | 12,000 | 12,000 | pass |

Why 90,000 cannot hold with the prompt's own storage layout: a typical attest writes four fresh slots (`nonces`,
`nameOwner`, `_names` for a name ≤ 31 bytes, `namedAt`: 4 × 22,100 = 88,400) and updates `count` (5,000) — 93,400 before
the signature check, the name loop, hashing or the event. Experiment (code restored): packing `nonce` + `namedAt` into
one slot measured **91,955** — still over 90,000, and it changes the prompt's declared layout. Not adopted.
Bytecode: runtime **4,725 B**, initcode **5,680 B** (`forge build --sizes`). BuildPassport unchanged at 12,662 / 14,019 B.

# Gas — RoskiGate (v3 P6)

`test/RoskiGate.t.sol`. `isEligible(who, TIER_PRO)` with warm mocks, worst named path (validators call, then the
token): **4,830** (prompt ceiling 45,000). A dependency that burns gas is cut at 30,000 per call; a valid 88 KiB answer
costs the gate 41,477 in total (bound 50,000) because only two words of any answer are copied — the copy-everything
mutant measured 73,991. Runtime **1,756 B**, initcode 2,143 B.
