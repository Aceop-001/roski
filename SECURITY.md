# Security policy

## Reporting a vulnerability

Please do not open a public issue for security problems. Report them privately through
[GitHub security advisories](https://github.com/Aceop-001/roski/security/advisories/new) with:

- what you found and where (contract, API route or page),
- steps to reproduce,
- the impact you expect.

Only test against passports, wallets and contracts you control. There is no bug bounty.

## Scope

| In scope | Address / location |
|---|---|
| `BuildPassport` (QIE mainnet) | `0x3C70e3ae2Fc985BD41d47249a4668c8Bc612b8c7` |
| `ValidatorNames` (QIE mainnet) | `0x2035dCe456B5B74C563a86FbDB036541b2bE1CA6` |
| `RoskiGate` (QIE mainnet) | `0xb3022B4736BD2AEC04F4662eB7661886C4B6F650` |
| API | `https://roski-core-production.up.railway.app/api/v1` |
| Website | `https://roski.vercel.app` |

The threat model, the measures at each layer and the known limits are documented at
<https://roski.vercel.app/docs/security>.
