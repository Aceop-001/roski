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

## Second pass: hero, glints, counters (branch claude/reference-hero-red-theme)

Rebased onto `origin/main` (c10027d, the atlas cells work). The atlas changes upstream were kept, and the green removal was re-applied on top of them. Commit `8401226` from the brief does not exist in this repository, and no `claude/reference-hero-red-theme` branch existed on the remote, so the branch was created here.

Frame rates were measured in the app's browser pane at 1440×900. That pane composites on the CPU, so these are worst-case numbers.

| # | Issue | Where | Fix |
|---|---|---|---|
| 11 | Animating anything inside the 140vw ribbon SVG (dash-offset glints, bokeh opacity) repainted the whole blurred field every frame: **2.5–5 fps** | `components/fx/ribbons.tsx` | Glints and bokeh moved to `components/fx/glints.tsx` as small offset-path elements on their own layers. The SVG is rasterised once and only drifted |
| 12 | A travelling beam inside the glass panel re-ran its backdrop blur every frame (**−17 fps**) | `components/fx/hero-flow.tsx` | Edges are static and light up on hover |
| 13 | The block grid behind the contract check redrew every frame it was on screen, and its ripple never decayed in time (it rang forever around the last pointer position). This was pre-existing, and it halved the hero's frame rate once the box moved there | `components/fx/block-grid.tsx` | It rests, ripples for 1.2 s after pointer movement, and redraws on theme change |
| 14 | The counter's first frame could read `-0`, because the rAF timestamp can precede the start time | `components/fx/count-up.tsx` | Progress is clamped to ≥ 0 |
| 15 | The hero map was 760 px of absolute layout scaled by script: clipped until hydration (a layout shift), then unreadable at 375 px (23 px nodes) | `components/fx/hero-flow.tsx`, `app/globals.css` | It is laid out in % and container units, so first paint is correct, and a tall plan of the same graph shows under 520 px |
| 16 | The ribbon tail crossed the hero's faint mono caption | `app/page.tsx`, `app/globals.css` | The caption uses `--muted`, and the hero lede and caption carry a tight page-colour halo |
| 17 | The eyebrow's dot was decorative (antislop R-31) | `app/globals.css`, `app/page.tsx` | The dot only shows when the API answered (`data-live`) |

**Result after fixes:**
- Idle hero with every animation running: **60 fps**, the same as with everything paused.
- Scrolling at the reference's 12 px/frame for 5 s: **51 fps**, median frame 16.7 ms, with 37 of 257 frames over 20 ms. Most of that is the requested blur-to-sharp reveals and the atlas canvas entering view.

## Checked, no change needed

- The home page's live figures render static (no count-up), so the first paint is correct and nothing in the markup depends on randomness. The ribbon field is deterministic (a seeded PRNG), so the server and client render identically.
- The e2e test IDs `summary-known`, `summary-named` and `summary-owner-verified` are unchanged.
- No contract addresses, chain IDs, API response shapes or indexer code were touched. There were no backend changes.
