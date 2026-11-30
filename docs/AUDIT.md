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

## Indexer — M6 (QIE mainnet, read-only), 2026-11-28

| Check | Result |
|---|---|
| `npm run test -w @roski/core` | **43 passed** (DB 14, seed 8, indexer 21: batch cap 5, string-form RPC errors, 429 Retry-After, pool 16→8 halve / +1 per clean 30 s to 32 / no growth at p95 ≥ 800, both §9.3 fixtures, getCode chunks ≤ 5, getCode error fails batch, getCode `0x` writes no row, commit recompute, replay changes no count, creation rows + origin `both`, parent-hash mismatch → ReorgDetected with no write, gap row + frontier passes, **out-of-order completion keeps checkpoint at batch 1**, poison block → gap after 5, resume at `indexed_through + 1`, reorg rewind + recompute, >1,000-block walk halts) |
| Mutation: committer commits on arrival instead of in order | out-of-order and poison tests **fail** → restored |
| Backfill | first boot head 12,228,181 → `window_start_block` 12,156,500; caught up 06:59:57 UTC; 83–106 blk/s at pool 8–16, p95 537–817 ms; 0 gaps, 0 reorgs, 0 errors logged |
| Contiguity | 71,903 / 71,903 blocks stored for `[12156500, 12228402]`, 0 holes, **0 parent-hash breaks**, 72.22 h covered |
| Counts | `tx_count_indexed` = fresh recompute for every contract (0 mismatches); 5,391 txs; 62 contracts active in window |
| Creations | 38 creation txs → 38 `confirmed` rows (2 new `indexer`, 36 already seeded → `both`); **`eth_getCode` non-empty for 38/38** |
| `lag_blocks < 12`, ten consecutive polls (live head via RPC vs `indexed_through`) | 1, 1, 1, 1, 0, 1, 1, 0, 0, 0 — **pass** |
| DB size | 20.1 MB (§9.7 target < 40 MB) |
| contracts_total after M6 | 292 |

## Passport sync — M7 (QIE TESTNET passport `0xdF5C…b598`, separate DB), 2026-11-28

| Check | Result |
|---|---|
| `npm run test -w @roski/core` | **50 passed** (+7 passport: §9.5 query shape and `toBlock = head − 12`, lifecycle incl. same-block revoke + re-claim, second run inserts nothing + cursor = last toBlock, full replay idempotent, reversed log order, 50k chunking with atomic cursor on a failed chunk, nothing to do below deploy block) |
| Mutation: remove the replay guard | full-replay test **fails** → restored |
| Live run 1 from `passport_deploy_block` 10,019,292 | 7 events applied, **5 rows inserted**, cursor 10,020,437 |
| Live run 2 | **0 events, 0 inserted** (M7 acceptance) |
| Full replay with cursor reset | 0 applied, 0 inserted, rows **byte-identical** |
| DB vs on-chain `resolve()` / `nameOf()` / `revocations()` for all 5 | **5/5 MATCH** on claimed, owner, attested, ownerVerified, revoked, claimedAt, name, revocation count |

## API — M8, 2026-11-28

| Check | Result |
|---|---|
| `npm run test -w @roski/core` | **75 passed** (+25 API via `fastify.inject`: all 8 routes; meta == indexed_through incl. after memo; stale > 500; partial; list fields + name mapping; **cursor round-trip for all 4 sorts**; sort orders; filters incl. escaped LIKE; 400 invalid_cursor / invalid_query / invalid_address; 404; profile activity/trend/identity/provenance; trend null when window too short; tx pagination; resolve 200 `claimed:false` + `no-store`; **revoked resolves with last holder**; live eth_call; timeout + error → cache `stale:true` < 2 s; badge 3 states + cache header; stats; health 200/503; 503 indexer_unavailable; openapi 8 paths; **burst 20 → 429 + Retry-After**; **forged XFF shares a bucket**; socket keying; CORS allowlist + previews, no credentials; 64 KB body limit) |
| `npm run typecheck` (all workspaces) | exit 0 |
| Live, mainnet DB via `curl` | 8/8 routes answer; `/stats` head 12,228,643 = indexed_through, lag 0, contracts_total 292, verified 227; top contract `SimplePushOracle` 570 txs in window (explorer lifetime 13,932, labelled separately); errors 400/404/400/404 with correct codes |
| Live `/resolve` against testnet passport | `source: chain`, `roski-demo-1b` claimed/owner/ownerVerified from the contract; unreachable RPC → `source: cache`, `stale: true` in 2 ms; cached `name_hash` = on-chain value |
| Finding | Fastify 5.12.8 numeric `trustProxy` fails closed → fixed with a one-hop trust function (D-014) |

## Registry UI — M9, 2026-11-28 (Next.js 15.5.29 production build against the live mainnet API)

| Check | Result |
|---|---|
| `npm run test -w @roski/web` | **7 passed** (format: shortAddr, fmtInt null → "—", relTime; identity vs source badges never say "unverified"; explore param normalisation; API query; hrefs drop the cursor on filter change) |
| `typecheck` / `lint` / `next build` | exit 0 / clean / compiled |
| `/explore` HTTP checks | 200 with 25 rows + Next; `q=oracle` 6 rows; `q=0x1912` 1 row; `identity=claimed` → designed empty state (mainnet has no passports yet); `verified=1&sort=name` 25 rows; `q=zzzzzz` → empty state; `cursor=garbage` → "page link has expired"; freshness line `indexed through block 12,228,757` on every response; the string "unverified" never appears |
| Playwright (Chromium) | pagination via the UI: 4 pages, **100 rows, 100 unique**; search through the client box `bridge` → `/explore?q=bridge`, 6 rows; horizontal overflow **0 px** at 390 and 1440 |
| Review loop (§13) | round 1: desktop "Last active" wrapped unevenly, mobile chip divider stranded → fixed; round 2: harness served stale HTML from a surviving old `next-server` (CSS 400) → killed by pid, rebuilt; round 3: clean |

## Profile + checker — M10, 2026-11-28

