# Roski

A registry that gives a deployed smart contract a verifiable name and owner (QIE, chain 1990).

Status: **M7 — passport sync verified against the testnet passport; mainnet indexer live (72 h, lag 0–1), 292 contracts. Contract live on QIE testnet (unverified on explorer, D-007/D-008). Mainnet untouched.** No API or UI yet.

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
