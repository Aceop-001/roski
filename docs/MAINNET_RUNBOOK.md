# Mainnet runbook — QIE mainnet (chain 1990)

Owner directive: `ROSKI_MAINNET_PUSH_CLAUDE_CODE_PROMPT.md` (2026-11-29). Deployer `0x656dCd8563Eea4AdD1A60939f666D5e3725B9178`
(throwaway key in the git-ignored `.env`, never printed). Funded 0.3 QIE by the owner, tx
`0xe635c2a392fd3def6ee8fa52e385fd94d71d2e21f48002627fe4ed17e5f63eca` (block 12,248,262).

`ROSKI_MAINNET_APPROVED=true` is set **inline on each mainnet command only**, never exported in a shared shell or file.
All contracts are immutable (no proxy). "Rollback" for a contract therefore means: stop using that address, record it
as abandoned in `docs/DEPLOYMENTS.md`, fix, redeploy. Nothing can be edited in place.

## Addresses

| Contract | Address | Deploy tx | Block | Verified |
|---|---|---|---:|---|
| BuildPassport | `0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7` | `0xb778e67c…3242` | 12248320 | Pass - Verified |
| ValidatorNames | `0x2035dCe456B5B74C563a86FbDB036541b2bE1CA6` | `0xea20a583…c1e8` | 12248329 | Pass - Verified |
| RoskiGate | `0xb3022B4736BD2AEC04F4662eB7661886C4B6F650` | `0x73c288ec…f499` | 12248336 | Pass - Verified |

## External dependencies (probed read-only 2026-11-29)

| What | Address | Probe |
|---|---|---|
| QUSDC | `0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5` | `symbol` "QUSDC", `decimals` 6 |
| QIE ID reverse resolver | `0x76ec8ed377cc0d36d1b48027ac7892ec6799171e` | `resolve(address)` → string, e.g. `"kenz.qie"` for `0x08e7…b1c0` — matches `RoskiGate._hasText` |
| QIE ID resolver proxy | `0x26ccb3fabd6db18834987134d715ba2346ce7223` | `resolve(address)` reverts — **not** usable by RoskiGate |

## Steps

