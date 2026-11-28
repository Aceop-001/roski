# Roski

A registry that gives a deployed smart contract a verifiable name and owner (QIE, chain 1990).

Status: **M3 in progress — local anvil rehearsal done; QIE testnet deploy blocked on network details (docs/DEPLOYMENTS.md).** No API or UI yet. Nothing is deployed (no testnet, no mainnet).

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
