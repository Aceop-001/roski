# Deployments

Sequence (owner rule, D-003): **local → QIE testnet → testnet acceptance → QIE mainnet only after explicit owner approval.**

| Stage | Status |
|---|---|
| 1. Local (anvil) | **done** — rehearsal below |
| 2. QIE testnet | **blocked** — testnet RPC URL / chain id / explorer not confirmed from an official source; QIE hosts not allowed by this sandbox's network policy; no testnet deployer key provided |
| 3. Testnet verification + acceptance | not started |
| 4. QIE mainnet | not started — requires explicit owner approval; `Deploy.s.sol` refuses chain 1990 without `ROSKI_MAINNET_APPROVED=true` (D-006) |

## Stage 1 — LOCAL anvil rehearsal (not a public network; these hashes exist nowhere else)

anvil (Foundry 1.5.1), `--hardfork shanghai`, chain id 31337, deployer = anvil dev account #0
`0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` (public well-known test key, local only). 2026-11-28.

| Step | Address | Tx hash | Receipt gasUsed |
|---|---|---|---:|
| Deploy `BuildPassport` (block 1) | `0x5FbDB2315678afecb367f032d93F642f64180aa3` | `0xa3189228a3808b13d471c68d0d2916e7f60b84f7aab622600a96524f04e87af3` | 2,931,459 |

`script/ClaimDemo.s.sol` then deployed five `DemoTarget`s (owner() = claimant) and broadcast 12 txs, all `status 0x1`:

| Name | Target | claim gasUsed |
|---|---|---:|
| roski-demo-1 → revoked → re-claimed as `roski-demo-1b` | `0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512` | 270,896 / revoke 49,292 / re-claim 161,703 |
| roski-demo-2 | `0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9` | 219,584 |
| roski-demo-3 | `0x5FC8d32690cc91D4c39d9d3abcBD16989F875707` | 219,596 |
| roski-demo-4 | `0xa513E6E4b8f2a923D98304ec87F64353C4D5C853` | 219,596 |
| roski-demo-5 | `0x8A791620dd6260079BF849Dc5567aDC3F2FdC318` | 219,584 |

Receipt gasUsed is the full transaction cost (21k intrinsic + calldata + execution − refunds), so it is not comparable
to `docs/GAS.md`, which reports execution gas only.

On-chain checks with `cast` against that node (§15 DoD contract items):

| Check | Result |
|---|---|
| `locked(id)` for the re-claimed id | `true` |
| `ownerOf(id)` after revoke → re-claim | `0xf39F…2266` (same id, live again) |
| `supportsInterface(0xb45a3c0e)` | `true` |
| `transferFrom` of a passport | reverted `0xa4420a95` = `Soulbound()` |
| `resolve(T1)` | claimed `true`, owner `0xf39F…2266`, attested `false`, ownerVerified `true`, revoked `false` |
| `nameOf(T1)` / `revocations(T1)` | `"roski-demo-1b"` / `1` |
| `totalClaims` / `balanceOf(deployer)` | `5` / `5` |
| `tokenURI(id)` | decodes to valid JSON with name, contract, owner, attested, claimedAt, revocations |
| Mainnet guard on a local anvil with `--chain-id 1990` | `Deploy.s.sol` reverted "mainnet deploy needs explicit owner approval"; deployer nonce stayed `0` (nothing sent) |

Source verification (§5 M3) cannot be rehearsed locally — it needs the explorer's API.
