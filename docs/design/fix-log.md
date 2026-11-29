# Fix log: design/red-redesign

## Baseline, before any change (clean `main` at d93308a)

| Check | Result |
|---|---|
| `npm run typecheck` (cli, sdk, shared, core, web) | pass |
| `npm run lint` (web) | pass, no warnings |
| `npm test` | pass: 6 + 7 + 153 + 52 = 218 tests in 4 workspaces |

Nothing was failing before the redesign.

Commit `8401226`, named in the brief as a possible earlier red pass, does not exist in this repository (`git cat-file` reports no such object). The site's accent was already red (`#c8342b` light, `#ff6b5e` dark). What remained green was the `--ok` status token and several hard-coded tier colours.

## Issues found and fixed

| # | Issue | Where | Fix |
|---|---|---|---|
| 1 | Green survived the earlier red accent: `--ok` was `#1f7a4d` / `#3fd99a` and drove the live dot, the tier chips, the security-scan ticks and the atlas rings | `app/globals.css` | `--ok` now points at the accent (verified = the seal). `danger` moves to rose so it never collides with red |
| 2 | Hard-coded green `#1F7A4D` in the lattice tier style and the verified ring | `lib/lattice.ts`, `components/roski-lattice.tsx` | Tier colours read CSS variables, and the SVG fills/strokes move to `style`, because presentation attributes do not resolve `var()` |
| 3 | The builder legend built a background colour as `${hex}33`, which breaks once the colour is a variable | `app/builder/[address]/page.tsx` | `color-mix(in srgb, … 20%, transparent)` |
| 4 | Atlas page copy said "a green or amber ring", and the canvas fallbacks were light-theme greens | `app/atlas/page.tsx`, `components/atlas/atlas-map.tsx` | Copy says red. Fallbacks match the new dark tokens. Cluster hues stay in the blue band, clear of red, rose and amber |
| 5 | After the recolour, the identity badge (`passport`, accent) and the source badge (`source published`, ok) would both be red, which breaks the project's own rule that the two axes look different (§13) | `components/badge.tsx` | The `ok` badge is now neutral (bright text, strong hairline) |
| 6 | The home page fetched 40 transactions on every request only to feed the decorative GlyphRain | `app/page.tsx` | The rain is replaced by the dot grid and the fetch is removed: one fewer API call per home render |
| 7 | Horizontal scroll at 375 px: the closing grid's implicit column grew to its content (389 px wide) | `app/page.tsx` | `grid-cols-1` plus `min-w-0` on the grid items |
| 8 | Contrast risk on mobile: the ribbon knot sits behind the H1 at 375 px | `app/globals.css` | The ribbon field is dimmed to 50 % below 768 px |
| 9 | One-off radii (`14/18/22px`), terminal hex colours and per-component shadows bypassed the theme | about 20 files | Moved onto tokens: `rounded-card`, `rounded-panel`, `--term-*`, `--shadow-cta` |
| 10 | The theme flashed to light for visitors whose OS is set to light, although the design is dark-first | `app/layout.tsx` | The pre-paint script defaults to dark. A stored choice still wins |

## Checked, no change needed

- The home page's live figures render static (no count-up), so the first paint is correct and nothing in the markup depends on randomness. The ribbon field is deterministic (a seeded PRNG), so the server and client render identically.
- The e2e test IDs `summary-known`, `summary-named` and `summary-owner-verified` are unchanged.
- No contract addresses, chain IDs, API response shapes or indexer code were touched. There were no backend changes.