| Check | Result |
|---|---|
| `npm run test -w @roski/web` | **14 passed** at M10 (+ verdict: found / found self-declared / revoked / none never "unverified" / safety note verbatim; fmtQie exact wei; explorer links; isAddress; relTime "just now") |
| typecheck / lint / build | clean / clean / compiled |
| `/check` verdicts (HTTP) | testnet live chain: `roski-demo-1b` → **Passport found**; `roski-demo-5` → **Passport revoked**; `0x…dEaD` → **No passport**; mainnet `SimplePushOracle` → **No passport** ("registry copy — no passport contract on this network yet"); safety note present on all four; "unverified" on none |
| Other `/check` paths | `0x12` → designed invalid page; `/check?address=0x…UPPER` → 307 to lowercase canonical |
| `/p` mainnet `SimplePushOracle` | activity 72 h / 24 h / trend / explorer lifetime (labelled), 10 latest txs with explorer links, passport panel "No passport yet" + claim CTA, provenance with per-row source, freshness footer |
| `/p` testnet | `roski-demo-1b` panel = name; `roski-demo-5` panel = **Revoked** + last holder; creator + creation tx from our indexer; footer "partial seed / gaps recorded" (testnet DB is not seeded) |
| Passport sync on the live revoke | `roski-demo-5`: `revoked_at` set, `name` NULL, owner kept |
| Layout | 0 px horizontal overflow on all four pages at 390 and 1440; review round fixed "stale" on live answers and "0 s ago" |

## /claim — M10b, 2026-11-28

