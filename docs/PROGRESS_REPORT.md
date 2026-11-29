# Roski — progress report

**Prepared 2026-11-29 01:35 UTC** for an outside review. Repo: `github.com/Aceop-001/roski` (private), head `1db4c6d`.
Every figure below comes from a command that was actually run; the evidence for each is in `docs/AUDIT.md`,
`docs/DEPLOYMENTS.md`, `docs/GAS.md` and `docs/DECISIONS.md` (25 recorded decisions, D-001 … D-025).

> **Read this first.** Everything on-chain so far is on **QIE testnet (chain 1983)**. Nothing is deployed on QIE
> mainnet yet and there is **no public URL** yet. The v3 brief says *"Mainnet only. No testnet credit."* and marks
> mainnet deploy (P1) and public hosting (P2) as the two **P0-critical** items — both are still open, waiting on
> owner inputs (funding, wallet, hosting accounts). Deadline in the brief: **2026-11-30 22:59 UTC**.
> Roski moves no money. There is no payment or settlement of any kind.

---

## 1. The motive — what Roski is for

**The problem.** On QIE (as on most EVM chains) a deployed contract is a hex address. A user about to interact
with `0x3f43…5da5` has no reliable way to tell who stands behind it. Explorers show whether *source code* was
published, which people misread as "this is safe" or "this is the real project". Nothing on chain says **who owns it**,
and nothing stops a copycat from using a familiar-looking name.

**What Roski does.** It gives every deployed QIE contract a **verifiable name and owner**:

| Pillar (v2.3 brief §1) | Job it does |
|---|---|
| **Identity** | An on-chain, soulbound "passport" (`BuildPassport.sol`) binds one unique name to one contract. At claim time the contract's own `owner()` is checked: a match is **owner-verified**, anything else is honestly labelled **self-declared**. |
| **Registry** | A searchable list of QIE contracts with real activity measured by our own indexer, profiles, and a one-answer checker ("found / revoked / none"). |
| **Developer surface** | REST API, TypeScript SDK, CLI, SVG badge and docs, so wallets, dapps and CI pipelines can ask "who is this contract?" in one call. |

**Judging rubric the brief optimises for:** Innovation 30 · Technical quality 25 · UX 15 · Mainnet integration 15 ·
Business potential 15.

**v3 upgrade (second brief)** extends the same motive in four directions: names for **validators**
(`ValidatorNames.sol`), a contract other protocols call to **gate access on identity** (`RoskiGate.sol`),
**anti-phishing warnings** when a name looks like another, and operational hardening (rolling window, RPC failover,
ownership-drift detection, metrics).

**Design principle held throughout: honesty of data.** No placeholder numbers, every figure traceable to a row we
wrote or a live chain read, "indexed through block N" beside every number, "source published" and "owner verified"
shown as two separate facts, and Roski never calls a contract "unverified" or "safe".

---

## 2. Status at a glance

### v2.3 build — milestones M0–M14 (plus M10b): **all complete**, one commit or more each

| # | Milestone | Result |
|---|---|---|
| M0 | Monorepo bootstrap (npm workspaces, Foundry, OZ v5.0.2 pinned) | done |
| M1–M2 | `BuildPassport.sol` + 49 tests, 100 % line coverage, Slither 0 high/medium | done |
| M3 | Deploy: local rehearsal → **QIE testnet** deploy + 5 claims + revoke → re-claim | done on testnet; source verification blocked by the testnet explorer (D-007/D-008) |
| M4 | SQLite schema, migrations, views, online backup | done |
| M5 | Mainnet seed from the QIE explorer: **290 contracts** | done |
| M6 | Mainnet indexer, 72 h window, in-order checkpoint, reorg rewind | done |
| M7 | Passport event sync (testnet) | done |
| M8 | REST API v1 (8 routes) on live mainnet data | done |
| M9 | `/explore` registry UI | done |
| M10 / M10b | Profile, checker, and `/claim` (EIP-712 sign + tx) — proven by a **real testnet claim through the browser UI** | done |
| M11 | `@roski/sdk` + `roski` CLI | done |
| M12 | Design pass — Lighthouse mobile **99** on `/` and `/explore` | done |
| M13 | `/docs` generated from the live OpenAPI document + README | done |
| M14 | Playwright E2E + axe at 390 px and 1440 px | done |

