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

## Third pass: canvas fibre field, reference hero card, micro-interactions, custom cursor

Second reference capture: `Relay  GetLayers AI.mp4`, 1920×1366, 30 fps, 313 frames. A 120 fps study wasn't possible, because the source is 30 fps and interpolated frames would be invented motion. What it shows:
- **f001–020:** the logo-tile intro. It was left out: nothing asked for it, and it delays first content.
- **f020–075:** the hero card leans in 3D and its angle follows the pointer. Its source node pokes past the card's left edge, and its feed rows stream in.
- **f040–060:** the ribbon draws in from the top-right corner down to the knot.

| # | Change or issue | Where | Notes |
|---|---|---|---|
| 18 | The SVG ribbon and HTML glints were replaced by a **canvas fibre field** (140 strands, additive blending, 180 sparks, 3 aurora blobs, scroll-linked dimming between 25 % and 70 % of the page) | `components/fx/fiber-field.tsx` | Strands are batched into 4 strokes a frame. The aurora is CSS (composited). Scroll changes CSS opacity, never redraws. The field adapts its resolution, then its strand count, when frames run long. Reduced motion draws one still frame |
| 19 | A backdrop blur behind the hero card would rerun every frame over the animated canvas | `app/globals.css` | The card is now near-opaque obsidian (#111312 at .94, border #232725), with no backdrop filter at all |
| 20 | The hero card was rebuilt to the reference layout: header bar with a live/pause control, dot-grid canvas, vertical toolbar (select, zoom, re-centre + pulse), zoom badge, branch pills, a lag pill, and a real activity feed | `components/fx/hero-flow.tsx` | Roski content only: the docs' system map and live API data. The perpetual pulse has a pause (the header's "live"), as required for motion over 5 s |
| 21 | The knot sat behind the opaque check box | `fiber-field.tsx` | It moved to the gap between the hero columns |
| 22 | The toolbar overlapped the source node, and node labels truncated at a 560 px card | `app/page.tsx`, `app/globals.css` | Node placement and padding adjusted |
| 23 | Faint text inside the card measured 4.32:1 over the brightest strand | `hero-flow.tsx` | It moved to `--text-2` (9.37:1 worst case) |
| 24 | Micro-interactions: IntersectionObserver entrances (16 px, 550 ms, 60 ms stagger), cursor spotlight on cards, magnetic primary buttons, 0.97 press, input focus glow, inline check confirmation, breathing live dots | `components/fx/interactions.tsx`, `scan-box.tsx` | The spec's pricing slider, waterfall/region bars, sine wave and email form have no Roski counterpart, so they were not invented |
| 25 | A custom dual-layer cursor replaced the spring-trail canvas cursor | `components/fx/cursor.tsx` | Dot plus a lerped ring (0.16), with link, surface, I-beam, press and leave states. Fine pointers only; off on touch and under reduced motion |

Measured in the app's CPU-composited browser at 1440×900: **54 fps idle, 50 fps scrolling**. The adaptive canvas settled at 0.6 resolution on this machine.

## Fourth pass: pre-rendered, scroll-scrubbed background; motion system; glass; footer

| # | Change | Where | Notes |
|---|---|---|---|
| 26 | **The background is now a pre-rendered video scrubbed by scroll** (it replaces the canvas field) | `components/fx/scroll-stream.tsx`, `public/bg/stream.mp4`, `public/bg/stream-0.webp` | The renderer is deterministic: Python/OpenCV, three translucent silk sheets with bright edges, 3-sample motion blur per frame, and a dimmer middle of the timeline. Output is 240 frames at 1280×720, 30 fps, H.264 with every frame a keyframe (3.7 MB), plus a 15.5 KB WebP of frame 0. The file is fetched once into memory as a blob, and scroll progress maps to frame centres with one seek in flight at a time. Measured: top = frame 0, 25 % = 2.0 s, bottom = last frame, scrolling up reverses, and the video lags the scroll by 0 frames typically and at most 1. Reduced motion: the still only (the video is never loaded) |
| 27 | Shared motion system (`--ease-smooth`, `--ease-spring`, `--ease-glide`, `--t-fast/med/slide`), and every control eases its colour, border, glow and transform | `app/globals.css` | Named properties only, never `all` |
| 28 | Swapped content cross-fades with a short slide and a 4 px motion blur (hero step readout, tab panels) | `hero-flow.tsx`, `tabs.tsx` | Off under reduced motion |
| 29 | Button micro-motion: a label roll with motion blur on the primary and section actions, a hover glow ring | `nav.tsx`, `scan-box.tsx`, `app/page.tsx` | The duplicate label is CSS-generated with empty alt text, so screen readers read it once |
| 30 | Glassmorphism is back (the background only changes on scroll): the hero card and the footer panel | `app/globals.css` | The 0.80 tint keeps the worst case at 10.64:1 for text, 7.17:1 for secondary text, and 4.6:1 for coral `--accent-glass` |
| 31 | Footer: a glass panel, a facts row, links with drawn underlines, and a ghosted outlined wordmark | `components/footer.tsx` | The same links and copy |

Measured while scrolling in the CPU-composited browser: **45 fps** (median frame 16.7 ms), the same with the video hidden.

## Checked, no change needed

- The home page's live figures render static (no count-up), so the first paint is correct and nothing in the markup depends on randomness. The ribbon field is deterministic (a seeded PRNG), so the server and client render identically.
- The e2e test IDs `summary-known`, `summary-named` and `summary-owner-verified` are unchanged.
- No contract addresses, chain IDs, API response shapes or indexer code were touched. There were no backend changes.
