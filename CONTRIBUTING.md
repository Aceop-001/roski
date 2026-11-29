# Contributing to Roski

## Setup

```bash
git clone https://github.com/Aceop-001/roski && cd roski
npm ci
cp .env.example .env
```

See the README for running the API and website locally. Foundry is needed only for `packages/contracts`.

## Workflow

1. Branch from `main`: `git checkout -b feat/short-description` (or `fix/…`, `docs/…`).
2. Keep each pull request to one change.
3. Before pushing, run:

   ```bash
   npm run typecheck
   npm run lint
   npm test
   cd packages/contracts && forge test    # if you touched the contracts
   ```

4. Open a pull request against `main` and describe what changed and how you checked it.

Merging to `main` deploys automatically: the website to Vercel, and the API to Railway when `services/core`,
`packages/shared` or the root package files change.

## Ground rules

- Never commit private keys, mnemonics, API tokens or `.env` files.
- Numbers shown in the UI must come from the API or a chain read, never hard-coded.
- `BuildPassport.sol` is deployed and frozen; changes to it need a new deployment and a discussion first.
- Bug fixes come with a test that fails without the fix.

## Commit messages

Short imperative subject with a scope, for example `web: add dark mode toggle` or `core: retry RPC at boot`.