### v3 upgrade — phases P0–P12

| Phase | Work | Priority in brief | Status |
|---|---|---|---|
| P0 | Preflight | must | **done** |
| P1 | Mainnet deploy + verify + 3 claims | **P0-critical** | **blocked — owner**: deployer `0x656dCd8563Eea4AdD1A60939f666D5e3725B9178` unfunded; owner wallet for the role handover not yet given |
| P2 | Public hosting (Railway + Vercel + domain) | **P0-critical** | **blocked — owner**: no hosting accounts/domain yet. Code pushed to a private GitHub repo |
| P3 | Rolling 72 h window | P1 | **done** (live mainnet acceptance) |
| P4 | `ValidatorNames.sol` | P1 | **done on testnet**; mainnet + a real validator signature pending |
| P5 | Validator sync + API + `/validators` page | P1 | **not started** — needs an authoritative validator-set source (otherwise any address could call itself a validator) |
| P6 | `RoskiGate.sol` | P1 | **done on testnet**; mainnet pending |
| P7 | Look-alike name warnings on `/check` | P1 | **done** (real warning on real testnet names) |
| P8 | `/directory` | P2 | not started (no dependency — next) |
| P9 | `/pricing` (read-enforceable tiers only) | P2 | not started (no dependency) |
| P10 | Ownership-drift detection | P2 | not started (no dependency) |
| P11 | RPC failover across QIE endpoints | P2 | not started (no dependency) |
| P12 | `/metrics` + scheduled backup | P2 | not started (no dependency) |

---

## 3. What was built, and how each part serves the motive

### 3.1 Identity — `BuildPassport.sol` (v2.3, frozen in v3)

- **Claim:** the claimant signs an EIP-712 message (name, contract, nonce, deadline) and sends one transaction. The
  token id **is** the contract address, so a contract can only ever have one passport. Names: 1–64 chars `a–z 0–9 -`,
  unique across Roski.
- **Honesty check:** during the claim the contract calls the target's `owner()` with a 30k gas cap. Match →
  `ownerVerified = true`; anything else (no `owner()`, revert, garbage) → self-declared. It never blocks the claim,
  it labels it.
- **Soulbound:** ERC-721 + ERC-5192 `locked = true`; transfers revert. **Revoke** burns and frees the name; the
  last holder can re-claim the same id.
- **On-chain reverse resolution:** `resolve(address)` and `nameOf(address)` — any contract can read the answer.
- **Owner's first directive (D-001):** in `claim()` the zero-address check runs first, then an explicit pause
  check; both orders are pinned by tests.
- **Motive served:** a name that is cryptographically tied to one address, can't be sold or transferred to an
  impersonator, and says plainly whether the owner proved control.

### 3.2 Registry — seed + indexer + API + web

- **Seed (M5):** 290 QIE mainnet contracts imported from the QIE explorer. The explorer's address list omits
  zero-balance addresses, so a second pass adds every *verified* contract (D-011).
- **Indexer (M6, upgraded P3):** reads QIE mainnet blocks, keeps exactly the last 72 h (71,681 blocks), detects new
  contract deployments (`eth_getCode` confirmed non-empty for 38/38 creations), handles reorgs and rate limits,
  commits one SQLite transaction per batch in strict block order. Counts are recomputed, never incremented.
- **API v1 (8 routes):** list/search/filter contracts, profile, transactions, `resolve`, `check`, badge, stats,
  OpenAPI. Unclaimed contracts answer `claimed:false` with HTTP 200 — never 404 — so integrators can call it for any
  address. Rate limited per IP (20 burst, 60/min) with a one-hop proxy rule that resists forged `X-Forwarded-For`.
- **Web (Next.js):** `/` · `/explore` · `/p/<address>` · `/check/<address>` · `/claim/<address>` · `/docs` ·
  `/status`. Each data page carries an "indexed through block N" freshness line.