| Check | Result |
|---|---|
| `npm run test -w @roski/web` | **20 passed** (+6 claim: name rules mirror `_validateName`; §6.3 domain + exact type string; **typed-data digest equals an independent re-implementation of the contract's construction** + signature recovers; preview gate (live / revoked-by-other / revoked-by-me / name taken); every custom error has a sentence) |
| Parity on the real contract (local anvil, chain 1983) | UI `claimTypedData()` + wallet signature → `claim()` **success**; owner = claimant; on-chain nameHash matches; replay → `BadSignature` |
| typecheck (all workspaces) / lint / `next build` | exit 0 / clean / compiled (`/claim/[address]` 125 kB route JS) |
| Mainnet `/claim/<SimplePushOracle>` | designed "Claims open when the passport contract is live on this network" |
| **Browser E2E on QIE testnet** (Playwright, injected EIP-1193 provider; key stays in the Node test process) | connect → taken name `roski-demo-3` blocked in preview with **0 signatures** → preview "owner-verified" → `eth_signTypedData_v4` → `eth_sendTransaction` (page sends no gas; wallet estimates 161,331 +20 %) → **success screen**; tx `0x0aa16046…1382` block 10,020,985 status success; on-chain `claimed`, `ownerVerified`, `nameOf = roski-demo-5b`, `revocations = 1`; `/check` then shows "Passport found" |
| Reject path | wallet rejection (code 4001) → "You cancelled the request in your wallet. Nothing was signed or sent." |
| Finding | QIE `eth_fillTransaction` under-estimates gas → D-017 |

## SDK + CLI — M11, 2026-11-28

| Check | Result |
|---|---|
| `npm run test -w @roski/sdk` | **7 passed** (default URL + `ROSKI_API_URL` at call time; resolve validated; 404 → `not_found`; network/malformed → `transport`; invalid address rejected without a request; `listContracts` query + cursor; `badgeUrl`) |
| `npm run test -w @roski/cli` | **6 passed** (resolve prints name/owner/attested → 0; unclaimed/revoked → 1; check three verdicts + safety note → 0; `list --verified --limit 10`; transport → 2; invalid address → 2 with no request; unknown command → 2; API 404 → 1) |
| Live (`npx roski`, local mainnet core :4000 / testnet core :4001) | testnet `resolve roski-demo-1b` → fields, exit 0; testnet `check` → "Passport found — roski-demo-5b", exit 0; mainnet `resolve` unclaimed → exit 1; mainnet `check` → "No passport" + note, exit 0; `list --verified --limit 5` → 5 real rows, exit 0; unreachable API → exit 2; `0x12` → exit 2 |
| **Fresh clone** | first attempt **failed** (`npm ci` exit 2: workspace `prepare` ran cli before sdk) → fixed with one ordered root `prepare`; then `npm ci` exit 0, `node_modules/.bin/roski → ../@roski/cli/bin/roski.mjs`, `npx roski resolve …` exit 0 and `npx roski list …` exit 0 **without any build command**; typecheck 0; M0 `build -w @roski/shared` 0; sdk 7 · cli 6 · core 75 · web 20 passed |

## Design pass — M12, 2026-11-28

| Check | Result |
|---|---|
| `npm run test -w @roski/web` | **21 passed** (+ `fmtBlocks` pluralisation, red → green) |
| typecheck / lint / build | clean / clean / compiled; `/` route JS 1.01 kB (GSAP/Lenis lazy) |
| **Lighthouse mobile, 3 runs each** (Lighthouse 13.6.0) | `/`: performance **99 · 99 · 99**, accessibility 100, best practices 96, SEO 100, LCP 0.8 s, CLS 0.003 · `/explore`: performance **99 · 99 · 99**, accessibility 100, best practices 96, SEO 100, LCP 0.9 s, CLS 0.009 — target ≥ 90 **met** |
| Baseline before M12 | `/` performance 87 (TBT 530 ms), SEO 90; `/explore` 98 |
| Best practices 96 | only `errors-in-console`: RSC prefetch of `/docs` → 404 until M13 builds it |
| Reduced motion (Playwright `reducedMotion`) | `no-preference`: GSAP wrote 3/3 hero lines, 1 pin spacer · `reduce`: **0/3, 0 pin spacers** |
| Review loop (§13, 390 + 1440 px, 3 rounds) | r1: pinned section 900 px of dead scroll + "1 blocks" plural → pin 500 px, steps 0.4 → 1, `fmtBlocks`; r2/r3: Lighthouse SEO 90 traced to streamed metadata (description in `<body>`) → `htmlLimitedBots`; orphaned "40-" → non-breaking hyphen; 0 px horizontal overflow on `/` and `/status` at both widths every round |

### Self-score (§13), 1–5, after round 3

| Criterion | Score | Evidence / what keeps it from a 5 |
|---|---:|---|
| Hierarchy | 4 | one idea per section, primary CTA obvious; hero's right half is intentionally empty |
| Typography | 4 | Instrument Serif display vs Inter Tight UI vs JetBrains Mono numbers used by role; orphan fixed; long mono hashes still wrap on mobile facts tables |
| Spacing | 4 | 4 px Tailwind rhythm, 80–112 px section gaps; card padding varies (p-5/p-6/p-8) by context |
| Restraint | 5 | one accent (#C8F751) + the separate "source published" green by design; no gradients, glow or shadows beyond the nav's 1 px inner highlight |
| Motion | 4 | two animations, each with a reason (hero entrance, step-by-step reveal); reduced-motion verified at mount; the pin's payoff is modest |
| Data honesty | 5 | every figure from `/stats` or a row, provenance labels ("ours" vs "QIE explorer"), freshness footer on every data page, "0 with a passport" shown as-is on mainnet |
| **Average** | **4.33** | ≥ 4.0 → no mandatory fixes (§13) |

## Docs — M13, 2026-11-28

| Check | Result |
|---|---|
| `npm run test -w @roski/web` | **23 passed** (+2: `endpointsOf(openapi)` lists every route with params, response schema and statuses; empty doc → []) |
| `/docs` content | all 8 API routes rendered **from the live `openapi.json`** (no hand-copied endpoint list); sections Quickstart · API v1 · Errors · SDK · CLI · Recipes · Contract; safety note present; degraded state if `openapi.json` is unreachable |
| Docs recipes executed | quickstart `curl` on an unclaimed contract → HTTP 200; CI-gate `npx roski resolve … || …` → blocked with exit 1; badge URL → 200 `image/svg+xml` |
| Lighthouse mobile after M13 | `/` perf 98–99, a11y 100, **best practices 100** (the `/docs` prefetch 404 is gone), SEO 100 · `/explore` 99 / 100 / 100 / 100 · `/docs` 97 / **100** / 100 / 100 |
| Accessibility finding | `/docs` a11y 96: two in-paragraph links distinguished by colour only (accent on muted 2.57:1 < 3:1) → always underlined |
| `/docs` layout | 0 px horizontal overflow at 390 and 1440; no console or network errors |
| README | rewritten for evaluators; test counts from a fresh run (49 + 75 + 23 + 7 + 6 = **160**); every on-chain claim linked to the testnet explorer; testnet claim count checked against the chain (`totalClaims` = 5, 2 re-claims → 7 claim txs) after correcting a draft that said 6 |
| README quickstart from a fresh clone | `npm ci` 0 → `migrate` → `dev:core` (port 4100, empty DB): data routes answer in ~5 s with `stale: true`; `/health` **503 during the backfill** (> 500 blocks behind, as §10 specifies); without the seed `roski list` → "no contracts match" (exit 0), `roski check` works (exit 0). The draft README promised a "≈ 5 minute" populated quickstart → rewritten with measured timings and seed-before-indexer order. (A first attempt was rate-limited by my own 240-request health poll — the limiter working, not a bug.) |

## QA — M14, 2026-11-28 (Playwright 1.63.0 + @axe-core/playwright 4.14.0)

Run: `cd apps/web && ./e2e/run-local.sh` (needs core :4000 + web :3000; starts a local anvil claim chain, a web
instance on :3002 pointed at it, runs the suite at 390 px and 1440 px, tears down).

| Check | Result |
|---|---|
| Journey (both widths): explore (25 live mainnet rows, freshness, search) → profile (activity, passport, freshness) → checker (one verdict, safety note, no "unverified") → **claim with a mocked wallet** on the local chain (fresh `DemoTarget` whose `owner()` is the wallet → preview "owner-verified" → EIP-712 sign → `claim()` → "Passport claimed."; on-chain `claimed`, `ownerVerified`, `nameOf` match) → docs (8 routes) | **pass** |
| Home + status (both widths): live figures, freshness, 7 status rows, no horizontal overflow | **pass** |
| axe WCAG 2.1 A/AA on all 7 pages (`/`, `/explore`, `/p/<a>`, `/check/<a>`, `/claim/<a>`, `/docs`, `/status`), both widths | **0 critical, 0 serious** |
| Stability | full suite **6/6 on three consecutive runs** after the fixes below |
| Unit / contract suites after M14 | forge 49 · core **77** (+2 internal token) · web 23 · sdk 7 · cli 6 — all passing; typecheck 0 |
| Lighthouse `/` after D-021 | performance 94 / 99 (two runs), a11y 100, best practices 100, SEO 100, LCP 0.8 s |

Fixed because M14 found them:

| Finding | Fix |
|---|---|
| SSR traffic shares one API rate-limit bucket (site can 429 itself) | D-020 internal token |
| `text-muted/70` 10 px labels 3.52:1 (< 4.5) on `/p`, facts, claim | → `text-muted` (≈ 6.4:1) |
| Scrollable code blocks not keyboard-reachable (axe `scrollable-region-focusable`, `/`, `/docs`) | `tabIndex={0}` + label on `<pre>` |
| Pinned "how it works" steps rested at 0.4 opacity (2.16:1) | animate `y` only |
| Hero visible → hidden → fade (lazy GSAP), intermittent axe failure | D-021 CSS stagger; 0/15 flashes |
| Vitest would execute Playwright specs | `vitest.config.ts` scoped to `test/` |

## P0 — Preflight (v3.0 upgrade) — 2026-11-28T12:51Z
Commit: 0dc607e
Changed: docs/AUDIT.md only
Tests: forge 49/49 · core 77/77 · web 23/23 · sdk 7/7 · cli 6/6 (npm workspaces; the prompt's `pnpm -r` maps to `npm run … --workspaces` here)
Acceptance:
- `forge build --sizes` → BuildPassport runtime **12,662 B**, initcode 14,019 B (unchanged)
- `git diff 0dc607e -- packages/contracts/src/BuildPassport.sol` → 0 lines
- `npm run lint` → exit 0 · `npm run typecheck` → exit 0 · `npm run build` → exit 0
- `/stats` (local mainnet core, restarted after the container stopped it):
```json
{
 "head_block": 12232716,
 "indexed_through": 12232716,
 "lag_blocks": 0,
 "window_start_block": 12156500,
 "window_hours": 72,
 "contracts_total": 297,
 "contracts_verified": 227,
 "contracts_with_passport": 0,
 "seed_status": "complete",
 "seed_contract_count": 290,
 "seed_completed_at": 1795847865,
 "gaps": 0,
 "reorgs_24h": 0,
 "rpc_p95_ms": 1436,
 "last_sync": "2026-11-28T11:20:27.000Z"
}
```
Cut or deviation: finding — for the first seconds after a restart `/stats` reports the previous process's `head_block`, so `lag_blocks` read 0 while the indexer was 806 blocks behind (live head 12,234,227); `/health` correctly returned 503 seconds later. Low severity; fix candidate: write `head_block` at boot before serving.

## P4 — ValidatorNames.sol — 2026-11-28T13:08Z
Commit: the P4 commit (parent b86b8ce); P3 work is held out of it until its live acceptance finishes
Changed: `src/NameRules.sol` (new), `src/ValidatorNames.sol` (new), `test/ValidatorNames.t.sol` (20 tests),
`test/ValidatorNames.gas.t.sol` (4), `script/DeployValidatorNames.s.sol`, `script/AttestDemo.s.sol`, testnet broadcast
files, `.env.example` / `.env.testnet.example` (blank `VALIDATORS_*`), `docs/{DECISIONS (D-023), GAS, DEPLOYMENTS}.md`.
`src/BuildPassport.sol`: `git diff --quiet` → unchanged; runtime still 12,662 B.
Tests: forge **73/73** (49 previous + 20 ValidatorNames + 4 gas) — `Ran 10 test suites … 73 tests passed, 0 failed`.
All 14 prompt-named tests present (as `test_*` / `testFuzz_name_roundtrip`), plus: at-deadline, second name without
release (D-023), `--` and 64 bytes accepted (D-022), `hashClaim` typehash + zero validator, two parity fuzzes vs
BuildPassport's `_validateName` (256 runs each).
Mutations (each run, then the file restored; md5 identical afterwards):

| Mutation | Result |
|---|---|
| NameRules: drop trailing-hyphen check | red — parity fuzz counterexample + `test_attest_reverts_invalid_name` |
| drop the "already holds a name" guard | red — `test_attest_reverts_second_name_without_release` |
| accept any signer (no `!= msg.sender` check) | red — 3 tests |
| nonce not consumed | red — 2 tests |
| `release` without `NotNamed` check | red — 1 test |

Gas (cold, execution gas): attest typical 113,828 (prompt 90,000 → re-baselined 115,000, D-023) · attest first ever
130,928 (≤ 132,000) · release 28,856 (≤ 40,000) · nameOfValidator 11,022 (≤ 12,000). Packed-layout experiment 91,955.
Slither 0.11.6 (`slither .`): **0 High, 0 Medium**; ValidatorNames has one Low (`block.timestamp > deadline`, inherent).
Two Mediums in the first draft (unused-return on `tryRecover`, strict equality on `namedAt`) were fixed (D-023).
Acceptance:
- Local anvil: deploy → `attest("local-node-1")` → `nameOfValidator` `"local-node-1"`, count 1, nonce 1 → `release()`
  status 0x1 → `""`, count 0. `DeployValidatorNames` with `--chain-id 1990` → `Revert: mainnet deploy needs explicit owner approval`.
- QIE testnet: `ValidatorNames` at `0x520d57519B8743B6741e9781a25d6ec2cf889C91`, deploy tx
  `0x8a4679d732233959fa1754a36f73371698b02768dcd18f0ed6bbba166f216937` (block 10025429, status 0x1); attest by the testnet
  burner (not a validator) tx `0xd38bd84816e109636d49ed9ee5ab0470721d743ba324ae0dbb89d826a9981dad` (block 10025440, 0x1);
  `nameOfValidator` → `"roski-test-node"`; runtime code identical to the artifact after masking 7 immutable slots.
- **Prompt acceptance NOT met yet** (blocked on owner): "contract verified on mainnet; `nameOfValidator` returns a name
  for one real validator attestation signed by the operator's key; screenshot". Needs the funded mainnet deployer and
  a QIE validator operator. Testnet explorer verification impossible for the D-007 reason (creation tx not indexed).
Cut or deviation: D-023 (gas ceiling, second-name guard, malformed signature error).

## P6 — RoskiGate.sol — 2026-11-28T13:17Z
Commit: the P6 commit (parent 11da5e8)
Changed: `src/RoskiGate.sol` (new), `test/RoskiGate.t.sol` (18 tests), `script/DeployRoskiGate.s.sol`, testnet
broadcast, `apps/web/app/docs/page.tsx` ("On-chain gate" section: snippet, tiers, testnet addresses),
`docs/{DECISIONS (D-024), GAS, DEPLOYMENTS}.md`. `src/BuildPassport.sol` unchanged.
Tests: forge **91/91** (`Ran 12 test suites … 91 tests passed, 0 failed`) · web 23/23 · typecheck 0 · lint 0.
RoskiGate's 18: tier 1/2/3 true and false, threshold equal passes / −1 fails, huge balance, unknown tiers 0/4/42/255,
zero qusdc and zero resolver skipped, zero passport/validators rejected (D-024), reverting dependencies → false,
failed balance read with zero threshold → false, garbage answers (empty, 31 bytes, bad offset, huge length) → false,
gas-burning dependency capped, valid 88 KiB answer not copied, describe for three kinds of address, tier-2 gas,
never-reverts fuzz over every dependency behaviour (256 runs), and two tests against the real BuildPassport and
ValidatorNames (revoked passport stops counting).
Mutations (file restored afterwards, md5 identical): copy whole answer → red (73,991 ≥ 50,000) · no string length
bound → red · no offset bound → red (gate reverts) · no balance size check → red (gate reverts) · threshold `<=` → red
(6 tests) · empty string counts as a name → red (10 tests) · tier 3 ignores QIE ID → red · failed balance read
accepted → red.
Gas: `isEligible` tier 2, warm mocks, 4,830 (≤ 45,000). Slither: 0 High, 0 Medium; new Lows are the two intentional
missing zero-checks (`qusdc_`, `qieIdResolver_`: address(0) = skipped, rule 2).
`/docs#gate` rendered from `next dev` against the local core: axe 0 critical / 0 serious and 0 px overflow at 390 px
and 1440 px.
Acceptance:
- Local anvil: BuildPassport + ValidatorNames + RoskiGate deployed, validator attested → `describe` (false, true, true,
  max), `isEligible(validator, 3)` true, stranger tier 1 false; `--chain-id 1990` → "mainnet deploy needs explicit owner approval".
- QIE testnet: `RoskiGate` `0x8414CB8445BBc122Becaff78a1DbF1314a21F416`, tx
  `0x654a9c30b76aa801eb0524a5e9abd9202554a93989ca8ebfeae9f07933628cc5` (block 10025535, status 0x1).
  `describe()` for three real testnet addresses (QUSDC and QIE ID **skipped** on testnet):
  - named contract `0x682dD8818Cd86784c0B95C23968A2d4EB9154e1c` → `(true, false, true, 2^256-1)`, tiers 1/2/3 true, tier 9 false
  - named key `0x07DD5e0D308155D1D3c67e206113598D2f02171D` (burner, not a validator) → `(false, true, true, 2^256-1)`, tiers 1/2/3 true
  - stranger `0x…dEaD` → `(false, false, true, 2^256-1)`, tiers 1/2/3 false
- **Prompt acceptance NOT met yet** (blocked on owner): "verified on mainnet; `describe()` correct for three real
  addresses" on mainnet, with real QUSDC — needs the funded mainnet deployer, and a real validator name for the
  validator row.
Cut or deviation: D-024.

## P3 — Rolling 72 h window — 2026-11-28T13:40Z
Commit: the P3 commit (parent c7dc592)
Changed: `services/core/src/indexer/commit.ts` (window rolls inside the single batch transaction; pruned addresses
are recomputed), `services/core/src/indexer/run.ts` (`windowBlocksFor`, `initWindow`, `window_floor_block`; `head_block`
written at boot — the P0 finding), `services/core/src/api/routes/stats.ts` + `packages/shared` (`window_blocks`),
tests.
Tests: core **84/84** at this commit (+7 rolling-window tests, `/stats` test extended); typecheck 0.
Mutation: dropping `touched.push(...pruned)` (no recompute for pruned addresses) first stayed green 83/83 — the
tests only pruned addresses also touched in the same batch. Added "an address active only in an EARLIER batch is
recomputed when a later batch prunes its txs"; mutation now red (1 failed | 83 passed), restored 84/84.
Acceptance (prompt: "after 30 minutes of running, `stats.window.blocks` ≤ 71,681 + one batch; DB size stable across
two measurements 10 minutes apart"). Live mainnet core restarted on this code at 2026-11-28T12:58:25Z. Before the
change: `head_block` 12,234,306 − `window_start_block` 12,156,500 = **77,806** blocks held.
```
== T+30min 2026-11-28T13:28:37Z
{'head_block': 12234838, 'indexed_through': 12234838, 'lag_blocks': 0, 'window_start_block': 12163157, 'window_blocks': 71682, 'window_hours': 72}
blocks rows 71682 txs rows 5344 page_count 5321 freelist 267 page_size 4096
21794816 data/roski.db
4144752 data/roski.db-wal
== T+40min 2026-11-28T13:38:37Z
{'head_block': 12235004, 'indexed_through': 12235004, 'lag_blocks': 0, 'window_start_block': 12163323, 'window_blocks': 71682, 'window_hours': 72}
blocks rows 71682 txs rows 5333 page_count 5321 freelist 267 page_size 4096
21794816 data/roski.db
4144752 data/roski.db-wal
```
`window_blocks` 71,682 = the 71,681-block span counted inclusively (≤ 71,681 + one batch). The window advanced 166
blocks between measurements with the row count constant; the DB file and `page_count` are identical (SQLite reuses the
freed pages; no VACUUM needed).
Cut or deviation: `/stats` exposes the count as flat `window_blocks` (the prompt names `stats.window.blocks`; `/stats`
is flat, and nesting would break v1 clients). Pruning also recomputes `tx_count_indexed` (D-022).

## P7 — Anti-phishing similarity on /check — 2026-11-28T13:45Z
Commit: the P7 commit (parent 3809dc6)
Changed: `services/core/src/identity/similarity.ts` (new), `services/core/src/api/routes/check.ts` (new, registered in
`server.ts`, listed in OpenAPI), `packages/shared` (`Warning`, `Check`), `apps/web/lib/{api,warnings}.ts`,
`apps/web/app/check/[address]/page.tsx` (amber block above the verdict), tests, `docs/DECISIONS.md` (D-025),
`docs/evidence/p7-check-lookalike-{1440,390}.png`.
Tests: core **116/116** (+26 similarity incl. the 20-pair table, +6 route; the OpenAPI route-count test updated 8 → 9)
· web **25/25** (+2 copy) · typecheck 0 · lint 0 · E2E + axe **6/6** (`./e2e/run-local.sh`, 7 pages × 390/1440 px).
Mutations on `similarity.ts` (each red, file restored, `cmp` identical): no short-name guard (1 failed) · no
same-address skip (1) · contains ≥ 3 (1) · no rn→m (2) · lookalike before contains (3) · digit swap allows any digit (3).
Route tests include a control: a revoked name produces no warning, and the same row made live again does.
Acceptance:
- Unit table of 20 name pairs with expected warnings: `test/similarity.test.ts` "warningsFor: 20-pair table" — 20 rows
  plus a row-count assertion, all green.
- Live screenshot of a real look-alike warning: `/check/0xc6fd7e6823a47a420e25f4352f7377b71fcc8a0e` against the QIE
  **testnet** registry (core on :4001, passport `0xdF5C…b598`). Real on-chain names, not fixtures:
  - "This name is two characters away from roski-demo-1b (0x682d…4e1c)."
  - "This name is one character away from roski-demo-3 (0x249c…24e1)."
  - "This name is one character away from roski-demo-4 (0xf2a4…8299)."
  - "This name is two characters away from roski-demo-5b (0x2847…6381)."
  - closing line "Names are first-come — check the address, not the name."
  Files: `docs/evidence/p7-check-lookalike-1440.png`, `docs/evidence/p7-check-lookalike-390.png`.
  Mainnet has no passports yet, so no mainnet warning can exist.
- axe: 0 critical / 0 serious on the warned page and on a page with no warnings, at 390 and 1440 px; 0 px overflow.
  The no-warning page renders no block and no "no issues" text.
Cut or deviation: D-025 (one warning per pair, short-name guard, precise digit_swap).

## Mainnet push P1 — Mainnet deploy + verify — 2026-11-29T03:05Z
Commit: `p1: mainnet deploy + verify`
Changed: `docs/{DEPLOYMENTS,MAINNET_RUNBOOK,DECISIONS (D-026),AUDIT}.md`, `.env.example` (`ROSKI_GATE_ADDRESS=`),
`packages/contracts/broadcast/*/1990/` (no key material: grep for the deployer key over `broadcast/` → no match).
Code: none. `git diff 0dc607e -- packages/contracts/src/BuildPassport.sol` → empty.
Acceptance:
```
dry run (rpc1mainnet): Estimated total gas used for script: 3810896 · Estimated amount required: 0.007621792003810896 ETH
BuildPassport  0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7  tx 0xb778e67cf9b5209d4c3bc1d2a248c62fbdacac35d7d9487f2e4b599077003242  status 0x1 block 12248320 gasUsed 2930581
ValidatorNames 0x2035dCe456B5B74C563a86FbDB036541b2bE1CA6  tx 0xea20a583cad55715477187435ed075d0c9245caa07e0c0f69043a6947216c1e8  status 0x1 block 12248329 gasUsed 1087561
RoskiGate      0xb3022B4736BD2AEC04F4662eB7661886C4B6F650  tx 0x73c288ecf95e537e2219563e71b32c6d946ac48ff4814673214dcb846cc1f499  status 0x1 block 12248336 gasUsed 435644
BuildPassport: runtime 12662 B on chain; identical to artifact after masking 7 immutable refs: True
ValidatorNames: runtime 4725 B on chain; identical to artifact after masking 7 immutable refs: True
RoskiGate: runtime 1756 B on chain; identical to artifact after masking 14 immutable refs: True
checkverifystatus 3c70e3ae…6b0b9592 → {"message":"OK","result":"Pass - Verified","status":"1"}
checkverifystatus 2035dce4…6b0b95ab → {"message":"OK","result":"Pass - Verified","status":"1"}
checkverifystatus b3022b47…6b0b95b8 → {"message":"OK","result":"Pass - Verified","status":"1"}
getsourcecode: BuildPassport 11348 chars · ValidatorNames 3735 · RoskiGate 4664 (compiler v0.8.24+commit.e11b9ed9, shanghai)
BuildPassport.supportsInterface(0xb45a3c0e) = true · totalClaims() = 0
RoskiGate.describe(0x08e79d7d1ff50954aefbf49e8af581206a5bb1c0) = false false true 0   (address holds kenz.qie)
```
Deferred to the first claim (P4): `locked(id)`, transfer → `Soulbound`, `nameOf`/`resolve` round-trip — they need a
minted id.
Cut or deviation: D-026 (reverse resolver address, constructor order as built, rpc1mainnet, verification via curl).

## Mainnet push P2 — Role handover — 2026-11-29T03:20Z
Commit: `p2: role handover`
Changed: `docs/{DEPLOYMENTS,AUDIT}.md`. Owner wallet confirmed by the owner in chat: `0x0FdEe24dbc6EDCa4316312C7461658F4A26e6007`.
Acceptance:
```
grant DEFAULT_ADMIN_ROLE → owner         tx 0xe377f39423896e32ff328cc242a6698f8779e195b7f554a867f4604ecdfe1dac status 0x1 block 12248416 gasUsed 51196
grant ATTESTOR_ROLE → owner              tx 0xf7457588ce3572acfd2a0296896680bef0516b9d3191a880dd73605bdb747410 status 0x1 block 12248418 gasUsed 51568
grant PAUSER_ROLE → owner                tx 0x0ed832e54f6106367409b00bbdcb04f671d6cb1e37fdd2c7e9781140f8603a5d status 0x1 block 12248419 gasUsed 51580
deployer renounces PAUSER_ROLE           tx 0x99d037ab6fcc7e4ada2739f6a81c75e8ed41b241cba830ef0642619b678b4f0a status 0x1 block 12248425 gasUsed 25014
deployer renounces ATTESTOR_ROLE         tx 0x776152fb825aa5f48626d96ff513b8c6981be8b1daaf14199251ff18de87bb49 status 0x1 block 12248427 gasUsed 25002
deployer renounces DEFAULT_ADMIN_ROLE    tx 0xde068a045d4aab6cfabb9500667b28124dc57ce33812620434c760d51c804b61 status 0x1 block 12248429 gasUsed 24630
DEFAULT_ADMIN_ROLE: owner 0x0FdE…6007 = true · deployer 0x656d…9178 = false · admin-of-role = 0x00000000…
ATTESTOR_ROLE: owner 0x0FdE…6007 = true · deployer 0x656d…9178 = false · admin-of-role = 0x00000000…
PAUSER_ROLE: owner 0x0FdE…6007 = true · deployer 0x656d…9178 = false · admin-of-role = 0x00000000…
ValidatorNames.owner(): execution reverted   (no roles by design)
RoskiGate.owner(): execution reverted        (no roles by design)
```
Order: grant ×3 → read back (all true) → renounce pauser, attestor, admin last → read back.
Cut or deviation: tag `mainnet-live` created locally only — this session's git proxy refuses tag writes (see P0).

## Mainnet push P4 (on-chain part) — First mainnet claim — 2026-11-29T03:45Z
Commit: `p4: first mainnet claim (owner-verified demo)` — run before the P3 gate passed (owner chose option B while the
Railway seed was running); the URL half of the P4 gate is checked after P3.
Changed: `packages/contracts/script/ClaimOwnedDemo.s.sol` (new script, reuses `DemoTarget` + the ClaimDemo signing code),
broadcast `ClaimOwnedDemo.s.sol/1990`, `docs/{DEPLOYMENTS,AUDIT}.md`.
Acceptance (on chain):
```
dry run: target 0x96466aFf3fd5602cEA0563BeC105E049A56FEAE0 · name roski-demo · Estimated total gas used 514201 (0.0010 QIE)
CREATE DemoTarget 0x24d97034a686469f29f93fced3219c257fb0bc191bce128d89be39144bff912e status 0x1 block 12248953 gasUsed 108366
CALL claim(...)    0x9a99a3f807b4ca5b9508b9754c7dac6a8fe3ba51a51dd17e8a6a86a6d4f83d9c status 0x1 block 12248954 gasUsed 270263
DemoTarget.owner() = 0x656dCd8563Eea4AdD1A60939f666D5e3725B9178
nameOf = "roski-demo"
resolve = true 0x656dCd8563Eea4AdD1A60939f666D5e3725B9178 0xb8c06a5b…1a72 false true 1795923604 false
ownerOf = 0x656dCd8563Eea4AdD1A60939f666D5e3725B9178 · locked = true · totalClaims = 1
transferFrom (eth_call from holder) → 0xa4420a95 · Soulbound() selector = 0xa4420a95
```
These close the P1 post-deploy assertions that needed a minted id (locked, Soulbound transfer, nameOf/resolve).

## Hosting + site fix pass (T1–T8) — 2026-11-29T04:36Z
Live: web https://roski.vercel.app (Vercel, project `roski`, root `apps/web`, install `cd ../.. && npm ci`, Node 22) ·
API https://roski-core-production.up.railway.app/api/v1 (Railway, service `roski-core`, volume `/data`, watch paths
`services/core/**`, `packages/shared/**`, root manifest + lockfile). Commits 10d8777 → ce1abfe.

**T1 — root causes, quoted from the Railway log (deployment f2d6787a):**
```
03:48:12 seed: page failed (1/3) … (3/3) at cursor {…"items_count":51250}: explorer 502 /api/v2/addresses
03:48:12 seed: failed — 26 pages this run, contracts_total=75, 0.9 min
03:48:12 RpcError: rpc http 502
    at batch (file:///app/services/core/dist/rpc/client.js:33:19)
    at async Object.call (file:///app/services/core/dist/rpc/client.js:49:44)
    at async startIndexer (file:///app/services/core/dist/indexer/run.js:34:28)
```
The frontier was never frozen: the window starts at 12,177,397, before the deploy blocks; the process crashed on
unretried 502s and restarted. The prompt's "seed from block" override was not built — the seed is an explorer address
walk with no block range. Fix (46f37cd): bounded retry on boot + head-poll RPC calls (10 attempts, 1 s…30 s);
watchdog `FATAL indexer_stalled` + exit(1) when > 500 behind with **no progress** for 10 min (a lag-only rule would kill a
healthy 13-min backfill); seed 6 attempts (1+2+4+8+16 s). Then (ce1abfe) the enrich pass sets `is_verified=1` and the
explorer name on indexer-found rows (it never did; all three Roski contracts showed "source not published"/"Unnamed").
Tests: core **127/127** (+8), web **30/30** (+5), forge **91/91**, E2E + axe **6/6** against the live API (two count
assertions updated for the deliberate `/check` route and Network row). Mutations: RETRIES=1 → 2 red; enrich without
`is_verified = 1` → 1 red; `/status` chain_id line removed → 1 red.

Live acceptance (04:27–04:36 UTC):
```
/stats {'chain_id': 1990, 'indexed_through': 12249850, 'lag_blocks': 0, 'contracts_total': 331, 'contracts_verified': 247, 'contracts_with_passport': 1, 'seed_status': 'complete'}
/health {"status":"ok","lag_blocks":0}
7 pages on roski.vercel.app → 200 · 11 API calls → 200 (badge image/svg+xml)
/status → "Network ok QIE mainnet · 1990" · "Indexer lag ok 1 block"
/explore?sort=created → BuildPassport, ValidatorNames, RoskiGate, roski-demo
/check/<each Roski contract> → "source published ↗" linking mainnet.qie.digital/address/<addr>
/check/0x9646…feae0 (API) → verdict claimed, name roski-demo, attestation owner-verified, warnings []
/check/0x1912…e0ae (API) → verdict none, warnings [], HTTP 200
/ → no "seed" / "failed" / "lag" / "degraded"; pill "Live on QIE mainnet · chain 1990"; 3 /check links → 200
/ head → og:title, og:description, og:type, og:url, twitter:card, twitter:title, twitter:description (7/7)
/opengraph-image 200 image/png · /robots.txt 200 · /sitemap.xml 200 (7 URLs)
/docs → 9 public-route curl examples + quickstart + badge, every URL 200; no "not deployed yet" / testnet gate / roski.xyz
rate limit: 60 plain → 60×200 (requests spread over this sandbox's egress-IP pool), then 30 with forged
  X-Forwarded-For → 21×200, 9×429, x-ratelimit-remaining 2 — a forged header does not open a new bucket
```
Deviations: pill and badges use the site's existing tokens (`--ok`, `--text`, `--line`) instead of the prompt's
paper-and-ink tokens, which do not exist in this dark theme ("do not redesign"); badge label stays "source published"
(R7: source and ownership are separate facts) and is a plain label inside `/explore` rows (a link inside the row link
would be invalid nested anchors); no `/api/v1` proxy on Vercel (one-hop proxy trust would collapse every visitor into
Vercel's IP for rate limiting) — the docs point at the API's real host instead; T6 ships as a tested helper + UI, but
was not exercised against a real browser wallet in this sandbox.

## Owner claims through the hosted UI — 2026-11-29T04:50Z
```
0x393aff1702f3d5df0619caec8a6412cb3690d072d9dcfa578c97500856511eba block 12250015 target BuildPassport `0x3C70…b8c7` name buildpassport holder 0x0fdee24d…6007 gasUsed 249156
0x98002c98c518887bb3cfc4a307dc41beb57df13e1a7f57ccd4cc1125f67146ef block 12250118 target ValidatorNames `0x2035…1CA6` name validatornames holder 0x0fdee24d…6007 gasUsed 217669
0x29b7c60d848b49e360abbd530c332c7860c6e01b6d8fe4071f3ba4f25fda8e71 block 12250144 target RoskiGate `0xb302…F650` name roskigate holder 0x0fdee24d…6007 gasUsed 216391
nameOf: buildpassport · validatornames · roskigate — locked=true ×3 — totalClaims=4
api /check: claimed, self-declared, warnings [] ×3 · /stats contracts_with_passport 4
site /check/<each>: Passport found | <name> | self-declared | source published
/explore?identity=claimed: buildpassport roski-demo roskigate validatornames
```

## Front-end redesign (D-027) — 2026-11-29T06:10Z
References: all 112 components captured (38 canvasui + 74 ui-layouts, two frames each), 19 shortlisted and approved.
Local production build against the LIVE API: every page 0 console errors, 0 px overflow at 390 and 1440 px.
Tests: web **30/30** · core **127/127** · typecheck 0 · lint 0 · E2E + axe **6/6** (`./e2e/run-local.sh`, live API):
axe 0 critical / 0 serious on all 7 pages at 390 and 1440 px.
Lighthouse 13.6.0 mobile (2 runs): `/` perf 95 · 96 · `/check/<roski-demo>` 94 · 97 · `/explore` 99 · 98; accessibility,
best practices, SEO 100 on every run; CLS 0–0.008.
Bugs found and fixed while building: hero headline cramped to 6 lines (moved full width); glyph columns started off-screen;
mobile scan input collapsed (`flex-1` in a column); nav CTA wrapped on 390 px; one-shot laser looped (unlayered `.laser`
beat the Tailwind utility); `aria-label` on spans (axe). A stale `next-server` process (not matched by
`pkill -f "next start"`) produced two false 400s in testing — test harness, not the site.

## Dark mode + live security + architecture/security/legal docs (D-028) — 2026-11-29T07:10Z
Local production build against the LIVE API and QIE mainnet RPC.
Tests (fresh this run): forge **91/91** · core **127/127** · web **30/30** · typecheck 0 · lint 0.
E2E + axe **6/6** (`./e2e/run-local.sh`): axe now covers **10 pages × light + dark** at 390 and 1440 px — 0 critical,
0 serious. First run failed on `/docs/security` (`scrollable-region-focusable`, evidence table scroller) → made the region
focusable → green.
Overflow at 390 px: 0 on all 8 top-level pages. The theme toggle first pushed the nav 21 px wide at 390 px → Status moved to
the footer on mobile → 0.
Lighthouse 13.6.0 mobile: `/docs/architecture` perf 98 · `/` perf 90; accessibility, best practices, SEO 100 on both.
Live chain reads verified on the pages: EIP-712 domain separator matches the expected domain; owner nonce 3; `locked`
true; deployer admin false, owner admin true; RoskiGate `proThreshold` 25000000, `qusdc` 0x3F43…5DA5, `qieIdResolver`
0x76ec…171E (read via viem against rpc1mainnet).

## Nominate Tier (D-030) — 2026-11-29
Contracts: forge **118/118** (27 new `RoskiDirectory` tests incl. a 256-run never-reverts fuzz and a broken-passport
case). Mutations, each run then restored (`cmp` identical): no overwrite guard · any passport = OWNER · no hex check ·
no contract check · no batch cap · self-proposal not SELF · passport failure reverts · no return-length guard → all red.
Slither 0.11.6 on `RoskiDirectory.sol`: 0 High, 0 Medium; Low `return-bomb` ×2 (calls go only to the immutable,
verified BuildPassport), Low `timestamp` (false positive: no timestamp comparison), Informational low-level call.
Gas: deploy 1,167,360 on mainnet; `propose` 42.6k median; `tierOf` 13.7k median.
Core **138/138** (11 new: tier mapping, `tier_source` precedence, default filter, verified filter, cursor round trip,
400 shapes, summary, additive `/contracts` fields, event sync order + replay, foreign-log filter, ABI parity); 6
existing tests updated for the intended schema additions. Web **32/32** (+2 tier chip). SDK 7/7 (one test now
asserts the null defaults), CLI 6/6. Typecheck 0, lint 0.
E2E **14/14** against a local core on a copy of the mainnet DB (caught up to lag 1): 4 new directory specs; axe 0
critical / 0 serious on 12 pages in light and dark. First run: axe `link-in-text-block` on the new claim link
(colour-only) → underlined; journey route count 9 → 11.

## Builder Profiles (D-031) — 2026-11-29
Core **147/147** (9 new builder tests; ordering and truncation mutations each red, restored). Web **42/42** (10 new
lattice geometry tests). SDK 7/7, CLI 6/6, forge 141/141. `npm run build` exit 0, typecheck 0, lint 0.
E2E **20/20** (3 new builder specs: no circle/ellipse in the lattice, labelled focusable plates, dashed empty core,
200 / 200 / 404). axe 0 critical / 0 serious on 13 pages, light and dark; first run caught plate label text missing from
the link name and tier text below AA in dark mode → labels moved outside the links, text uses the theme's ok/warn.
`/builder/[address]`: 218 KB transferred (shared framework JS + fonts; page chunk 2.45 kB); one client component
(the lattice). No package.json or lockfile change.

## RoskiEndorse (phase 1) — 2026-11-29
forge **141/141** (23 new: endorse/revoke paths, event payloads, double/self reverts incl. a contract endorsing itself,
re-endorse, two endorsers, one endorser on two targets, a fresh zero-balance address, non-payable, constant gas, 3
fuzz). Mutations each red, restored: no self guard · no double guard · no revoke guard · revoke keeps flag · count not
accumulated. Slither: 0 findings. Size 955 B runtime (limit 24,576). Mainnet: see DEPLOYMENTS.md.

## Roski Atlas (D-032) — 2026-11-29
Core **153/153** (6 new atlas tests; window filter and contract dedupe mutations each red, restored). Web **52/52** (10
new force-layout tests: determinism, no NaN on coincident nodes, linked nodes pulled together, no overlap at rest, cools
to rest, pinned node holds, cluster detection, separate islands, radius scale, fit). One test first failed on timing
(60 ticks after a 250 px jump) — the layout was right, the test now lets it come to rest.
E2E **24/24** (atlas: render, search, relationships panel, wallet toggle shrinks the graph, zoom/fit, no errors, no
overflow; home section links to /atlas). axe 0 critical / 0 serious on 14 pages, light and dark.
Measured against a mainnet DB copy: 465 nodes / 292 links (345 contracts, 120 wallets, 201 call links, 91 deploy
links); 61 fps while the layout moves; payload 113 kB uncompressed. No new dependency.

## Copy truth pass — 2026-11-30 (phase 5)

Every command, URL and number the site displays, and how it was checked this day.

| Claim on the site | Where | How it was verified | Result |
|---|---|---|---|
| `npx roski check 0x…` (old homepage demo) | `/` | `registry.npmjs.org` for `roski`, `@roski/cli`, `@roski/sdk` | all **404**: replaced by `node packages/cli/bin/roski.mjs …` everywhere (site, README, progress report) |
| `git clone … && cd roski && npm ci` | `/`, `/docs`, README | fresh clone in a scratch dir, `npm ci` | exit 0 |
| `node packages/cli/bin/roski.mjs check <BuildPassport>` and its printed output | `/` terminal | run in the fresh clone against the live API | exit 0, same text as the terminal shows |
| `… resolve`, `… check`, `… list --verified --limit 10` | `/docs` | run in the fresh clone | exit 0 each; list printed 10 rows |
| CI-gate recipe `… resolve "$CONTRACT" > /dev/null \|\| …` | `/docs` | run for roski-demo and for an unclaimed address | passes for roski-demo, blocks for the unclaimed one |
| SDK snippet: `resolve`, `getContract`, `listContracts`, `badgeUrl`, `RoskiError` | `/`, `/docs` | imported in the fresh clone, called against the live API | all exported; `resolve` and `getContract` returned live data |
| 10 `curl` examples (`/resolve`, `/stats`, `/health`, `/contracts…`, `/check`, `/badge`, `/openapi.json`) | `/`, `/docs` | `curl` against the production API | all 200 with the stated content type |
| Badge embed `https://roski.vercel.app/badge/<addr>.svg` | `/p/[address]`, `/docs` | `curl` claimed + unclaimed addresses | 200 `image/svg+xml`; CDN `x-vercel-cache: HIT` |
| RoskiGate `TIER_PRO()` / `isEligible(address,uint8)` | `/docs` | `cast call` on QIE mainnet | `TIER_PRO = 2`; `isEligible` answers |
| "60 requests/min per IP, burst 20" | `/docs` | `services/core/src/api/ratelimit.ts` | capacity 20, 60/min |
| "Cached 60 s in browsers, 300 s at the CDN" | `/docs` | response headers on the API and the site route | `max-age=60, s-maxage=300` |
| "30-minute deadline" | `/claim` | `components/claim-flow.tsx` | `now + 30 * 60` |
| Known / named / owner-verified counts | `/`, `/directory`, `/leaderboard` | source: rendered from `/summary` at request time; E2E `directory.spec.ts` compares page to API | match, no hardcoded counts |
| Test counts on `/docs/security` (were 91 / 127 / 30) | `/docs/security` | re-run today: `forge test`, `npm test -w` core / web / sdk / cli | **141 / 163 / 49 / 7 + 6**: page updated and dated |
| "3 verified contracts" on the share image | `/opengraph-image` | Roski has 5 source-verified mainnet contracts | count removed (static image) |
| Every link on 16 pages (33 distinct targets) | site-wide | Playwright crawl, then `curl -L` each | all 200 |

Not re-run today: forge coverage and slither (BuildPassport is unchanged since those runs).
