# Roski — full build report for review against the QIE hackathon criteria

**Prepared 2026-11-29 07:46 UTC.** Repo: <https://github.com/Aceop-001/roski> (public), head `4e251c3`.
Live site: <https://roski.vercel.app> · Live API: <https://roski-core-production.up.railway.app/api/v1>.
Every figure below was produced by a command run on 2026-11-29 or read live at the time above. Full logs are in
`docs/AUDIT.md`; every transaction is in `docs/DEPLOYMENTS.md`; 28 recorded decisions are in `docs/DECISIONS.md`.

> **Scope of claims.** Roski is live on **QIE mainnet (chain 1990)**. It moves no money: there is no payment,
> settlement, token or fee anywhere in it. Deadline in the brief: **2026-11-30 22:59 UTC**.

---

## 1. One-line pitch

**Roski gives every QIE contract a verifiable name and owner.** A soulbound on-chain passport binds one unique name
to one contract address; at claim time the contract's own `owner()` is checked, so the passport says plainly whether
the owner proved control (**owner-verified**) or not (**self-declared**).

## 2. The problem it solves

On QIE, a deployed contract is a hex address. Explorers show whether *source code was published*, which people
misread as "safe" or "the real project". Nothing on chain says **who owns it**, and nothing stops a copycat from
using a familiar name. Roski adds that missing layer, and keeps "source published" and "owner verified" as two
separate facts. It never calls a contract "safe" or "unverified".

## 3. What is live on QIE mainnet

### 3.1 Contracts — deployed and source-verified on the QIE explorer

