# Roski

**A registry that gives every deployed QIE smart contract a verifiable name and owner** — live activity from the
chain, an on-chain soulbound passport that says who stands behind a contract, and an API / SDK / CLI to read it.

> **Status, 2026-11-28 — read this first.**
> - **QIE mainnet (1990):** the registry (seed + 72 h indexer + API + web) runs against real mainnet data, read-only.
>   The **passport contract is not deployed on mainnet yet**; that step waits for explicit owner approval (D-003).
> - **QIE testnet (1983):** `BuildPassport`, `ValidatorNames` and `RoskiGate` deployed (v3; [`docs/DEPLOYMENTS.md`](docs/DEPLOYMENTS.md)); passport: 5 contracts claimed (7 successful claim txs: 5 first claims +
>   2 re-claims after revoke, one of them made **through the browser UI**) — explorer links below. Source **not verified** on the testnet explorer (D-007/D-008).
> - **No public URL yet.** Hosting (§16: Railway + Vercel, `roski.xyz`) is not set up; everything below runs locally.
> - **No payments.** Roski moves no money; there is no settlement to claim.

## What it does

| Pillar | Delivered by |
|---|---|
| **Identity** | `BuildPassport.sol` — EIP-712 claim, soulbound ERC-721 + ERC-5192, token id = the contract address, on-chain `resolve()` / `nameOf()`. At claim time it calls the contract's own `owner()`: a match is **owner-verified**, anything else is **self-declared**. |
| **Registry** | Contracts seeded from the QIE explorer (290) + new deployments seen by our indexer; 72 h of mainnet blocks indexed with an in-order checkpoint; search, filters, profiles, a checker with one verdict (found / revoked / none). |
| **Developer surface** | REST API v1 (8 routes + OpenAPI), `@roski/sdk`, `npx roski` CLI, SVG badge, `/docs`, on-chain `RoskiGate` (testnet). |

Source published (explorer) and ownership (passport) are **separate checks** with separate badges. Roski never calls
a contract "unverified".

## Try it locally

Prerequisites: Node 22, npm 10, git. Foundry (`forge`) only for the contract.

```bash
git clone <repo> roski && cd roski && npm ci          # also builds shared → sdk → cli (no separate build step)
npm run migrate                                         # creates services/core/data/roski.db (idempotent)
npm run seed                                            # ≈ 35 min, resumable: QIE explorer contracts → registry
npm run dev:core                                        # API :4000 + mainnet indexer (read-only, no keys)
```

Run the seed **before** `dev:core` — SQLite has one writer at a time (§7). Set the same random
`ROSKI_INTERNAL_TOKEN` for core and web (D-020) so the web server's page renders are not rate-limited as one client. In a second terminal:

```bash
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1 npm run dev:web     # → http://localhost:3000
export ROSKI_API_URL=http://localhost:4000/api/v1
npx roski list --limit 5
npx roski check 0x19129053e9c379798c377c12c29feb006178e0ae            # a busy mainnet contract → "No passport"
```

1. Open `http://localhost:3000/explore` — contracts ranked by our indexed activity, with "indexed through block N".
2. Open any row → profile (activity, latest transactions, passport panel, provenance with sources).
3. Open `/check/<address>` → one verdict + the facts behind it, and amber warnings when another live name looks alike.

What a fresh start looks like (measured from a clean clone, 2026-11-28): data routes answer within ~5 s but carry
`meta.stale: true`, and `/api/v1/health` returns **503 until the 72 h backfill catches up** (≈ 13 min here at
83–106 blocks/s; §10: degraded while > 500 blocks behind). Skip the seed and the registry starts empty —
`roski list` prints "no contracts match" until the indexer reaches contracts created inside the window — while
`roski check` / `/check` work immediately for any address.

## Verify the claims

### Tests — run on 2026-11-28, all passing

| Suite | Command | Result |
|---|---|---|
| Contracts: BuildPassport, ValidatorNames, RoskiGate (fuzz, gas budgets, mutation-checked) | `cd packages/contracts && forge test` | **91 passed** |
| Core: DB, seed, indexer + rolling window, passport sync, API, name similarity | `npm run test -w @roski/core` | **116 passed** |
| Web: formatting, verdicts, warnings copy, EIP-712 typed data, OpenAPI | `npm run test -w @roski/web` | **25 passed** |
| SDK | `npm run test -w @roski/sdk` | **7 passed** |
| CLI | `npm run test -w @roski/cli` | **6 passed** |
| E2E + accessibility (390 px, 1440 px) | `cd apps/web && ./e2e/run-local.sh` | **6 passed** · axe 0 critical / 0 serious on 7 pages |
| Typecheck / lint | `npm run typecheck` · `npm run lint -w @roski/web` | exit 0 · exit 0 |

**245 unit/contract tests + 6 E2E.** Also measured: contract line coverage 100 % (`forge coverage --no-match-path test/BuildPassport.gas.t.sol`),
Slither 0 high / 0 medium in our code, Lighthouse mobile performance 99 on `/` and `/explore`. Evidence, including
mutation tests and live runs: [`docs/AUDIT.md`](docs/AUDIT.md). Gas: [`docs/GAS.md`](docs/GAS.md).

### On-chain — QIE testnet (chain 1983)

