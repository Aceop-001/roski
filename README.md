# Roski

A registry that gives a deployed smart contract a verifiable name and owner (QIE, chain 1990).

Status: **M12 — design pass (Lighthouse mobile 99 on / and /explore); SDK + `npx roski` CLI; /explore, /p profile and /check verdicts and /claim (wallet sign + tx, proven on testnet) on live data; REST API v1 (8 routes); indexer lag 0–1; passport sync verified on testnet; 292 contracts. Contract live on QIE testnet (unverified on explorer, D-007/D-008). Mainnet untouched.**

## M0 acceptance

```bash
git clone <repo> && cd roski && npm ci && npm run typecheck \
  && npm run build -w @roski/shared && cd packages/contracts && forge build
```

Prerequisites: Node 22, npm 10, git, Foundry (`forge`). Contract dependencies (forge-std v1.9.3,
OpenZeppelin v5.0.2) are git submodules under `packages/contracts/lib`.

## Deployment policy

Local → QIE testnet → testnet acceptance → QIE mainnet **only after explicit owner approval**.
Testnet and mainnet configs are separate (`.env.testnet.example`, `.env.example`). See `docs/DECISIONS.md` D-003.

## Contract tests (local)

```bash
cd packages/contracts
forge test
forge coverage --no-match-path test/BuildPassport.gas.t.sol --report summary
slither .        # pip install slither-analyzer
```

Evidence: `docs/AUDIT.md`, gas: `docs/GAS.md`.

## Database (local)

```bash
npm run migrate          # idempotent — second run prints "up to date"
npm run backup           # better-sqlite3 db.backup() → services/core/backups/roski-YYYY-MM-DD.db
npm run test -w @roski/core
npm run seed             # mainnet explorer seed, ~35 min, resumable (in a proxied sandbox prefix NODE_USE_ENV_PROXY=1)
```

## API (local)

```bash
npm run dev:core                                   # API :4000 + indexer in one process
curl -s localhost:4000/api/v1/health
curl -s localhost:4000/api/v1/stats
curl -s "localhost:4000/api/v1/contracts?sort=activity&limit=5"
curl -s localhost:4000/api/v1/resolve/0x<address>   # 200 with claimed:false when unclaimed
curl -s localhost:4000/api/v1/openapi.json
```

## Web (local)

```bash
npm run dev:core                                              # API on :4000
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1 npm run dev:web   # http://localhost:3000/explore
npm run test -w @roski/web
```

## SDK and CLI

```bash
npm ci                                            # builds shared → sdk → cli; no separate build step
export ROSKI_API_URL=http://localhost:4000/api/v1 # default https://api.roski.xyz/api/v1 is not live until deploy
npx roski resolve 0x<address>                     # name, owner, attested — exit 1 if no live passport
npx roski check 0x<address>                       # verdict: found / revoked / none
npx roski list --verified --limit 10
```

```ts
import { resolve, getContract, listContracts, badgeUrl } from "@roski/sdk";
const p = await resolve("0x…");          // { claimed, revoked, owner, name, attested, owner_verified, … }
```
