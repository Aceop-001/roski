<div align="center">

<img src=".github/assets/logo.svg" width="56" alt="Roski logo" />

# Roski

**Verifiable names and owners for QIE smart contracts.**

[Website](https://roski.xyz) · [Atlas](https://roski.xyz/atlas) · [Directory](https://roski.xyz/directory) · [Learn](https://roski.xyz/learn) · [Launch demo](https://youtu.be/ZEOSmQICPU8) · [Docs](https://roski.xyz/docs) · [API](https://roski-core-production.up.railway.app/api/v1/stats)

[![QIE mainnet](https://img.shields.io/badge/QIE-mainnet%20%C2%B7%201990-ff2e36)](https://mainnet.qie.digital/address/0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7)
[![Contracts indexed](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Froski-core-production.up.railway.app%2Fapi%2Fv1%2Fstats&query=%24.data.contracts_total&label=contracts%20indexed&color=0b0b0c)](https://roski.xyz/explore)
[![Passports](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Froski-core-production.up.railway.app%2Fapi%2Fv1%2Fstats&query=%24.data.contracts_with_passport&label=passports&color=ff2e36)](https://roski.xyz/explore?identity=claimed)
[![Indexer lag](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Froski-core-production.up.railway.app%2Fapi%2Fv1%2Fstats&query=%24.data.lag_blocks&label=indexer%20lag&suffix=%20blocks&color=1f7a4d)](https://roski.xyz/status)
[![License: MIT](https://img.shields.io/badge/license-MIT-0b0b0c)](LICENSE)

<a href="https://youtu.be/ZEOSmQICPU8"><img src="https://img.youtube.com/vi/ZEOSmQICPU8/maxresdefault.jpg" alt="Watch the Roski launch demo on YouTube" width="900" /></a>
<br /><sub>▶ <a href="https://youtu.be/ZEOSmQICPU8">Watch the launch demo on YouTube</a></sub>

<a href="https://roski.xyz">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/home-dark.jpg" />
  <img src=".github/assets/home-light.jpg" alt="Roski home page" width="900" />
</picture>
</a>

</div>

## Why Roski

On QIE, a deployed contract is just a hex address. A block explorer can tell you the source code was published,
but not **who stands behind it**, and nothing stops a copycat from using a familiar name.

Roski adds that missing layer:

- **A passport per contract.** A soulbound token whose id *is* the contract address binds one unique name to it.
- **An honest owner check.** When a name is claimed, Roski calls the contract's own `owner()`. A match is
  **owner-verified**; anything else is clearly labelled **self-declared**.
- **One answer for anyone.** Wallets, dapps, CI pipelines and other contracts can ask "who is this contract?" through
  the website, a REST API, a TypeScript SDK, a CLI, an SVG badge, or on chain.
- **Endorsements with weight.** Any wallet can endorse a contract once through `RoskiEndorse`. The directory's "Most endorsed" view ranks by
  endorsers who have their own on-chain activity, so a batch of fresh wallets doesn't move it.
- **A map of who touches what.** The Atlas draws every known contract and every wallet that called or deployed one.

> Roski identifies contracts. It does not audit them, and a passport is not a safety rating. "Source published" and
> "owner verified" are always shown as two separate facts.

## Live on QIE mainnet

All five contracts are deployed on QIE mainnet (chain 1990) and source-verified on the QIE explorer.

| Contract | Address | Role |
|---|---|---|
| `BuildPassport` | [`0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7`](https://mainnet.qie.digital/address/0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7) | Soulbound EIP-712 name passports (ERC-721 + ERC-5192) |
| `ValidatorNames` | [`0x2035dCe456B5B74C563a86FbDB036541b2bE1CA6`](https://mainnet.qie.digital/address/0x2035dCe456B5B74C563a86FbDB036541b2bE1CA6) | Validators name their own signing key |
| `RoskiGate` | [`0xb3022B4736BD2AEC04F4662eB7661886C4B6F650`](https://mainnet.qie.digital/address/0xb3022B4736BD2AEC04F4662eB7661886C4B6F650) | `isEligible(who, tier)` for identity-gated access |
| `RoskiDirectory` | [`0x7830Eb514aB4154C77dC4d346376dB9B87CB0294`](https://mainnet.qie.digital/address/0x7830Eb514aB4154C77dC4d346376dB9B87CB0294) | Name proposals and one tier for every contract |
| `RoskiEndorse` | [`0x2f5E5199F874356AD196226C4B96f1FFbd52A38b`](https://mainnet.qie.digital/address/0x2f5E5199F874356AD196226C4B96f1FFbd52A38b) | Any wallet can endorse a contract once, and revoke it |

Every deployment, role transfer and claim transaction is listed in [`docs/DEPLOYMENTS.md`](docs/DEPLOYMENTS.md).

<p align="center">
  <a href="https://roski.xyz/p/0x96466aff3fd5602cea0563bec105e049a56feae0"><img src="https://roski.xyz/badge/0x96466aff3fd5602cea0563bec105e049a56feae0.svg" alt="Live Roski badge for roski-demo" /></a>
  <br /><sub>A live badge: name and tier, for any contract. Embed code is on every contract page.</sub>
</p>

## Directory and tiers

Every contract Roski knows is listed at [roski.xyz/directory](https://roski.xyz/directory) with a
name, a tier and the source of that name. Anyone can propose a name for a contract through `RoskiDirectory`;
a proposal is a suggestion, not a claim. Tiers are computed on chain by `RoskiDirectory.tierOf(address)`:

| Tier | Label | Meaning |
|---|---|---|
| 3 | ATTESTED | Passport attested by Roski |
| 2 | OWNER-VERIFIED | Passport whose `owner()` matched the claimant |
| 1 | SELF-DECLARED | Passport without an owner match, or the contract proposed its own name |
| 0 | PROPOSED | Someone else proposed the name; shown in grey, never as a claim |
| — | DERIVED | No Roski name; the QIE explorer's contract name, shown as `~Name` |

## Screenshots

| Roski Atlas: the QIE contract map | Contract profile with endorsements |
|---|---|
| <a href="https://roski.xyz/atlas"><img src=".github/assets/atlas-dark.jpg" alt="Roski Atlas, an interactive map of QIE contracts and wallets" /></a> | <a href="https://roski.xyz/p/0x96466aff3fd5602cea0563bec105e049a56feae0"><img src=".github/assets/profile-dark.jpg" alt="Contract profile with tier, endorsements and badge" /></a> |
| **Passport check** | **Directory: names, tiers and endorsements** |
| <a href="https://roski.xyz/check/0x96466aff3fd5602cea0563bec105e049a56feae0"><img src=".github/assets/check-light.jpg" alt="Passport check page" /></a> | <a href="https://roski.xyz/directory"><img src=".github/assets/directory-dark.jpg" alt="Directory with tiers and endorsement counts" /></a> |
| **Learn: risks, explained with real QIE contracts** | **Live indexer status** |
| <a href="https://roski.xyz/learn"><img src=".github/assets/learn-light.jpg" alt="Learn index" /></a> | <a href="https://roski.xyz/status"><img src=".github/assets/status-dark.jpg" alt="Status page" /></a> |

## Architecture, live

These diagrams are not recordings. Each one is drawn by roski.xyz from the running system every time it loads: the block
numbers, lag and counts in them are live, and the motion is part of the image. Click one to explore it on the site.

<p align="center"><a href="https://roski.xyz/docs/architecture#system"><img src="https://roski.xyz/live/system-map.svg" alt="Roski system map, live: QIE mainnet and the explorer feed the indexer and API, which serve the website, SDK, CLI and badge" width="900" /></a></p>

<p align="center"><a href="https://roski.xyz/docs/architecture#claim"><img src="https://roski.xyz/live/claim-sequence.svg" alt="Claim sequence, live: the eight steps from typed message to passport" width="900" /></a></p>

<p align="center"><a href="https://roski.xyz/docs/architecture#endorse"><img src="https://roski.xyz/live/weighted-endorsements.svg" alt="Weighted endorsements, live: only endorsers with their own history on QIE move the ranking" width="900" /></a></p>

<p align="center"><a href="https://roski.xyz/docs/architecture#indexer"><img src="https://roski.xyz/live/indexer-frontier.svg" alt="Indexer frontier, live: batches finish in any order and the checkpoint only moves over a contiguous run" width="900" /></a></p>

### The Atlas, in use

<p align="center"><a href="https://roski.xyz/atlas"><img src=".github/assets/atlas-play.gif" alt="Using the Roski Atlas: dragging, zooming, switching wallets, calls, deploys and unlinked contracts on and off, then searching QUSDC and opening its details" width="900" /></a><br /><sub>Drag, zoom, switch layers, search and select. <a href="https://roski.xyz/atlas">Open the live Atlas</a></sub></p>

## Try it

No setup needed for the first two:

```bash
# Ask the live API about a contract
curl -s https://roski-core-production.up.railway.app/api/v1/check/0x96466aff3fd5602cea0563bec105e049a56feae0
```

Or open <https://roski.xyz/check/0x96466aff3fd5602cea0563bec105e049a56feae0>.

The CLI runs from a clone of this repository (it is not published to npm yet) and talks to the live API by default:

```bash
git clone https://github.com/Aceop-001/roski && cd roski
npm ci                                                        # also builds the SDK and CLI
node packages/cli/bin/roski.mjs check 0x96466aff3fd5602cea0563bec105e049a56feae0   # Passport found — "roski-demo"
node packages/cli/bin/roski.mjs list --limit 5
```

## How it works

```
QIE mainnet ──blocks──▶ Indexer + API ──▶ Website · SDK · CLI · Badge
QIE explorer ──seed───▶   (SQLite)
Your wallet ──sign + claim──▶ BuildPassport ──owner()──▶ your contract
Other protocols ──isEligible()──▶ RoskiGate ──▶ BuildPassport · ValidatorNames · QUSDC · QIE ID
```

1. **Claim.** You sign one EIP-712 message (contract, your address, name, nonce, 30-minute deadline) and send one
   transaction. The signature is bound to chain 1990 and the passport contract, works once, and only you can submit it.
2. **Owner check.** During the claim, `BuildPassport` calls your contract's `owner()` with a 30,000-gas cap and records
   whether it matched.
3. **Index.** The indexer follows QIE mainnet block by block, keeps a rolling 72-hour window of activity, and survives
   reorgs and RPC failures without skipping blocks.
4. **Read.** Anyone can resolve a contract through the website, the API, the SDK, the CLI or `resolve()` on chain.
   `/check` also warns when a name looks like another one (`qu5dc` vs `qusdc`).

Each step is drawn as an animated diagram, with live values, at
[roski.xyz/docs/architecture](https://roski.xyz/docs/architecture).

## For developers

**REST API** — OpenAPI 3.1 at [`/api/v1/openapi.json`](https://roski-core-production.up.railway.app/api/v1/openapi.json).
Unclaimed contracts return `200` with `claimed: false`, so it is safe to call for any address.

| Route | Returns |
|---|---|
| `GET /check/{address}` | One verdict (`claimed`, `revoked`, `none`) plus look-alike warnings |
| `GET /resolve/{address}` | Passport details, read live from chain |
| `GET /contracts` | Search, filter and sort the registry |
| `GET /contracts/{address}` | One contract's profile and activity |
| `GET /directory` | Every contract with its name, tier, name source and endorsements (`filter=named\|verified\|endorsed\|all`) |
| `GET /summary` | Known, named, owner-verified and endorsement totals |
| `GET /endorsements/{address}` | Active endorsements of a contract, total and weighted |
| `GET /leaderboard` | Contracts ranked by weighted, then total endorsements |
| `GET /builder/{address}` | A deployer's profile and the contracts it deployed |
| `GET /atlas` | The wallet ↔ contract graph behind the Atlas |
| `GET /badge/{address}.svg` | Embeddable badge (also at `roski.xyz/badge/{address}.svg`) |
| `GET /stats`, `GET /health` | Indexer state |

**SDK** (from a clone)

```ts
import { resolve } from "@roski/sdk";

const passport = await resolve("0x96466aff3fd5602cea0563bec105e049a56feae0");
// { claimed: true, name: "roski-demo", owner_verified: true, ... }
```

**Gate access on chain**

```solidity
interface IRoskiGate {
    function isEligible(address who, uint8 tier) external view returns (bool);
}

contract MyApp {
    IRoskiGate constant GATE = IRoskiGate(0xb3022B4736BD2AEC04F4662eB7661886C4B6F650);

    function join() external {
        require(GATE.isEligible(msg.sender, 2), "needs a Roski name and 25 QUSDC");
    }
}
```

Tier 1: has a Roski name. Tier 2: named and holds at least 25 QUSDC. Tier 3: tier 2 plus a QIE ID or a validator name.

## Run it locally

Requires Node 22 and npm 10. Foundry is only needed for the contracts.

```bash
npm ci
npm run migrate          # create the SQLite database
npm run seed             # import QIE mainnet contracts from the explorer (~35 min, resumable)
npm run dev:core         # API on :4000 + mainnet indexer (read-only, no keys)
```

In a second terminal:

```bash
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1 npm run dev:web    # http://localhost:3000
```

Copy `.env.example` to `.env` first. The indexer needs no private key; keys are only used by the deploy scripts in
`packages/contracts/script`, which refuse to touch mainnet unless `ROSKI_MAINNET_APPROVED=true`.

## Project structure

```
apps/web             Next.js website (atlas, explore, directory, learn, check, claim, docs, status)
services/core        Indexer, explorer seed, passport sync and REST API (Fastify + SQLite)
packages/contracts   BuildPassport, ValidatorNames, RoskiGate, RoskiDirectory, RoskiEndorse (Solidity, Foundry)
packages/shared      Zod schemas shared by the API, SDK and OpenAPI document
packages/sdk         TypeScript client
packages/cli         roski resolve | check | list
docs                 Deployments, audit log, decisions, gas report
```

**Stack:** Solidity 0.8.24 · OpenZeppelin 5 · Foundry · Node 22 · Fastify 5 · SQLite · viem · Next.js 15 ·
Tailwind 4 · wagmi. The website runs on Vercel at [roski.xyz](https://roski.xyz); the indexer and API run on Railway.

## Testing

Counts from the last full run on 2026-11-30.


| Suite | Command | Tests |
|---|---|---:|
| Contracts (unit, fuzz, gas) | `cd packages/contracts && forge test` | 141 |
| Indexer and API | `npm test -w @roski/core` | 163 |
| Website | `npm test -w @roski/web` | 49 |
| SDK / CLI | `npm test -w @roski/sdk` · `-w @roski/cli` | 7 / 6 |
| End-to-end + accessibility (390 px and 1440 px, light and dark) | `cd apps/web && ./e2e/run-local.sh` | 32 |

`BuildPassport` has 100% line coverage and Slither reports no high or medium findings on any contract. Results and
methods are recorded in [`docs/AUDIT.md`](docs/AUDIT.md); there has been no third-party audit.

## Security

Please report vulnerabilities privately through
[GitHub security advisories](https://github.com/Aceop-001/roski/security/advisories/new). See [SECURITY.md](SECURITY.md).

## Team

<table>
  <tr>
    <td align="center"><a href="https://github.com/Aceop-001"><img src="https://github.com/Aceop-001.png" width="80" alt="Aceop-001" /><br /><b>Aceop-001</b></a><br />Backend</td>
    <td align="center"><a href="https://github.com/Nyxiflare"><img src="https://github.com/Nyxiflare.png" width="80" alt="Nyxiflare" /><br /><b>Nyxiflare</b></a><br />Frontend</td>
  </tr>
</table>

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