- **Motive served:** people can find a contract by name, see real activity measured by us (labelled "ours" vs "QIE
  explorer"), and get one clear verdict about its identity.

### 3.3 Developer surface

- `@roski/sdk` (`resolve`, `getContract`, `listContracts`, `badgeUrl`), `roski` CLI (`resolve | check | list`, exit
  codes 0/1/2 so CI can gate a deploy on a live passport), SVG badge, `/docs` generated from the live OpenAPI file.
- **Motive served:** the identity answer is usable where decisions happen — in wallets, dapps and deploy pipelines.

### 3.4 v3 additions

| Addition | What it does | How it serves the motive |
|---|---|---|
| **Rolling 72 h window (P3)** | The indexed window now moves with the chain instead of growing. | Every "72 h" figure on screen is actually 72 h. Fixes a finding from our own architecture review (77,806 blocks held before → 71,682 after). |
| **`ValidatorNames.sol` (P4)** | A validator names its own signing key with an EIP-712 signature from that key; no relayer, no admin, no upgrade path. Shares one `NameRules` library with BuildPassport (fuzz-tested for identical behaviour). | Extends "who is behind this address" from contracts to the validators that secure QIE. |
| **`RoskiGate.sol` (P6)** | A read-only contract other protocols call: `isEligible(who, tier)` — 1 Named, 2 Named + ≥ 25 QUSDC held, 3 Pro + QIE ID or validator name. Never reverts; every dependency call is gas-capped and parsed defensively. | Turns Roski identity into something on-chain code can act on (e.g. allow-lists), without Roski holding funds or keys. |
| **Look-alike warnings (P7)** | `/check` warns in amber when a live name is one/two characters away from another, swaps letters for digits (`qu5dc`), only differs by hyphens, or contains another name. Advice, never a block; shows nothing when clean (no false "no issues"). | A naming layer creates an impersonation surface; this is the defence. |

---

## 4. On-chain evidence — QIE **testnet** (chain 1983)

| What | Address / tx |
|---|---|
| `BuildPassport` | `0xdF5C43c7667a76EbEDAE202d2cA7C494f385b598` — deploy tx `0xd4ed4298cd7d947d44291dddb2c60b052838bffb6c77c253b180f3782d199736` (block 10,019,292) |
| 5 contracts claimed, 7 claim txs (incl. revoke → re-claim of the same id, and one claim made **through the browser UI**: `0x0aa1604694d9e8d6ecded85d99b3660419e3f18fd4e99b06ada60d3777a31382`) | all hashes in `docs/DEPLOYMENTS.md` |
| `ValidatorNames` | `0x520d57519B8743B6741e9781a25d6ec2cf889C91` — tx `0x8a4679d732233959fa1754a36f73371698b02768dcd18f0ed6bbba166f216937`; test attestation `roski-test-node` (tx `0xd38bd84816e109636d49ed9ee5ab0470721d743ba324ae0dbb89d826a9981dad`) by the deployer burner — **not a real validator** |
| `RoskiGate` | `0x8414CB8445BBc122Becaff78a1DbF1314a21F416` — tx `0x654a9c30b76aa801eb0524a5e9abd9202554a93989ca8ebfeae9f07933628cc5`; QUSDC and QIE ID criteria **skipped on testnet** (no testnet QUSDC / resolver known) |

Read checks done with `cast call`: `locked(id) == true`, `supportsInterface(0xb45a3c0e) == true`, transfer reverts
`Soulbound`, `nameOf` returns the claimed name, runtime bytecode of the v3 contracts identical to the build artifacts.
One **failed** testnet tx is also recorded (`0xd17cd071…`): under-gassed by a QIE node gas-estimation bug, now worked
around (D-017).

**Not yet:** explorer source verification. The testnet explorer never indexed our creation txs, so it cannot verify
them (D-007); the standard-JSON input reproduces the deployed bytecode byte-for-byte. Verification is part of the
mainnet step.

---

## 5. Quality evidence

### Tests — fresh run 2026-11-28 (all passing)

| Suite | Passed | Notes |
|---|---:|---|
| Contracts (Foundry) | **91** | BuildPassport 49 (2 fuzz, gas budgets) · ValidatorNames 20 + 4 gas · RoskiGate 18 (incl. never-reverts fuzz) |
| Core: DB, seed, indexer, passport sync, API, similarity | **116** | incl. the 20-name-pair similarity table |
| Web units | **25** | |
| SDK / CLI | **7 / 6** | |
| E2E + accessibility (Playwright + axe, 390 & 1440 px) | **6** | explore → profile → check → claim (mocked wallet on a local chain) → docs |
| Typecheck / lint | exit 0 / exit 0 | |

**245 unit/contract tests + 6 E2E.**

### Other measurements

- **Coverage:** BuildPassport 100 % lines (98/98), 94.7 % branches.
- **Static analysis:** Slither 0 high / 0 medium across all three contracts.
- **Mutation testing** (brief rule: identity/money paths must have a test that fails if the guard is removed):
  5 mutations on ValidatorNames, 8 on RoskiGate, 6 on the similarity engine, 1 on the rolling window — **every one
  turned the suite red**. One mutation initially survived (rolling window) → a missing test was found and added.
- **Accessibility:** axe 0 critical / 0 serious on all 7 pages at both widths.
- **Performance:** Lighthouse mobile 94–99 on `/`, 99 on `/explore`; accessibility 100, SEO 100.
- **Indexer on mainnet:** `lag_blocks < 12` on ten consecutive polls (1,1,1,1,0,1,1,0,0,0); backfill 83–106
  blocks/s; 0 gaps, 0 reorgs observed. Rolling window measured twice 10 min apart: 71,682 blocks both times, DB file
  size unchanged (21,794,816 B). Last measured: indexed through **#12,235,281**, 300 contracts in the registry, 227 with
  published source, **0 passports on mainnet** (2026-11-28 14:03 UTC).
- **Security hygiene:** no private key, mnemonic or internal token anywhere in git history (checked before the
  GitHub push). Mainnet deploy scripts refuse chain 1990 unless `ROSKI_MAINNET_APPROVED=true`. Testnet and mainnet
  keys, env files and databases are separate.

---

## 6. Where we deviated from the briefs, and why

All deviations are recorded with evidence in `docs/DECISIONS.md`. The ones a reviewer should know:

| Decision | Brief said | What we did | Why |
|---|---|---|---|
| D-005 | Gas ceilings (e.g. claim repeat 200k) | Re-baselined to measured cold figures (215k) | Owner decision; the brief's figures were measured partly warm |
| D-007/008 | Verify source on testnet | Accepted testnet without explorer verification | Testnet explorer never indexed the creation tx; owner decision |
| D-011 | Seed from explorer address list | Added a second pass over verified contracts | Explorer list omits zero-balance addresses |
| D-017 | — | Gas from `eth_estimateGas` +20 % in our scripts | QIE `eth_fillTransaction` under-estimates gas (caused one failed tx) |
| D-022 | QUSDC threshold `25e18`; pricing lists rate limits/"priority sync" | 25 QUSDC = `25_000_000` (6 decimals); pricing lists only what an on-chain read can enforce | Measured token decimals; brief's own rule "if a tier cannot be enforced by a read, do not list it" |
| D-022 | Name rules forbid `--` | `--` allowed | BuildPassport is frozen and allows it; one shared rule set; `/check` warns on hyphen variants |
| D-023 | `attest` ≤ 90,000 gas | Ceiling 115,000 (measured 113,828) | The brief's own storage layout costs ≥ 93,400 before any logic; packing measured 91,955, still over |
| D-023 | — | A validator holding a name can't take a second without `release()` | Otherwise the first name would stay locked forever |
| D-024 | "address(0) dependency = criterion satisfied" | Only QUSDC and QIE ID may be address(0); passport/validators are required | Literal reading would make every address "named" |
| D-025 | Similarity rules | One warning per name pair; short-name guard | Literal rules flag every 2-letter name against every other |

Scope held: no LLM/Surf/SERV integration, no payments or x402, no tokens/points, no proxies or upgradeable contracts,
no Postgres/Redis/queues — all explicitly out of scope in the v3 brief.

---

## 7. Gap analysis against the briefs' definitions of done

### v2.3 definition of done

| Item | Status |
|---|---|
| Contract verified on **mainnet**, ≥ 5 real claims | ❌ testnet only (5 claims, unverified) |
| `locked == true`, ERC-5192 interface, transfer reverts — on chain | ✅ on testnet |
| revoke → re-claim restores the same id | ✅ on testnet |
| Every creation row has non-empty `eth_getCode` | ✅ 38/38 |
| `/check` claimed → owner; unclaimed → `claimed:false`, 200 | ✅ |
| `/explore` real rows + "indexed through block N" | ✅ |
| `lag_blocks < 12` on ten polls | ✅ |
| `npx roski resolve` from a fresh clone | ✅ |
| Every figure on screen traceable | ✅ |
| Demo video of claim → resolve → registry | ❌ not made |
| Repo public, no secrets in history | ⚠️ no secrets ✅; repo is **private** by owner choice |

### v3 definition of done

| # | Item | Status |
|---|---|---|
| 1 | BuildPassport unchanged | ✅ |
| 2 | Three contracts verified on mainnet | ❌ 0/3 (all three deployed on testnet) |
| 3 | Public URL live, `/health` 200 | ❌ no hosting yet |
| 4 | Rolling window within 71,681 + one batch | ✅ |
| 5 | ≥ 10 named contracts, ≥ 3 owned by other teams | ❌ 0 on mainnet (5 self-owned on testnet). We will not claim contracts we don't control |
| 6 | ≥ 1 validator named from a real validator key | ❌ needs a validator operator |
| 7 | Real look-alike warning on a real pair | ✅ on testnet names (mainnet has no names yet) |
| 8 | Test minimums: contract ≥ 75, core ≥ 97, web ≥ 31, E2E ≥ 8 | ✅ 91 · ✅ 116 · ❌ 25 · ❌ 6 (web/E2E grow with P5/P8/P9) |
| 9 | Lighthouse ≥ 90 incl. `/validators`, `/check`; axe 0 critical | ⚠️ axe ✅; `/validators` doesn't exist yet; `/check` Lighthouse not re-measured |
| 10 | No hardcoded numbers in UI | ✅ |

---

## 8. Blockers and what is needed from the owner

| Needed | Unblocks |
|---|---|
| Fund deployer `0x656dCd8563Eea4AdD1A60939f666D5e3725B9178` with ~0.1 QIE (gas price ~1 gwei) | P1: mainnet deploy of all three contracts |
| Owner wallet address (receives admin/pauser/attestor roles; the throwaway deployer renounces its own) | P1 |
| Railway + Vercel accounts and a domain | P2: public URL |
| A QIE validator operator willing to sign one attestation, and an authoritative validator-set source | P4 mainnet acceptance, P5 |
| Teams willing to claim their own contracts (Roski will not claim contracts it doesn't control) | v3 DoD #5 |

## 9. Risks

- **Deadline vs the two P0-critical items.** Both depend on owner inputs, not on code. Mainnet deploy is about an
  hour of work once funded; hosting about two.
- **Mainnet explorer verification is unproven** — it failed on testnet for an explorer-side reason; the mainnet
  explorer may behave differently.
- **Adoption:** the registry's value grows with real claims; today mainnet shows 0 passports, displayed honestly as 0.
- **Single process + SQLite** by design (brief forbids queues/replicas); fine for a hackathon-scale load.

## 10. Recommended order for the remaining time

1. **P1 mainnet** as soon as the deployer is funded and the owner wallet is known (deploy → verify → first claims).
2. **P2 hosting** in parallel once accounts exist.
3. Dependency-free phases while waiting: P11 RPC failover → P10 drift → P8 `/directory` → P9 `/pricing` → P12 metrics.
4. P5 `/validators` only with a real validator-set source.
5. Demo video of one uninterrupted claim → resolve → registry journey on the public URL.

## 11. Questions for the reviewer

1. Given "no testnet credit", is it better to spend remaining time on P8–P12 or to hold everything for mainnet +
   hosting the moment inputs arrive?
2. Is the D-023 gas re-baseline (115k vs 90k) acceptable, or should the storage layout be changed?
3. For `/validators`: is there an official QIE validator-set source (contract or endpoint) you would trust?
4. Which three external teams could realistically claim their contracts before the deadline?
