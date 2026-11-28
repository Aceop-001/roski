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
