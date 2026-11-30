# Deployments

Sequence (owner rule, D-003): **local → QIE testnet → testnet acceptance → QIE mainnet only after explicit owner approval.**

| Stage | Status |
|---|---|
| 1. Local (anvil) | **done** — rehearsal below |
| 2. QIE testnet | **done** — deployed, 5 claims, revoke → re-claim, all on chain 1983 (below) |
| 3. Testnet verification + acceptance | on-chain acceptance checks **pass** on both deployments; explorer source verification **pending** — the explorer has not indexed either creation tx (D-007) |
| ValidatorNames (v3 P4) | local **done** · testnet **deployed** (below) · mainnet not started |
| RoskiGate (v3 P6) | local **done** · testnet **deployed** (below) · mainnet not started |
| 4. QIE mainnet | **deployed + source verified** 2026-11-29 (BuildPassport, ValidatorNames, RoskiGate, RoskiDirectory, RoskiEndorse) — below |

## QIE MAINNET (chain 1990) — 2026-11-29 — owner-directed (mainnet push prompt), deployer funded by the owner

Deployer `0x656dCd8563Eea4AdD1A60939f666D5e3725B9178` (throwaway key, git-ignored `.env`), funded with 0.3 QIE by the owner
(tx [`0xe635c2a3…3eca`](https://mainnet.qie.digital/tx/0xe635c2a392fd3def6ee8fa52e385fd94d71d2e21f48002627fe4ed17e5f63eca), block 12,248,262).
Broadcast via `https://rpc1mainnet.qie.digital` (the `/api/eth-rpc` gateway rejects block-pinned state reads, D-026).
`ROSKI_MAINNET_APPROVED=true` set inline per command. Dry run first: 3,810,896 gas estimated, 0.0076 QIE.

| Contract | Address | Deploy tx | Block | Status | gasUsed | Source |
|---|---|---|---:|---|---:|---|
| `BuildPassport` | [`0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7`](https://mainnet.qie.digital/address/0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7) | [`0xb778e67cf9b5209d4c3bc1d2a248c62fbdacac35d7d9487f2e4b599077003242`](https://mainnet.qie.digital/tx/0xb778e67cf9b5209d4c3bc1d2a248c62fbdacac35d7d9487f2e4b599077003242) | 12248320 | 0x1 | 2,930,581 | **Pass - Verified** |
| `ValidatorNames` | [`0x2035dCe456B5B74C563a86FbDB036541b2bE1CA6`](https://mainnet.qie.digital/address/0x2035dCe456B5B74C563a86FbDB036541b2bE1CA6) | [`0xea20a583cad55715477187435ed075d0c9245caa07e0c0f69043a6947216c1e8`](https://mainnet.qie.digital/tx/0xea20a583cad55715477187435ed075d0c9245caa07e0c0f69043a6947216c1e8) | 12248329 | 0x1 | 1,087,561 | **Pass - Verified** |
| `RoskiGate` | [`0xb3022B4736BD2AEC04F4662eB7661886C4B6F650`](https://mainnet.qie.digital/address/0xb3022B4736BD2AEC04F4662eB7661886C4B6F650) | [`0x73c288ecf95e537e2219563e71b32c6d946ac48ff4814673214dcb846cc1f499`](https://mainnet.qie.digital/tx/0x73c288ecf95e537e2219563e71b32c6d946ac48ff4814673214dcb846cc1f499) | 12248336 | 0x1 | 435,644 | **Pass - Verified** |

RoskiGate constructor (read back with `cast call`): `passport` = BuildPassport above, `validators` = ValidatorNames
above, `qieIdResolver` = `0x76ec8ed377cC0d36D1B48027ac7892Ec6799171E` (QIE ID reverse resolver, D-026), `qusdc` =
`0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5` (QUSDC, 6 decimals), `proThreshold` = 25,000,000.

Checks: runtime bytecode of all three identical to the build artifacts after masking immutables (12,662 / 4,725 /
1,756 B) · `supportsInterface(0xb45a3c0e)` true · `totalClaims` 0 · `describe(0x08e7…b1c0)` (holds `kenz.qie`) →
`hasQieId = true` from the live resolver. Verification: standard-JSON input via the explorer's
`verifysourcecode` API (GUIDs `…6b0b9592`, `…6b0b95ab`, `…6b0b95b8`), first attempt each; `getsourcecode` returns
11,348 / 3,735 / 4,664 chars of source. Deployer balance after: 0.2955 QIE.

**Roles — handed over 2026-11-29.** Owner wallet `0x0FdEe24dbc6EDCa4316312C7461658F4A26e6007` (confirmed by the owner;
it also funded the deployer). Only `BuildPassport` has roles; `ValidatorNames` and `RoskiGate` have none (`owner()` reverts).

| Step | Tx | Block | Status | gasUsed |
|---|---|---:|---|---:|
| grant DEFAULT_ADMIN_ROLE → owner | [`0xe377f39423896e32ff328cc242a6698f8779e195b7f554a867f4604ecdfe1dac`](https://mainnet.qie.digital/tx/0xe377f39423896e32ff328cc242a6698f8779e195b7f554a867f4604ecdfe1dac) | 12248416 | 0x1 | 51,196 |
| grant ATTESTOR_ROLE → owner | [`0xf7457588ce3572acfd2a0296896680bef0516b9d3191a880dd73605bdb747410`](https://mainnet.qie.digital/tx/0xf7457588ce3572acfd2a0296896680bef0516b9d3191a880dd73605bdb747410) | 12248418 | 0x1 | 51,568 |
| grant PAUSER_ROLE → owner | [`0x0ed832e54f6106367409b00bbdcb04f671d6cb1e37fdd2c7e9781140f8603a5d`](https://mainnet.qie.digital/tx/0x0ed832e54f6106367409b00bbdcb04f671d6cb1e37fdd2c7e9781140f8603a5d) | 12248419 | 0x1 | 51,580 |
| deployer renounces PAUSER_ROLE | [`0x99d037ab6fcc7e4ada2739f6a81c75e8ed41b241cba830ef0642619b678b4f0a`](https://mainnet.qie.digital/tx/0x99d037ab6fcc7e4ada2739f6a81c75e8ed41b241cba830ef0642619b678b4f0a) | 12248425 | 0x1 | 25,014 |
| deployer renounces ATTESTOR_ROLE | [`0x776152fb825aa5f48626d96ff513b8c6981be8b1daaf14199251ff18de87bb49`](https://mainnet.qie.digital/tx/0x776152fb825aa5f48626d96ff513b8c6981be8b1daaf14199251ff18de87bb49) | 12248427 | 0x1 | 25,002 |
| deployer renounces DEFAULT_ADMIN_ROLE | [`0xde068a045d4aab6cfabb9500667b28124dc57ce33812620434c760d51c804b61`](https://mainnet.qie.digital/tx/0xde068a045d4aab6cfabb9500667b28124dc57ce33812620434c760d51c804b61) | 12248429 | 0x1 | 24,630 |

Read-back (`hasRole`, rpc1mainnet): DEFAULT_ADMIN / ATTESTOR / PAUSER — owner **true/true/true**, deployer
**false/false/false**; every role's admin is `DEFAULT_ADMIN_ROLE`. The throwaway deployer now holds no authority over
any Roski contract. It keeps 0.2953 QIE for the first claims (P4).

### Owner claims of Roski's own contracts — 2026-11-29 (through the live `/claim` UI, owner wallet)

Claimed by the owner wallet `0x0FdEe24dbc6EDCa4316312C7461658F4A26e6007` in MetaMask on https://roski.vercel.app/claim/…
— the first real end-to-end claims through the hosted site. **Self-declared** by design: none of the three contracts has
an `owner()` to match.

| Contract | Name | Claim tx | Block | Status | gasUsed |
|---|---|---|---:|---|---:|
| BuildPassport `0x3C70…b8c7` | `buildpassport` | [`0x393aff1702f3d5df0619caec8a6412cb3690d072d9dcfa578c97500856511eba`](https://mainnet.qie.digital/tx/0x393aff1702f3d5df0619caec8a6412cb3690d072d9dcfa578c97500856511eba) | 12250015 | 0x1 | 249,156 |
| ValidatorNames `0x2035…1CA6` | `validatornames` | [`0x98002c98c518887bb3cfc4a307dc41beb57df13e1a7f57ccd4cc1125f67146ef`](https://mainnet.qie.digital/tx/0x98002c98c518887bb3cfc4a307dc41beb57df13e1a7f57ccd4cc1125f67146ef) | 12250118 | 0x1 | 217,669 |
| RoskiGate `0xb302…F650` | `roskigate` | [`0x29b7c60d848b49e360abbd530c332c7860c6e01b6d8fe4071f3ba4f25fda8e71`](https://mainnet.qie.digital/tx/0x29b7c60d848b49e360abbd530c332c7860c6e01b6d8fe4071f3ba4f25fda8e71) | 12250144 | 0x1 | 216,391 |

On chain: `nameOf` = buildpassport / validatornames / roskigate · holder (resolve) = owner wallet · `locked` = true for
all three · `totalClaims` = 4 (with `roski-demo`). Live: `/check/<each>` → "Passport found", self-declared, "source
published", no look-alike warnings; `/explore?identity=claimed` lists all four.

### Hosting — 2026-11-29

| Piece | Host | URL |
|---|---|---|
| Web (`apps/web`) | Vercel project `roski` (Node 22, install `cd ../.. && npm ci`) | https://roski.vercel.app |
| API + indexer (`services/core`) | Railway project `roski`, service `roski-core`, volume `/data`, 1 replica, restart on failure | https://roski-core-production.up.railway.app/api/v1 |

Both deploy from `github.com/Aceop-001/roski` `main`. Railway redeploys only on `services/core/**`, `packages/shared/**`,
`package.json`, `package-lock.json`. Evidence: `docs/AUDIT.md` "Hosting + site fix pass".

### First mainnet claim — Roski **demo** contract (owner-verified) — 2026-11-29

A one-line `DemoTarget` contract (`owner()` returns the claimant) deployed and claimed by the Roski deployer with
`script/ClaimOwnedDemo.s.sol`. It is a **Roski demo contract**, not a third-party project. Third-party names come only
from their own owners (R6).

| Step | Address | Tx | Block | Status | gasUsed |
|---|---|---|---:|---|---:|
| Deploy `DemoTarget` | [`0x96466aFf3fd5602cEA0563BeC105E049A56FEAE0`](https://mainnet.qie.digital/address/0x96466aFf3fd5602cEA0563BeC105E049A56FEAE0) | [`0x24d97034a686469f29f93fced3219c257fb0bc191bce128d89be39144bff912e`](https://mainnet.qie.digital/tx/0x24d97034a686469f29f93fced3219c257fb0bc191bce128d89be39144bff912e) | 12248953 | 0x1 | 108,366 |
| `claim` → **`roski-demo`** | — | [`0x9a99a3f807b4ca5b9508b9754c7dac6a8fe3ba51a51dd17e8a6a86a6d4f83d9c`](https://mainnet.qie.digital/tx/0x9a99a3f807b4ca5b9508b9754c7dac6a8fe3ba51a51dd17e8a6a86a6d4f83d9c) | 12248954 | 0x1 | 270,263 |

On chain (`cast call`): `DemoTarget.owner()` = deployer · `resolve` → claimed **true**, ownerVerified **true**, attested
false, revoked false · `nameOf` = `"roski-demo"` · `ownerOf(id)` = deployer · `locked(id)` = **true** · `totalClaims` = 1 ·
`transferFrom` (eth_call) reverts `0xa4420a95` = `Soulbound()`. The passport is held by the throwaway deployer
(soulbound, so it cannot move); the owner wallet holds the admin role and can revoke it.

## RoskiEndorse — QIE MAINNET (chain 1990) — 2026-11-29 — owner-approved ("go")

| Contract | Address | Deploy tx | Block | Status | gasUsed | Source |
|---|---|---|---:|---|---:|---|
| `RoskiEndorse` | [`0x2f5E5199F874356AD196226C4B96f1FFbd52A38b`](https://mainnet.qie.digital/address/0x2f5E5199F874356AD196226C4B96f1FFbd52A38b) | [`0xc832bf7e84abb74852d41694740917e27c958a152661dad308f146daa5e3ca69`](https://mainnet.qie.digital/tx/0xc832bf7e84abb74852d41694740917e27c958a152661dad308f146daa5e3ca69) | 12256147 | 0x1 | 259,674 | **Pass - Verified** |

No constructor arguments, no roles, no admin. Deployed by `0x656d…9178` with `script/DeployRoskiEndorse.s.sol`
(dry run first; balance before 0.2936 QIE). Runtime bytecode identical to a local solc 0.8.24 build of the submitted
standard-JSON input (955 B). `endorsementCount(BuildPassport)` = 0. Verification GUID `…6b0c03f8`, first attempt.
Not yet indexed or shown on the site (Phase 2 of the endorse brief).

## RoskiDirectory — QIE MAINNET (chain 1990) — 2026-11-29 — owner-approved (Nominate Tier)

| Contract | Address | Deploy tx | Block | Status | gasUsed | Source |
|---|---|---|---:|---|---:|---|
| `RoskiDirectory` | [`0x7830Eb514aB4154C77dC4d346376dB9B87CB0294`](https://mainnet.qie.digital/address/0x7830Eb514aB4154C77dC4d346376dB9B87CB0294) | [`0xf8aaae9ea224b1a62cd4e759c805ad2286a2dac92ac38b3b6cab2658babeb4aa`](https://mainnet.qie.digital/tx/0xf8aaae9ea224b1a62cd4e759c805ad2286a2dac92ac38b3b6cab2658babeb4aa) | 12254818 | 0x1 | 1,167,360 | **Pass - Verified** |

Deployed by the throwaway deployer `0x656d…9178` with `script/DeployRoskiDirectory.s.sol` (dry run first, then
broadcast via `rpc1mainnet`). Constructor: `passport` = BuildPassport `0x3C70…b8c7`, `admin` = owner wallet
`0x0FdE…6007` — the deployer never held the admin role. The constructor proposes `roski-directory` for the directory
itself (proposer = the directory → tier SELF).

Read back from chain (viem, rpc1mainnet): `admin()` = owner wallet · `passport()` = BuildPassport ·
`nameOf(BuildPassport)` = ("buildpassport", 1) · `nameOf(roski-demo)` = ("roski-demo", 2) ·
`nameOf(directory)` = ("roski-directory", 1) · `nameOf(0x1912…e0ae)` = ("", 255).

Verification: runtime bytecode reproduced locally with solc 0.8.24 from the submitted standard-JSON input — 4,752 B,
identical after masking the immutable. First `verifysourcecode` attempt **failed** (GUID `…6b0bf12e`, "Unable to
verify"): the submitted input was empty because `forge verify-contract --show-standard-json-input` could not reach
binaries.soliditylang.org from this sandbox. Second attempt with the input built from the proven `std.json` settings:
GUID `…6b0bf163` → **Pass - Verified**; `getsourcecode` returns 7,069 chars.

Railway: `DIRECTORY_ADDRESS` and `DIRECTORY_DEPLOY_BLOCK=12254818` set on `roski-core`.

## RoskiGate (v3 P6) — QIE TESTNET — 2026-11-28

Same burner deployer; no roles, so it keeps no authority. Constructor: `passport` = testnet BuildPassport
`0xdF5C…b598`, `validators` = testnet ValidatorNames `0x520d…9C91`, `qieIdResolver` = **`address(0)`**, `qusdc` =
**`address(0)`** (no testnet QUSDC or QIE ID resolver is known — both criteria are *skipped* on testnet),
`proThreshold` = 25,000,000 (25 QUSDC, 6 decimals). Rehearsed first on local anvil.

| Step | Address | Tx hash | Block | Status | gasUsed |
|---|---|---|---:|---|---:|
| Deploy `RoskiGate` | [`0x8414CB8445BBc122Becaff78a1DbF1314a21F416`](https://testnet.qie.digital/address/0x8414CB8445BBc122Becaff78a1DbF1314a21F416) | [`0x654a9c30b76aa801eb0524a5e9abd9202554a93989ca8ebfeae9f07933628cc5`](https://testnet.qie.digital/tx/0x654a9c30b76aa801eb0524a5e9abd9202554a93989ca8ebfeae9f07933628cc5) | 10025535 | 0x1 | 435,164 |

`describe()` / `isEligible()` on chain (`cast call`, rpc4testnet) — balance reads `type(uint256).max` because `qusdc` is skipped:

| Address | Kind | hasName | hasValidatorName | hasQieId | tiers 1/2/3 | tier 9 |
|---|---|---|---|---|---|---|
| `0x682dD8818Cd86784c0B95C23968A2d4EB9154e1c` | named contract (`nameOf` = "roski-demo-1b") | true | false | true (skipped) | true/true/true | false |
| `0x07DD5e0D308155D1D3c67e206113598D2f02171D` | named key (`nameOfValidator` = "roski-test-node"; not a real validator) | false | true | true (skipped) | true/true/true | false |
| `0x000000000000000000000000000000000000dEaD` | stranger | false | false | true (skipped) | false/false/false | false |

Runtime 1,756 B, identical to the artifact after masking 14 immutable references. Explorer source verification: not
attempted on testnet for the D-007 reason; part of the mainnet step.

## ValidatorNames (v3 P4) — QIE TESTNET — 2026-11-28

Deployer: the same testnet burner `0x07DD5e0D308155D1D3c67e206113598D2f02171D` (`.env.testnet`, git-ignored). The
contract has no roles, so the deployer keeps no authority over it. Rehearsed first on local anvil (deploy, attest,
read back, release, mainnet guard refusing chain 1990).

| Step | Address | Tx hash | Block | Status | gasUsed |
|---|---|---|---:|---|---:|
| Deploy `ValidatorNames` | [`0x520d57519B8743B6741e9781a25d6ec2cf889C91`](https://testnet.qie.digital/address/0x520d57519B8743B6741e9781a25d6ec2cf889C91) | [`0x8a4679d732233959fa1754a36f73371698b02768dcd18f0ed6bbba166f216937`](https://testnet.qie.digital/tx/0x8a4679d732233959fa1754a36f73371698b02768dcd18f0ed6bbba166f216937) | 10025429 | 0x1 | 1,087,561 |
| `attest("roski-test-node")` by the burner — **not a QIE validator**; exercises the mechanics only | — | [`0xd38bd84816e109636d49ed9ee5ab0470721d743ba324ae0dbb89d826a9981dad`](https://testnet.qie.digital/tx/0xd38bd84816e109636d49ed9ee5ab0470721d743ba324ae0dbb89d826a9981dad) | 10025440 | 0x1 | 147,157 |

On-chain checks (`cast call`, rpc4testnet): runtime code 4,725 B, identical to the local artifact after masking its
7 immutable slots · `nameOfValidator(burner)` = `"roski-test-node"` · `count` 1 · `nameOwner(keccak("roski-test-node"))`
= burner · `release()` from an unnamed address reverts `0xb424712f` = `NotNamed()`.

Source verification: **not possible on testnet**, same cause as D-007 — 30 min after the deploy the explorer reports
the address `is_contract: false` and the creation tx "Not found". Verification is part of the mainnet step.
`VALIDATORS_ADDRESS` / `VALIDATORS_DEPLOY_BLOCK` are in `.env.testnet`; mainnet values stay blank in `.env.example`.

## Stage 2b — QIE TESTNET redeploy (current primary) — 2026-11-28

Redeployed because the explorer never indexed the first deploy's creation tx (D-007). Same bytecode, same deployer.

| Step | Address | Tx hash | Block | Status | gasUsed |
|---|---|---|---:|---|---:|
| Deploy `BuildPassport` | [`0xdF5C43c7667a76EbEDAE202d2cA7C494f385b598`](https://testnet.qie.digital/address/0xdF5C43c7667a76EbEDAE202d2cA7C494f385b598) | [`0xd4ed4298cd7d947d44291dddb2c60b052838bffb6c77c253b180f3782d199736`](https://testnet.qie.digital/tx/0xd4ed4298cd7d947d44291dddb2c60b052838bffb6c77c253b180f3782d199736) | 10019292 | 0x1 | 2,930,581 |
| DemoTarget 1 | `0x682dD8818Cd86784c0B95C23968A2d4EB9154e1c` | [`0xae59108676c4189f3acf99a8936418b489f4f8eef506eebf9e98bca3894eff4b`](https://testnet.qie.digital/tx/0xae59108676c4189f3acf99a8936418b489f4f8eef506eebf9e98bca3894eff4b) | 10019303 | 0x1 | 108,366 |
| claim `roski-demo-1` | — | [`0x66a232bcf223c64d5af927c7144e2a5e7ca32af9d514d9c64ea7356737bd9d73`](https://testnet.qie.digital/tx/0x66a232bcf223c64d5af927c7144e2a5e7ca32af9d514d9c64ea7356737bd9d73) | 10019304 | 0x1 | 270,896 |
| DemoTarget 2 | `0xC6FD7e6823A47a420e25F4352F7377B71FcC8A0e` | [`0xae352886739216856b97eccae2dccb22641104ca3442918902d3fcaf41972a66`](https://testnet.qie.digital/tx/0xae352886739216856b97eccae2dccb22641104ca3442918902d3fcaf41972a66) | 10019305 | 0x1 | 108,366 |
| claim `roski-demo-2` | — | [`0x98396acd05443a5c5eb7b82f63ae4727d4c78b3de807cd225ab16b76ef6c03c1`](https://testnet.qie.digital/tx/0x98396acd05443a5c5eb7b82f63ae4727d4c78b3de807cd225ab16b76ef6c03c1) | 10019306 | 0x1 | 219,584 |
| DemoTarget 3 | `0x249cE9cF85176E649e8812C9da77F8d5F4A324e1` | [`0x9b2e3f60846b4056a516f7ee276c0a9b9766b05ca2190711cfdcecf141acd9cc`](https://testnet.qie.digital/tx/0x9b2e3f60846b4056a516f7ee276c0a9b9766b05ca2190711cfdcecf141acd9cc) | 10019307 | 0x1 | 108,366 |
| claim `roski-demo-3` | — | [`0x54ddda70f6b523418ff5bce99746e3d3d499c5e8aa65d89650ad3f2878840ee8`](https://testnet.qie.digital/tx/0x54ddda70f6b523418ff5bce99746e3d3d499c5e8aa65d89650ad3f2878840ee8) | 10019308 | 0x1 | 219,596 |
| DemoTarget 4 | `0xf2A4728C2A3A17aE3540229A216Ff99e55C88299` | [`0x69eedcf6c5e0e951ac07d91b02223daf3ae40dfb3ccae66d0ebfc1596b15a435`](https://testnet.qie.digital/tx/0x69eedcf6c5e0e951ac07d91b02223daf3ae40dfb3ccae66d0ebfc1596b15a435) | 10019309 | 0x1 | 108,366 |
| claim `roski-demo-4` | — | [`0x8cc16ace0ac994cc8684424b042583aa9bffeea1a2e9b02167ef1c051dc57dbe`](https://testnet.qie.digital/tx/0x8cc16ace0ac994cc8684424b042583aa9bffeea1a2e9b02167ef1c051dc57dbe) | 10019310 | 0x1 | 219,596 |
| DemoTarget 5 | `0x2847EE02b95067e7c07B43DF2444e267Be776381` | [`0x321e6417b2b4e90febfdb389270bd1e1c3ca2c3a7177168f7f026dc10460b392`](https://testnet.qie.digital/tx/0x321e6417b2b4e90febfdb389270bd1e1c3ca2c3a7177168f7f026dc10460b392) | 10019311 | 0x1 | 108,366 |
| claim `roski-demo-5` | — | [`0x355e3035c32003acc733adae5f8a7c3e3b899516bb07d7a19e40bc6700770795`](https://testnet.qie.digital/tx/0x355e3035c32003acc733adae5f8a7c3e3b899516bb07d7a19e40bc6700770795) | 10019312 | 0x1 | 219,584 |
| revoke target 1 | — | [`0xadc3c54651be0b4d3f5213844bbc09e659fd0ca2ce70103e59b04e4019beafef`](https://testnet.qie.digital/tx/0xadc3c54651be0b4d3f5213844bbc09e659fd0ca2ce70103e59b04e4019beafef) | 10019313 | 0x1 | 49,292 |
| re-claim target 1 as `roski-demo-1b` | — | [`0x3e4c4fdcb23bd955695e9518c19c541ae790666ca0ba06c93ab08ac0214a3d90`](https://testnet.qie.digital/tx/0x3e4c4fdcb23bd955695e9518c19c541ae790666ca0ba06c93ab08ac0214a3d90) | 10019314 | 0x1 | 161,703 |

On-chain checks on this contract (`cast call`, rpc4testnet): `locked(id1)` true · `ownerOf(id1)` = deployer after
revoke → re-claim · `supportsInterface(0xb45a3c0e)` true · `resolve` claimed/ownerVerified true, revoked false ·
`nameOf` `"roski-demo-1b"` · `revocations` 1 · `totalClaims` 5 · `balanceOf` 5 · `transferFrom` (eth_call) reverts
`0xa4420a95` Soulbound · `tokenURI` valid JSON.

Explorer indexing observed 2026-11-28: of 26 testnet txs sent from the deployer, the explorer lists 3 (blocks 10019068,
10019305, 10019313); neither deploy tx is indexed, so source verification cannot complete yet (D-007).

### Later testnet transactions (integration testing, M10/M10b)

| Purpose | Tx hash | Block | Status | gasUsed |
|---|---|---:|---|---:|
| `revoke(roski-demo-5)` — real "revoked" verdict for M10 | [`0x32dcaf10217cf6a6f1da1fea09cb7ffca1d25a2c0ceb18e59020680b49c90ce2`](https://testnet.qie.digital/tx/0x32dcaf10217cf6a6f1da1fea09cb7ffca1d25a2c0ceb18e59020680b49c90ce2) | 10020743 | 0x1 | 49,292 |
| `/claim` UI E2E, attempt 1 — **failed**, under-gassed by viem's `eth_fillTransaction` on QIE (D-017) | [`0xd17cd071fdc44b4ec4999ef2d3cf789a022818173fed3a29e2fdadcc7c716267`](https://testnet.qie.digital/tx/0xd17cd071fdc44b4ec4999ef2d3cf789a022818173fed3a29e2fdadcc7c716267) | 10020903 | **0x0** | 23,744 |
| `/claim` UI E2E — re-claim `roski-demo-5` as `roski-demo-5b` through the browser (owner-verified, revocations 1) | [`0x0aa1604694d9e8d6ecded85d99b3660419e3f18fd4e99b06ada60d3777a31382`](https://testnet.qie.digital/tx/0x0aa1604694d9e8d6ecded85d99b3660419e3f18fd4e99b06ada60d3777a31382) | 10020985 | 0x1 | 156,531 |

## Stage 2 — QIE TESTNET first deploy (superseded, unverified) — 2026-11-28

Network facts from QIE's official docs (fetched 2026-11-28):
<https://docs.qie.digital/getting-started-with-qie-blockchain/4.-access-mainnet-or-testnet.md> and
<https://docs.qie.digital/qie-wallet-integration-guide-for-websites.md> — testnet chain id **1983** (`0x7BF`), explorer
<https://testnet.qie.digital>, RPCs `rpc1`–`rpc6testnet.qie.digital`, faucet <https://www.qie.digital/faucet>.
Probed from this sandbox: `rpc4` and `rpc5` answered `eth_chainId = 0x7bf`; `rpc1`, `rpc2`, `rpc6` reset the TLS
handshake and `rpc3` returned 502 (upstream, not the proxy). RPC used: `https://rpc4testnet.qie.digital`.

Deployer: throwaway **testnet-only** burner `0x07DD5e0D308155D1D3c67e206113598D2f02171D` (generated in-session, key never
printed or committed; funded by the owner with 2.0 test QIE). Gas price at deploy: 7–8 wei. Total spent ≈ 0.0000000387 QIE.
`eth_estimateGas` for the create returned 2,930,581 before broadcasting, confirming the chain accepts shanghai (PUSH0) bytecode.

| Step | Address | Tx hash | Block | Status | gasUsed |
|---|---|---|---:|---|---:|
| Deploy `BuildPassport` | [`0x31B71Ebf5dfA57df2bdb279Bfde78C09145a3334`](https://testnet.qie.digital/address/0x31B71Ebf5dfA57df2bdb279Bfde78C09145a3334) | [`0x4d4f48c19bf7d547548cbbc4a5dd7edaf95187b0e6efe37544f50408fece9a92`](https://testnet.qie.digital/tx/0x4d4f48c19bf7d547548cbbc4a5dd7edaf95187b0e6efe37544f50408fece9a92) | 10019043 | 0x1 | 2,930,581 |
| DemoTarget 1 | `0xC1e84f5a46fEa3C2c16F870D95A1b1F20D2CBc0A` | [`0x03d46048100cee740505f61216c0ebe18e937d57593e38037b0f46256ee9a188`](https://testnet.qie.digital/tx/0x03d46048100cee740505f61216c0ebe18e937d57593e38037b0f46256ee9a188) | 10019059 | 0x1 | 108,366 |
| claim `roski-demo-1` | — | [`0xa21a0d177803a749153cc0de57c80789636a43c26ebbca1da473994e1f2b88a1`](https://testnet.qie.digital/tx/0xa21a0d177803a749153cc0de57c80789636a43c26ebbca1da473994e1f2b88a1) | 10019060 | 0x1 | 270,896 |
| DemoTarget 2 | `0x86705ead98d3FAF08F997c3FAE2cD71aa6e1D9Bc` | [`0xa4ee578159f5d14ceacf075c7b4d000fa511a5b69ba4499c50e12e9849e28e50`](https://testnet.qie.digital/tx/0xa4ee578159f5d14ceacf075c7b4d000fa511a5b69ba4499c50e12e9849e28e50) | 10019061 | 0x1 | 108,366 |
| claim `roski-demo-2` | — | [`0x2fb10f0f06fbc1605afbab3fa1205f15905fba54781390cf2050634b5860fd57`](https://testnet.qie.digital/tx/0x2fb10f0f06fbc1605afbab3fa1205f15905fba54781390cf2050634b5860fd57) | 10019062 | 0x1 | 219,596 |
| DemoTarget 3 | `0xA12885B053D100199503b9D1f8F82d6356728076` | [`0xdb261e84a04b5a7313b22c14d77530ae6acf3a837cafbad39bdf624e56f269c4`](https://testnet.qie.digital/tx/0xdb261e84a04b5a7313b22c14d77530ae6acf3a837cafbad39bdf624e56f269c4) | 10019063 | 0x1 | 108,366 |
| claim `roski-demo-3` | — | [`0x7de9744cd70baa35b2a47d6ab5998528d0fff374a22d040f5638f24eff499caa`](https://testnet.qie.digital/tx/0x7de9744cd70baa35b2a47d6ab5998528d0fff374a22d040f5638f24eff499caa) | 10019064 | 0x1 | 219,584 |
| DemoTarget 4 | `0x68DBd4d3eFE8FeA409BDA3AC8C33DcB9fbEfB352` | [`0xdec1f02698ef4ed447e20be39a043823055d4b61876b62a10574ad192045095a`](https://testnet.qie.digital/tx/0xdec1f02698ef4ed447e20be39a043823055d4b61876b62a10574ad192045095a) | 10019065 | 0x1 | 108,366 |
| claim `roski-demo-4` | — | [`0xc64a1b92b7f26ce10fa90d5ee4a1f25a10690c35d86abe6007da0685e7da0622`](https://testnet.qie.digital/tx/0xc64a1b92b7f26ce10fa90d5ee4a1f25a10690c35d86abe6007da0685e7da0622) | 10019066 | 0x1 | 219,596 |
| DemoTarget 5 | `0xf8826271b0279d55abB6c901Bfb8A8ea0E7Ed44F` | [`0xe2a3d2186c9f2fa963309f70a235ef673b0110c0f90a0fcd438e0f8e6a347f7a`](https://testnet.qie.digital/tx/0xe2a3d2186c9f2fa963309f70a235ef673b0110c0f90a0fcd438e0f8e6a347f7a) | 10019067 | 0x1 | 108,366 |
| claim `roski-demo-5` | — | [`0xda947a1e28ab43e32d9573b1ef7cadd04ac55f3839d0713b73ee1999987c448a`](https://testnet.qie.digital/tx/0xda947a1e28ab43e32d9573b1ef7cadd04ac55f3839d0713b73ee1999987c448a) | 10019068 | 0x1 | 219,584 |
| revoke target 1 | — | [`0xada9111bfecd69c515d08075f37d1cc2b6938a017ae9100447abe4079722511c`](https://testnet.qie.digital/tx/0xada9111bfecd69c515d08075f37d1cc2b6938a017ae9100447abe4079722511c) | 10019069 | 0x1 | 49,292 |
| re-claim target 1 as `roski-demo-1b` | — | [`0x155689a115de1570398273d5fff0ce585d357b9c148dac37523df0e57169ee26`](https://testnet.qie.digital/tx/0x155689a115de1570398273d5fff0ce585d357b9c148dac37523df0e57169ee26) | 10019070 | 0x1 | 161,715 |

Deployed runtime (12,662 B) equals the local build except 126 bytes, all inside the compiler's immutable references
(EIP-712 cached chain id / address) — checked byte-by-byte against `immutableReferences`.

On-chain checks (`cast call` against rpc4testnet, after the run):

| §15 DoD item | Result |
|---|---|
| `locked(id)` | `true` |
| `supportsInterface(0xb45a3c0e)` | `true` |
| transfer reverts | `eth_call` of `transferFrom` reverted `0xa4420a95` = `Soulbound()` (simulated, not broadcast) |
| revoke → re-claim: `ownerOf(id)`, `locked(id)` live again, same id | `ownerOf` = deployer, `locked` = `true`; `revocations` = `1`; `nameOf` = `"roski-demo-1b"` |
| `resolve(target1)` | claimed `true`, owner deployer, attested `false`, ownerVerified `true`, revoked `false` |
| `totalClaims` / `balanceOf(deployer)` | `5` / `5` |
| `locked(12345)` (nonexistent) | reverts |
| `tokenURI(id)` | decodes to valid JSON |

## Stage 1 — LOCAL anvil rehearsal (not a public network; these hashes exist nowhere else)

anvil (Foundry 1.5.1), `--hardfork shanghai`, chain id 31337, deployer = anvil dev account #0
`0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` (public well-known test key, local only). 2026-11-28.

| Step | Address | Tx hash | Receipt gasUsed |
|---|---|---|---:|
| Deploy `BuildPassport` (block 1) | `0x5FbDB2315678afecb367f032d93F642f64180aa3` | `0xa3189228a3808b13d471c68d0d2916e7f60b84f7aab622600a96524f04e87af3` | 2,931,459 |

`script/ClaimDemo.s.sol` then deployed five `DemoTarget`s (owner() = claimant) and broadcast 12 txs, all `status 0x1`:

| Name | Target | claim gasUsed |
|---|---|---:|
| roski-demo-1 → revoked → re-claimed as `roski-demo-1b` | `0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512` | 270,896 / revoke 49,292 / re-claim 161,703 |
| roski-demo-2 | `0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9` | 219,584 |
| roski-demo-3 | `0x5FC8d32690cc91D4c39d9d3abcBD16989F875707` | 219,596 |
| roski-demo-4 | `0xa513E6E4b8f2a923D98304ec87F64353C4D5C853` | 219,596 |
| roski-demo-5 | `0x8A791620dd6260079BF849Dc5567aDC3F2FdC318` | 219,584 |

Receipt gasUsed is the full transaction cost (21k intrinsic + calldata + execution − refunds), so it is not comparable
to `docs/GAS.md`, which reports execution gas only.

On-chain checks with `cast` against that node (§15 DoD contract items):

| Check | Result |
|---|---|
| `locked(id)` for the re-claimed id | `true` |
| `ownerOf(id)` after revoke → re-claim | `0xf39F…2266` (same id, live again) |
| `supportsInterface(0xb45a3c0e)` | `true` |
| `transferFrom` of a passport | reverted `0xa4420a95` = `Soulbound()` |
| `resolve(T1)` | claimed `true`, owner `0xf39F…2266`, attested `false`, ownerVerified `true`, revoked `false` |
| `nameOf(T1)` / `revocations(T1)` | `"roski-demo-1b"` / `1` |
| `totalClaims` / `balanceOf(deployer)` | `5` / `5` |
| `tokenURI(id)` | decodes to valid JSON with name, contract, owner, attested, claimedAt, revocations |
| Mainnet guard on a local anvil with `--chain-id 1990` | `Deploy.s.sol` reverted "mainnet deploy needs explicit owner approval"; deployer nonce stayed `0` (nothing sent) |

Source verification (§5 M3) cannot be rehearsed locally — it needs the explorer's API.

## Algorithm demo contracts — QIE MAINNET (chain 1990) — 2026-11-30 — owner-approved ("go")

Ten small contracts, each implementing one classic algorithm (`packages/contracts/src/algorithms/`, 26 tests incl. fuzz
against independent references). **These are Roski team demo contracts**, not third-party projects: each was deployed
from one of ten fresh team-controlled wallets (funded by the owner, 0.005 QIE each) so each wallet is its `owner()`, and
each wallet then claimed an **owner-verified** passport for its contract with `script/DeployAlgorithm.s.sol`. The ten
wallets look like ten builders on the Atlas and builder pages; they are one team. None of them endorses anything.

| # | Passport name | Contract | Algorithm | Deploy tx | Claim tx | Deployer (team wallet) | Source |
|---|---|---|---|---|---|---|---|
| 0 | `euclid-gcd` | [`EuclidGCD`](https://mainnet.qie.digital/address/0x51b980348bf48e80454686145fab576dfb14a5fd) | Euclid's GCD / LCM | [`0xddad7568…`](https://mainnet.qie.digital/tx/0xddad7568f60317152736e62ff6c860c45fdc4f2fae52fa4e892c10a67b2ef05e) #12275013 | [`0xf2909305…`](https://mainnet.qie.digital/tx/0xf29093059fbeca16c7d1fe52d9757f05434ddb0130138b042703e19f50a91f32) #12275014 | `0x67e2…9cd9` | Pass - Verified |
| 1 | `newton-sqrt` | [`NewtonSqrt`](https://mainnet.qie.digital/address/0xa15de304c7af55e3f8768fa0fa4b98bfe11d08fe) | Newton's integer square root | [`0x46eef37a…`](https://mainnet.qie.digital/tx/0x46eef37af5b3904fd0425a4a7437505c4c0316fd55f11ba7ea710d6409db3886) #12275020 | [`0x70e74462…`](https://mainnet.qie.digital/tx/0x70e744623ee644b850222bf08a6dbcaf5123f0432df571ee3998ca07f81618b4) #12275021 | `0x78c2…2639` | Pass - Verified |
| 2 | `modexp-square-multiply` | [`ModExp`](https://mainnet.qie.digital/address/0x55a3d7eba44c24a26990bb5b6451bcff7b1251f4) | square-and-multiply modular power | [`0x72d0bfd0…`](https://mainnet.qie.digital/tx/0x72d0bfd0172314394c5b4df427445b33535b6a9a17a8fba4d404308859c90960) #12275027 | [`0xe2791a1d…`](https://mainnet.qie.digital/tx/0xe2791a1df6054ec6cf9cdc71b05f8fbf17ecae84d13b9d4ddaedd6d0c67264e5) #12275028 | `0xbe9b…a6e3` | Pass - Verified |
| 3 | `miller-rabin-u64` | [`MillerRabin`](https://mainnet.qie.digital/address/0xe79fd4dab4982d2b92be3a31d254087c04d2beeb) | deterministic Miller–Rabin (64-bit) | [`0xdde42d6e…`](https://mainnet.qie.digital/tx/0xdde42d6e706dd80cf342589c9ab399a2c44b6a965a191c894dbbc70c87f1266e) #12275034 | [`0x975affb0…`](https://mainnet.qie.digital/tx/0x975affb0f1ef7d70af0f00b086a3ddb1112cf26cf7a71226baece5f4a28a9599) #12275035 | `0xba24…7b0e` | Pass - Verified |
| 4 | `fibonacci-doubling` | [`FibonacciDoubling`](https://mainnet.qie.digital/address/0xe3dab31ef285bfa02efcc067de91529022bd5142) | Fibonacci by fast doubling | [`0x3ac71fe0…`](https://mainnet.qie.digital/tx/0x3ac71fe092757752e4b5970948e3b1c542163d1f1e91d19292f919af3b1c03bb) #12275040 | [`0x3015d430…`](https://mainnet.qie.digital/tx/0x3015d4305e1122039516b79d004b0e52918b26da757d2b97512411375ae8c86a) #12275041 | `0x313e…c0e5` | Pass - Verified |
| 5 | `binomial-coefficient` | [`BinomialCoefficient`](https://mainnet.qie.digital/address/0xec56afbab807e80fbdf93eccda6da0884b208119) | binomial coefficient C(n, k) | [`0x922189a8…`](https://mainnet.qie.digital/tx/0x922189a8b6f0fdbeb4f78a9ca767a6eba7d567186f3617a7e5142b3a44014fe9) #12275047 | [`0x25067a10…`](https://mainnet.qie.digital/tx/0x25067a105fb51ad2540e66a06b830e2e47708f53c32857f3b145c5b0b2e77d4f) #12275048 | `0xa01d…ec9e` | Pass - Verified |
| 6 | `modular-inverse` | [`ModularInverse`](https://mainnet.qie.digital/address/0x7aaf76bf34213247c549b67166a6578d48682953) | extended-Euclid modular inverse | [`0x293e6055…`](https://mainnet.qie.digital/tx/0x293e6055f0dc30956830adcc2f74713f80843f71fd2d77309b433b48ebdfac14) #12275054 | [`0x310fc576…`](https://mainnet.qie.digital/tx/0x310fc57606464a9dd37be7d503485e73be61b131c39fd572a76e262168678de2) #12275055 | `0x3218…95de` | Pass - Verified |
| 7 | `collatz-steps` | [`CollatzSteps`](https://mainnet.qie.digital/address/0x45eac9b2a15a3f98d9e3af468e7b3686e77dec21) | Collatz stopping time | [`0x9689caa2…`](https://mainnet.qie.digital/tx/0x9689caa279e33d7631c8ac5ac7f133708142e006cdc5dc1bb7b168265200ba1f) #12275061 | [`0xf8f11461…`](https://mainnet.qie.digital/tx/0xf8f114613a48dc59ffc223afb5af58af686658725951a2aee24c02c1b89d416d) #12275062 | `0x2bdf…4165` | Pass - Verified |
| 8 | `catalan-numbers` | [`CatalanNumbers`](https://mainnet.qie.digital/address/0xb770c1351cd355b6ad2d9def58300a3fdd9a7a88) | Catalan numbers | [`0x7294f2d1…`](https://mainnet.qie.digital/tx/0x7294f2d19aae0afcff03ec195eba3b2166d3532f20c24d09b7702d78e1b29bf2) #12275068 | [`0x1f0699d6…`](https://mainnet.qie.digital/tx/0x1f0699d6ad15b0ef77f30238e84ff330ce1d6e378398b9dd35440a65f4611c99) #12275069 | `0x0704…dbeb` | Pass - Verified |
| 9 | `integer-log2` | [`IntegerLog2`](https://mainnet.qie.digital/address/0xc532f8588c08e0664c3df17ae2639d8c1fafb23c) | floor(log2 x) | [`0xdb8ecfea…`](https://mainnet.qie.digital/tx/0xdb8ecfea5bc38318fbf90a272e620d179d6b989e1f4b77f78a26de44281f7281) #12275074 | [`0xd942f987…`](https://mainnet.qie.digital/tx/0xd942f9876674b401ce332ed27f7a192b6897aa838d9258a89e590b64610c4002) #12275075 | `0xc4c6…d00a` | Pass - Verified |

Verified after deploy: every passport reads `claimed = true, ownerVerified = true` from `BuildPassport.resolve`; every
contract's `owner()` equals its deployer; each algorithm returns the expected value on mainnet (e.g. `gcd(48,18) = 6`,
`isPrime(2^61-1) = true`, `fib(93) = 12200160415121876738`). The live API went from 5 named / 1 owner-verified to
15 named / 11 owner-verified. Source verification used standard-JSON input compiled locally with solc 0.8.24; the
runtime bytecode matched the chain except the `owner` immutable slot.

Funding fix: wallet 5 received 0.01 and wallet 8 none, so wallet 5 sent 0.005 to wallet 8
([`0xb7b8160c…`](https://mainnet.qie.digital/tx/0xb7b8160c193882ec7aa4d798508b41f6175cb059d290bcbf5791dd4e6611ea60)). Afterwards every
wallet's remainder was swept back to the owner `0x0FdE…6007` (10 transfers, 0.0501 QIE in total); all ten wallets now
hold 0. Their keys lived only in the build session and are not in the repository.