Shell prelude for every step: `set -a; . ./.env; set +a; R=https://rpc1mainnet.qie.digital; cd packages/contracts` (the `/api/eth-rpc` gateway rejects forge's block-pinned reads, D-026)

| # | Step | Command | Rollback |
|---|---|---|---|
| 0 | Preflight | `cast chain-id --rpc-url $R` (1990) · `cast balance $DEPLOYER_ADDRESS --rpc-url $R` | none (read-only) |
| 1a | Dry run, BuildPassport | `ROSKI_MAINNET_APPROVED=true forge script script/Deploy.s.sol:Deploy --rpc-url $R --sender $DEPLOYER_ADDRESS --slow -vvv` | none (no broadcast) |
| 1b | Deploy BuildPassport | same + `--private-key "$DEPLOYER_KEY" --broadcast` | abandon address, redeploy |
| 1c | Deploy ValidatorNames | `ROSKI_MAINNET_APPROVED=true forge script script/DeployValidatorNames.s.sol --rpc-url $R --private-key "$DEPLOYER_KEY" --broadcast --slow` | abandon address, redeploy |
| 1d | Deploy RoskiGate | `ROSKI_MAINNET_APPROVED=true PASSPORT_ADDRESS=… VALIDATORS_ADDRESS=… QUSDC_ADDRESS=0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5 QIE_ID_RESOLVER=0x76ec8ed377cc0d36d1b48027ac7892ec6799171e forge script script/DeployRoskiGate.s.sol --rpc-url $R --private-key "$DEPLOYER_KEY" --broadcast --slow` | abandon address, redeploy |
| 1e | Per contract: receipt + code + bytecode match | `cast receipt <tx> status` · `cast code <addr>` vs `out/*.json` deployedBytecode (immutables masked) | — |
| 1f | Verify source (≤ 40 min, 2 tries each) | `POST https://mainnet.qie.digital/api` `verifysourcecode` (standard-JSON input from forge build-info — reproduces bytecode, D-007), poll `checkverifystatus` | record `UNVERIFIED` + exact error |
| 1g | Post-deploy reads | `supportsInterface(0xb45a3c0e)` · `locked(id)` · transfer reverts `Soulbound` · `nameOf`/`resolve` after the first claim | — |
| 2 | Role handover | owner wallet: `grantRole` ×3 → read back `hasRole` → deployer `renounceRole` ×3 → read back. No owner wallet: keep deployer, write `OWNER HANDOVER PENDING` | re-grant from the owner wallet (deployer can't after renouncing) |
| 3 | Hosting | Railway (core + volume) · Vercel (web) · domain — owner accounts required | redeploy previous image |
| 4 | First claims | only contracts the deployer/owner controls (R6) | `revoke(addr)` |

## Gas estimate (testnet receipts × 0.975 gwei)

BuildPassport 2,930,581 + ValidatorNames 1,087,561 + RoskiGate 435,164 = 4,453,306 gas ≈ **0.0043 QIE**. Three first
claims ≈ 0.7 M gas ≈ 0.0007 QIE. Balance 0.3 QIE.

## P3 — Hosting settings (owner clicks; Railway and Vercel APIs are blocked from the build session)

Tested here from a clean checkout on Node 22: `npm ci` → 0 (root `prepare` builds shared → sdk → cli) ·
`npm run build -w @roski/core` → 0 · `npm run build -w @roski/web` → 0 · `migrate` + `node dist/main.js` on an empty DB →
serves, indexer backfills, `/health` 503 until caught up (by design).

### Core → Railway (one service, one volume)
- New Project → Deploy from GitHub repo → `Aceop-001/roski` (root directory: repo root).
- Build command: `npm run build -w @roski/core`
- Start command: `npm run migrate -w @roski/core && (npm run seed -w @roski/core || true) && npm run start -w @roski/core`
  (first boot: seed ≈ 35 min before the API listens; later boots skip the walk; `|| true` keeps the API starting if the explorer is down)
- Volume mounted at `/data`. Replicas: 1. Restart policy: on failure.
- Variables:
  `DB_PATH=/data/roski.db` · `QIE_RPC_URL=https://mainnet.qie.digital/api/eth-rpc` · `QIE_CHAIN_ID=1990` ·
  `EXPLORER_API=https://mainnet.qie.digital/api/v2` · `PASSPORT_ADDRESS=0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7` ·
  `PASSPORT_DEPLOY_BLOCK=12248320` · `INDEX_WINDOW_HOURS=72` · `INDEX_CONCURRENCY=16` · `INDEX_MAX_CONCURRENCY=32` ·
  `INDEX_CONFIRMATIONS=12` · `ROSKI_INTERNAL_TOKEN=<long random string, owner-generated>`
- Networking → Generate Domain → `https://<core>.up.railway.app`

### Web → Vercel
- Add New → Project → Import `Aceop-001/roski` → Root Directory `apps/web` (framework Next.js).
- Environment variables:
  `NEXT_PUBLIC_API_URL=https://<core>.up.railway.app/api/v1` · `ROSKI_INTERNAL_TOKEN=<same string as Railway>` ·
  `NEXT_PUBLIC_CHAIN_ID=1990` · `NEXT_PUBLIC_PASSPORT_ADDRESS=0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7` ·
  `NEXT_PUBLIC_RPC_URL=https://rpc1mainnet.qie.digital` · `NEXT_PUBLIC_EXPLORER_URL=https://mainnet.qie.digital`
- Deploy → `https://<web>.vercel.app` (optionally a custom domain). All API reads are server-side, so CORS does not apply.

Rollback: Railway/Vercel "redeploy previous deployment"; the SQLite file on the volume survives redeploys.