| Contract | Address | Deploy tx | Explorer verification |
|---|---|---|---|
| `BuildPassport` | [`0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7`](https://mainnet.qie.digital/address/0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7) | [`0xb778e67c…3242`](https://mainnet.qie.digital/tx/0xb778e67cf9b5209d4c3bc1d2a248c62fbdacac35d7d9487f2e4b599077003242) (block 12,248,320) | Pass – Verified |
| `ValidatorNames` | [`0x2035dCe456B5B74C563a86FbDB036541b2bE1CA6`](https://mainnet.qie.digital/address/0x2035dCe456B5B74C563a86FbDB036541b2bE1CA6) | [`0xea20a583…c1e8`](https://mainnet.qie.digital/tx/0xea20a583cad55715477187435ed075d0c9245caa07e0c0f69043a6947216c1e8) | Pass – Verified |
| `RoskiGate` | [`0xb3022B4736BD2AEC04F4662eB7661886C4B6F650`](https://mainnet.qie.digital/address/0xb3022B4736BD2AEC04F4662eB7661886C4B6F650) | [`0x73c288ec…f499`](https://mainnet.qie.digital/tx/0x73c288ecf95e537e2219563e71b32c6d946ac48ff4814673214dcb846cc1f499) | Pass – Verified |

**Authority handover (on chain):** a throwaway deployer `0x656d…9178` granted admin, attestor and pauser roles to
the owner wallet `0x0FdE…6007`, then renounced all three (6 txs, listed in `docs/DEPLOYMENTS.md`). Read live from
chain today: deployer admin = **false**, owner admin = **true**.

**RoskiGate wiring, read live today:** `proThreshold` = 25,000,000 (25 QUSDC, 6 decimals), `qusdc` =
`0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5`, `qieIdResolver` = `0x76ec8ed377cC0d36D1B48027ac7892Ec6799171E`.

### 3.2 Passports on mainnet — 4 (`totalClaims` = 4)

| Name | Contract | Status | Claim tx |
|---|---|---|---|
| `roski-demo` | [`0x96466aff…feae0`](https://mainnet.qie.digital/address/0x96466aFf3fd5602cEA0563BeC105E049A56FEAE0) | **owner-verified** | [`0x9a99a3f8…3d9c`](https://mainnet.qie.digital/tx/0x9a99a3f807b4ca5b9508b9754c7dac6a8fe3ba51a51dd17e8a6a86a6d4f83d9c) |
| `buildpassport` | BuildPassport | self-declared | [`0x393aff17…1eba`](https://mainnet.qie.digital/tx/0x393aff1702f3d5df0619caec8a6412cb3690d072d9dcfa578c97500856511eba) |
| `validatornames` | ValidatorNames | self-declared | [`0x98002c98…46ef`](https://mainnet.qie.digital/tx/0x98002c98c518887bb3cfc4a307dc41beb57df13e1a7f57ccd4cc1125f67146ef) |
| `roskigate` | RoskiGate | self-declared | [`0x29b7c60d…8e71`](https://mainnet.qie.digital/tx/0x29b7c60d848b49e360abbd530c332c7860c6e01b6d8fe4071f3ba4f25fda8e71) |

All four are Roski's own contracts. **Who signed each claim (sender of the claim tx):**

| Name | Claim signed by |
|---|---|
| `buildpassport`, `validatornames`, `roskigate` | owner wallet `0x0FdE…6007`, **through the live website** |
| `roski-demo` | the throwaway **deployer** `0x656d…9178`, from `script/ClaimOwnedDemo.s.sol` (block 12,248,954) |

`roski-demo` is a one-line demo contract whose `owner()` is the deployer, so the deployer's claim is correctly
**owner-verified**, and the passport is held by the deployer (soulbound). This claim came ~500 blocks **after** the
deployer renounced its three roles (block 12,248,429). Renouncing removes Roski authority, not the ability to send
transactions: the deployer holds **no role** on any Roski contract (read live: admin = false), and claiming needs none.
The three Roski contracts are self-declared because they use role-based access and have no `owner()` to match — the
label is correct, not a failure.

### 3.3 Live indexer and registry (read 07:45 UTC)

| Figure | Value |
|---|---|
| Head block / indexed through | #12,253,017 / #12,253,017 (**lag 0**) |
| Rolling window held | 71,682 blocks (72 h at QIE's measured 3.616 s block time) |
| Contracts in the registry | **331**, of which 247 have published source |
| Gaps / reorgs (24 h) | 0 / 0 |
| RPC p95 | 950 ms |
| `/health` | **200** |

## 4. Architecture

```
QIE mainnet ──blocks──▶ Indexer + API (Fastify 5, SQLite WAL, Railway, persistent volume) ──▶ Website (Next.js 15, Vercel)
QIE explorer ──seed──▶          │                                                         ──▶ SDK + CLI (from a clone)
                                └──▶ REST /api/v1 (8 routes, OpenAPI 3.1) + SVG badge      ──▶ Badge
Wallet ──EIP-712 sign + claim tx──▶ BuildPassport (soulbound ERC-721 + ERC-5192) ──staticcall owner()──▶ target contract
Other protocols ──isEligible(who, tier)──▶ RoskiGate ──▶ BuildPassport / ValidatorNames / QUSDC / QIE ID
```

Each concept is drawn as a live animated diagram at <https://roski.vercel.app/docs/architecture>.

- **BuildPassport:** token id = contract address (one passport per contract). EIP-712 domain pinned to
  {Roski, 1, chain 1990, passport}; per-wallet nonce; 30-minute deadline; `recover(sig) == msg.sender`. Soulbound:
  every wallet-to-wallet transfer reverts. Revoke burns and frees the name; only the last holder can re-claim.
  On-chain reverse lookup: `resolve(address)`, `nameOf(address)`.
- **ValidatorNames:** a validator names its own signing key with a signature from that key. No relayer, no admin,
  no upgrade path. Shares one `NameRules` library with BuildPassport.
- **RoskiGate:** read-only `isEligible(who, tier)` other contracts call. Tier 1 Named · Tier 2 Named + ≥ 25 QUSDC ·
  Tier 3 Pro + QIE ID or validator name. Every dependency call is a 30,000-gas staticcall; the gate never reverts.
- **Indexer:** batches of 5 blocks fetched in parallel; the checkpoint moves only over a contiguous run, one SQLite
  transaction per batch; reorgs detected by parent hash and rolled back; the 72 h window is pruned in the same
  transaction.
- **Look-alike warnings:** `/check` normalises look-alike characters (0→o, 1→l, rn→m …) and warns on digit swaps,
  hyphen-only differences, prefixes and edit distance ≤ 2.

## 5. Product surface — what a judge can try in 5 minutes

| Surface | Link / command |
|---|---|
| Home (live stats, live signing-security checks read from chain) | <https://roski.vercel.app> |
| Registry | <https://roski.vercel.app/explore> |
| Checker — owner-verified passport | <https://roski.vercel.app/check/0x96466aff3fd5602cea0563bec105e049a56feae0> |
| Claim flow (connect wallet, sign EIP-712, one tx) | `/claim/<address>` on the site |
| Docs: API & SDK, Architecture, Security, Legal | <https://roski.vercel.app/docs> |
| Status | <https://roski.vercel.app/status> |
| API | `curl https://roski-core-production.up.railway.app/api/v1/check/0x96466aff3fd5602cea0563bec105e049a56feae0` |
| CLI (**from a clone — not published to npm**) | `git clone https://github.com/Aceop-001/roski && cd roski && npm ci && node packages/cli/bin/roski.mjs check 0x96466aff3fd5602cea0563bec105e049a56feae0` (exit 0/1/2 so CI can gate a deploy) |
| On-chain gate | `RoskiGate.isEligible(address, 2)` from any contract |

Light and dark themes; works at 390 px with no horizontal overflow on any top-level page.

## 6. Quality evidence (fresh runs, 2026-11-29)

| Check | Result |
|---|---|
| Contracts — `forge test` | **91 passed, 0 failed** (unit, fuzz, gas budgets) |
| Indexer + API — `npm test -w @roski/core` | **127 passed** |
| Website — `npm test -w @roski/web` | **30 passed** |
| SDK / CLI | **7 / 6 passed** |
| E2E + accessibility (Playwright + axe, 390 and 1440 px) | **6/6**; axe **0 critical / 0 serious** on 10 pages in light **and** dark |
| Typecheck / lint | 0 errors / 0 errors |
| Coverage (BuildPassport) | lines 100 % (98/98), branches 94.74 % |
| Static analysis (Slither 0.11.6) | 0 High, 0 Medium on all three contracts |
| Mutation checks | every listed mutation on identity paths turned the suite red (one gap found and fixed) |
| Lighthouse 13.6 mobile | `/` perf 90 · `/docs/architecture` 98 · earlier `/check` 94–97, `/explore` 98–99; accessibility, best practices, SEO **100** |
| Secrets | private key and internal token absent from all 55 commits (checked before making the repo public) |

**Total: 261 automated tests + 6 E2E.** No third-party audit has been done; these are our own runs.

## 7. Judging rubric (from the brief) — self-assessment with evidence

| Criterion (weight) | Evidence | Honest gaps |
|---|---|---|
| **Innovation (30)** | Identity layer QIE lacks: soulbound name bound to the contract address itself; owner check at claim time with an honest two-level label; validator names signed by the validator key; an on-chain gate other protocols can call; look-alike defence built into the checker. | Prior art exists on other chains (ENS reverse records, Etherscan labels); the wedge is owner-checked, contract-bound, soulbound names plus a callable gate on QIE. |
| **Technical quality (25)** | 3 verified mainnet contracts; 261 tests + E2E; 100 % line coverage on BuildPassport; Slither clean; mutation-tested; in-order reorg-safe indexer; rate-limited API; 28 recorded decisions. | Single indexer process + SQLite by design; admin roles on one EOA (no multisig/timelock). |
| **UX (15)** | One-signature claim with readable EIP-712; one-answer checker; light/dark; live animated architecture; axe 0 serious; Lighthouse a11y 100. | No demo video yet. |
| **Mainnet integration (15)** | Everything on chain 1990: contracts verified, 4 passports, live indexer at lag 0 over 331 contracts, gate wired to mainnet QUSDC and the QIE ID resolver. | Only Roski-owned contracts are named; no validator name on mainnet yet. |
| **Business potential (15)** | API/SDK/CLI/badge let wallets, dapps and CI ask "who is this contract?" in one call; `RoskiGate` tiers give protocols an identity-gated allow-list. | No revenue model and no external users yet; `/pricing` not built. |

## 8. Gaps against the v3 definition of done

| # | Item | Status |
|---|---|---|
| 1 | BuildPassport unchanged | ✅ |
| 2 | Three contracts verified on mainnet | ✅ 3/3 |
| 3 | Public URL live, `/health` 200 | ✅ |
| 4 | Rolling window within 71,681 + one batch | ✅ 71,682 |
| 5 | ≥ 10 named contracts, ≥ 3 owned by other teams | ❌ **4**, all Roski's own. Roski will not claim contracts it doesn't control |
| 6 | ≥ 1 validator named from a real validator key | ❌ needs a QIE validator operator |
| 7 | Real look-alike warning on a real pair | ⚠️ proven on testnet names (screenshots in `docs/evidence/`); the 4 mainnet names are not similar, so `/check` correctly shows none |
| 8 | Test minimums: contract ≥ 75, core ≥ 97, web ≥ 31, E2E ≥ 8 | ✅ 91 · ✅ 127 · ❌ 30 · ❌ 6 |
| 9 | Lighthouse ≥ 90, axe 0 critical | ✅ on measured pages; `/validators` does not exist |
| 10 | No hardcoded numbers in UI | ✅ every figure traceable to the API or a chain read |

**Not built:** P5 `/validators` (needs an authoritative QIE validator-set source), P8 `/directory`, P9 `/pricing`,
P10 ownership-drift detection, P11 RPC failover, P12 `/metrics` + scheduled backup. **Demo video:** not made.

## 9. Hackathon submission checklist

| Item | Status |
|---|---|
| Public repo, clean install (`npm ci`) | ✅ public since 2026-11-29 |
| Live URL | ✅ <https://roski.vercel.app> |
| Demo video | ❌ to do |
| Tests run with command and count | ✅ section 6 |
| On-chain proof | ✅ explorer links in section 3 |
| Money / settlement | Not applicable — Roski moves no money |
| Branch protection on `main` | ❌ owner to set in GitHub settings |
| Licence | ✅ MIT `LICENSE` at the repository root (added 2026-11-29) |

## 10. Risks

- **Adoption:** value grows with external claims; today 4 names, all ours, displayed honestly.
- **Key management:** admin, pauser and attestor on one EOA.
- **Single region, single process:** if the indexer falls behind, `/health` returns 503 and the site shows the lag.
- **QIE RPC:** the public gateway rejects block-pinned reads, so we use `rpc1mainnet`; no failover yet (P11).

## 11. Questions for the reviewer

1. With ~39 hours left, which matters more for the score: a demo video, or getting 3 external teams to claim their
   own contracts?
2. Is there an official QIE validator-set source (contract or endpoint) to build `/validators` on?
3. Should the remaining time go to P11 (RPC failover) and P10 (drift detection), or to `/pricing` for business
   potential?
4. Is a single-EOA admin acceptable for judging, or should roles move to a multisig before the deadline?
