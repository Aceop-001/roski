# Roski demo — narration script

For ElevenLabs: paste the **Narration** lines in order as one text (scene breaks are just new paragraphs).
Suggested voice settings: a calm, clear narrator; stability ~0.5, similarity ~0.75, style 0, speed 1.0.
Target length about 75 seconds. Figures are live from the Roski API at block 12,280,133 (2026-11-30).

| # | Scene | On screen | Narration |
|---|---|---|---|
| 1 | Hook | a raw contract address types itself out | On QIE, every smart contract is just an address. |
| 2 | Problem | two identical "Wrapped QIE" tokens, then their different addresses | An explorer can show you the source code. It can't tell you who stands behind it, and anyone can copy a familiar name. |
| 3 | Roski | logo, then the live home page | Roski gives every QIE contract a name you can verify. |
| 4 | Claim | the claim sequence; owner() check; verdict chip | A builder signs one message and sends one transaction. Roski asks the contract's own owner function. If it matches, the name is owner-verified. If not, it's honestly marked self-declared. |
| 5 | Check | the live passport check for roski-demo, then API, SDK, CLI and badge | Anyone can check any contract, with no wallet: on the website, through the API, the SDK, the command line, or a badge in a README. |
| 6 | Atlas | the Roski Atlas, zooming into a cluster | The Atlas maps all 380 contracts and every wallet that called or deployed one. |
| 7 | Endorse | the weighted-endorsement walkthrough | Wallets can endorse contracts they trust, and the ranking only counts endorsers with their own history on QIE, so a batch of throwaway wallets doesn't move it. |
| 8 | Learn | a Learn page with its try-it scene | Learn explains the common traps, approvals, proxies, fake tokens, using real QIE contracts. |
| 9 | Close | five verified contracts, live numbers, URL | Five contracts, live on QIE mainnet, all source-verified. Roski. Names you can verify, at roski dot x y z. |

Honesty notes: no endorsements exist yet on mainnet, so the endorsement scene shows the mechanism, not a count.
The ten algorithm contracts are labelled as Roski reference contracts on the site.