| What | Link |
|---|---|
| `BuildPassport` contract | [`0xdF5C43c7667a76EbEDAE202d2cA7C494f385b598`](https://testnet.qie.digital/address/0xdF5C43c7667a76EbEDAE202d2cA7C494f385b598) |
| Deploy tx (block 10,019,292) | [`0xd4ed4298…9736`](https://testnet.qie.digital/tx/0xd4ed4298cd7d947d44291dddb2c60b052838bffb6c77c253b180f3782d199736) |
| Revoke → re-claim (same token id re-minted) | [revoke `0xadc3c546…afef`](https://testnet.qie.digital/tx/0xadc3c54651be0b4d3f5213844bbc09e659fd0ca2ce70103e59b04e4019beafef) → [re-claim `0x3e4c4fdc…3d90`](https://testnet.qie.digital/tx/0x3e4c4fdcb23bd955695e9518c19c541ae790666ca0ba06c93ab08ac0214a3d90) |
| Claim made through the `/claim` browser UI | [`0x0aa16046…1382`](https://testnet.qie.digital/tx/0x0aa1604694d9e8d6ecded85d99b3660419e3f18fd4e99b06ada60d3777a31382) (owner-verified, re-claim of a revoked passport) |

Every transaction, including one **failed** attempt (under-gassed by a QIE node bug, D-017), is listed in
[`docs/DEPLOYMENTS.md`](docs/DEPLOYMENTS.md). Read any of it yourself:

```bash
cast call 0xdF5C43c7667a76EbEDAE202d2cA7C494f385b598 "nameOf(address)(string)" 0x682dD8818Cd86784c0B95C23968A2d4EB9154e1c \
  --rpc-url https://rpc4testnet.qie.digital                                      # → "roski-demo-1b"
```

The testnet explorer has not indexed either deploy's creation tx, so it cannot verify the source; the standard-JSON
input reproduces the deploy bytecode byte-for-byte (D-007). Mainnet verification is part of the mainnet step.

## Stack (what the code actually uses)

| Layer | Packages |
|---|---|
| Contract | Solidity 0.8.24 (shanghai, optimizer 200), OpenZeppelin 5.0.2, Foundry 1.5.1 |
| `@roski/core` | Node 22, Fastify 5, better-sqlite3 (WAL), viem, zod — API + indexer + passport sync in one process |
| `@roski/web` | Next.js 15 (App Router, server components), Tailwind 4, wagmi 2 + viem (injected wallet only), GSAP + Lenis on `/` only |
| `@roski/shared` | Zod schemas → API validation, SDK validation, `openapi.json` |
| `@roski/sdk`, `@roski/cli` | fetch + zod; commander |

```
packages/contracts   BuildPassport, ValidatorNames, RoskiGate, NameRules; tests; deploy + demo scripts
packages/shared      Zod schemas (API v1 contract)
packages/sdk         resolve · getContract · listContracts · badgeUrl
packages/cli         roski resolve | check | list
services/core        migrations, seed, indexer, passport sync, REST API
apps/web             /, /explore, /p/[a], /check/[a], /claim/[a], /docs, /status
```

## Using it

API reference with every route generated from the live OpenAPI document: **`/docs`** in the web app, or
`GET /api/v1/openapi.json`.

```bash
curl -s localhost:4000/api/v1/resolve/0x<address>       # 200 with claimed:false when unclaimed — never 404
npx roski resolve 0x<address>                            # exit 0 live passport · 1 none · 2 transport/usage
```

```ts
import { resolve } from "@roski/sdk";
const p = await resolve("0x…");   // { claimed, revoked, owner, name, attested, owner_verified, … }
```

## Contracts, database, deployment (for maintainers)

```bash
cd packages/contracts && forge build && forge test          # Foundry; deps are git submodules (OZ v5.0.2, forge-std v1.9.3)
npm run backup                                              # better-sqlite3 online backup → services/core/backups/
npm run seed                                                # explorer seed; in a proxied sandbox prefix NODE_USE_ENV_PROXY=1
```

Deployment order is fixed: local → QIE testnet → testnet acceptance → **QIE mainnet only after explicit owner
approval**. `script/Deploy.s.sol` refuses chain 1990 unless `ROSKI_MAINNET_APPROVED=true`. Testnet and mainnet use
separate env files (`.env.testnet.example`, `.env.example`) and separate databases.

## Known limitations

- **Coverage of the registry.** The explorer's address list omits zero-balance addresses; we add all verified contracts
  from a second endpoint and every contract created inside the 72 h window, but older unverified contracts that hold
  no QIE are not discoverable (D-011). Internal `CREATE`/`CREATE2` deployments are invisible without tracing (D-012).
- **Transaction status is not shown** — this gateway has no `eth_getBlockReceipts`, so receipts are not fetched.
- **`owner_verified` is a claim-time fact** from the contract's `owner()`; the API's `/resolve` re-reads it live.
- **QIE `eth_fillTransaction` under-estimates gas**; Roski's own scripts pass `eth_estimateGas` results instead (D-017).
- **Default SDK/CLI URL `https://api.roski.xyz/api/v1` is not live** until hosting exists; set `ROSKI_API_URL`.

## Out of scope

Block explorer, internal transactions, wallet graphs, token pages, DeFi analytics, NFT marketplace, DAO tooling,
notifications, mobile app, GraphQL, websockets, admin CMS, paid tiers. Every deviation from the build spec and its
reason is recorded in [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Contributors

- [@Aceop-001](https://github.com/Aceop-001) — owner
- [@Nyxiflare](https://github.com/Nyxiflare) — contributor (frontend and backend)

Pushes to `main` deploy automatically: the website to Vercel, the API to Railway (Railway only for changes under
`services/core/`, `packages/shared/` or the root package files). Run `npm run typecheck` and `npm test` before pushing.
