# Reference analysis: Relay landing page (GetLayers AI)

Source: `Relay GetLayers AI.mp4`, 4320×3080 at 60 fps, 12.6 s, 756 frames. It is one continuous scroll capture of a dark marketing page. The page sits in a letterboxed frame: the rendered viewport covers 2344×1446 px of the source, starting at (986, 590). All crops below were taken from that region and scaled to 1600 px wide, so 1 px here ≈ 0.9 CSS px at a 1440 viewport.

Frames were pulled into a scratch folder (outside the repo): all 756 at 60 fps (1280 wide), 378 at 30 fps, a 0.5 s contact sheet, and 17 cropped key frames. Motion timing came from a per-frame luma-difference trace (`tblend=difference,signalstats`) over the cropped region.

We take the craft, not the brand. The logo, the wordmark, the product copy and the ribbon artwork stay theirs.

## 1. Layout grid and rhythm

- **Content width:** 1422 px of a 1600 px crop → about **1280 px max**, with a gutter of about **80 px** at 1440. Nav, sections and footer share the same left edge (x = 89 in the crop).
- **Nav:** 98 px tall in the crop → **64 px**. Logo left. Four text links centred at 15 px with 44 px between them. Right side: a mono status pill (`● all systems normal`, 1 px hairline border, radius 999) and an accent pill CTA. A dark band sits behind the nav with no visible bottom border. The page content scrolls under it.
- **Section header pattern:** used for every section. A small pill eyebrow (accent dot + 15 px label, hairline border) sits about 16 px above a **two-column header**: the H2 on the left (about 7/12), a muted 17 px paragraph on the right (about 5/12), top-aligned to the H2's cap height. A full-width 1 px hairline sits about 72 px below the header and separates it from the section body.
- **Section body:** usually a split, with copy at 5/12 and a product card at 7/12 (the "Most of a process is glue" rows). The sides alternate down the page. Stat rows use three equal columns. Hairlines separate the stats from the quotes.
- **Vertical rhythm:** sections are about 1.1 viewports tall. The space above an eyebrow is about 120 px. Inside a card the padding is 32–36 px. The ratio is roughly 60 % empty space to 40 % content, and the emptiness is what makes it read as expensive.
- **Cards:** radius about **20 px**, a 1 px border at white 7 %, fill `#0e100f` at about 85 % opacity so the ribbons tint through. There is no drop shadow, only a 1 px highlight on the top edge.
- **Closing block:** a dark brand card (5/12) next to a full-accent CTA card (7/12) at the same height. Below them sits a three-item mono status row with accent dots, a hairline, then four footer link columns (mono lowercase column labels, 15 px links) and a final mono row: copyright on the left, location on the right.

## 2. Typography

| Role | Family (observed) | Size @1440 | Weight | Line-height | Tracking |
|---|---|---|---|---|---|
| H1 | Grotesk (Inter-like, tight) + **italic serif** for one word | ~64 px | 600 | 1.02 | −0.035em |
| H2 | same | ~48 px | 600 | 1.08 | −0.03em |
| Accent word | high-contrast italic serif (Instrument Serif–like) | same as heading, optically +6 % | 400 italic | — | −0.01em |
| H3 (card title) | grotesk | 28 px | 500 | 1.2 | −0.02em |
| Body / lede | grotesk | 17 px | 400 | 1.6 | 0 |
| Label / data | **monospace** lowercase | 14–15 px | 400 | 1.4 | +0.02em |
| Eyebrow pill | grotesk | 15 px | 400 | 1 | 0 |

- The serif italic word is the signature move. Exactly one word per heading gets it ("*themselves*", "*glue*", "*Boring*", "*not*", "*hate*"), and it is always the word carrying the opinion.
- Mono is used **lowercase and never uppercase**: "runs per weekday", "where runs executed, last 24 hours", "head of operations, Fielder". It names data, never decoration.
- Body text on black is `#dfe0de` for primary and about `#8a8c88` for muted.

## 3. Color (sampled)

| Token | Reference (lime) | Sample point | Roski (red) |
|---|---|---|---|
| page | `#030303` | empty margin | `#070606` |
| surface | `#0e100f` / `#13160f` | card fill | `#110d0d` |
| surface-2 | `#1a1d18` | row hover | `#1b1514` |
| hairline | white 7–8 % | rule | white 8 % |
| text | `#dfe0de` | H2 | `#efeae7` |
| muted | `#8a8c88`, faint `#6d6f70` | lede, mono captions | `#a79f9b`, faint `#7d7370` |
| accent | `#c8f849` | CTA fill | `#ff4a3d` |
| on-accent | `#0b0b0b` | CTA text | `#120807` |
| glow, secondary | `#5c6e58`, `#4e6a5f` (olive, teal) | ribbon haze | `#6e2a24` ember, `#3a4a5c` steel |
| ribbon cool streak | cyan `~#5fb4d8` | ribbon core | steel blue `#7aa2c4` (kept: the cold streak is what makes the warm one glow) |

**How the palette shifts with red.** Lime is a high-luminance accent, so dark text on it is easy (about 15:1). Red sits much lower in luminance. To keep the CTA as loud as lime and still pass AA, the accent is a bright vermilion `#ff4a3d`: near-black text on it reaches about 6.6:1, which passes AA for normal text. Red also clashes with a semantic "danger red". So in Roski:

- `ok` (verified, live) **folds into the accent**. Verified is the seal, and the seal is red. This matches how Relay uses lime for "running" and "all systems normal".
- `danger` (revoked) moves to a **rose** `#ff6b9a` (hue ≈ 340°) with a text label every time, so it is never told apart by colour alone.
- `warn` stays amber.
- The background haze goes from olive/teal to **ember/steel**, so the page is not uniformly red.

## 4. Textures and surfaces

- **Ribbon field:** the dominant texture. It is a bundle of 30–60 thin luminous strands (1–2 px) that fan out from one bright knot, with a wide soft blur copy underneath (σ ≈ 40 px) and sparse bokeh dots (2–14 px, cyan and olive). It sits *behind* the cards across the whole page and passes from one section into the next.
- **Dot grid:** only in the hero, a 24 px pitch of dots at about 10 % opacity, masked radially.
- **Grain:** faint fine noise is visible on flat black (about 3–4 %).
- **Borders over shadows:** cards are separated by a 1 px hairline plus tint, not by elevation. The one exception is the accent CTA tile.
- **Bars and charts:** gradient fills from the accent to a lighter accent. Inactive bars are about 6 % white. Every chart sits inside a card with a mono caption.
- **No glassmorphism:** the cards are translucent (85 %) but carry no backdrop blur.

## 5. Motion

Measured from the luma-difference trace (frame numbers at 60 fps):

- **Scroll:** smooth-scroll inertia. The capture starts still (f1–4). Velocity ramps up over about 65 frames (1.08 s) to a plateau, then decays over about 50 frames. That shape matches a Lenis-style lerp of about 0.08 or an `expo-out`. Roski already ships `lenis`; we do not add scroll-jacking.
- **Section reveal:** the headings come in from **blur 8 px → 0, translateY 12 px → 0, opacity 0 → 1** over about 36 frames (0.6 s), easing about `cubic-bezier(.22,1,.36,1)`. The right-hand lede lags about 6 frames (100 ms). Card rows stagger about 4 frames (65 ms).
- **Mono captions type out** about 2 characters per frame ("a payload never le…"), with no caret.
- **Step numbers scramble** through glyphs for about 12 frames before settling ("0₂" → "02").
- **Bars fill:** the progress bars and the weekday blocks grow from 0 over about 40 frames with ease-out, staggered about 3 frames per bar. The highlighted "sat" block is the only accent one.
- **Accent interlude (f289–340):** the logo tile scales up from about 120 px into a full-width accent panel over **16 frames (0.27 s)**, holds for **20 frames (0.33 s)** while one sentence fades in, then scales back down into the logo tile over **16 frames** as the next section enters. It is scroll-linked, not time-based.
- **Ambient:** the ribbons drift slowly (well under 1 px per frame) and the bokeh twinkles. Status dots pulse.
- **Hover:** no cursor effects were captured; the recording is scroll only.

## 6. Iconography and imagery

- The mark is a rounded-square tile in the accent colour holding a glyph, and the brand card enlarges that glyph as a ghosted watermark.
- App "icons" are **two-letter monograms in circles** (SL, ST, PG, HS) and mono labels, not vendor logos.
- Lucide-style 1.5 px stroke icons appear only inside buttons (check, pause, lock).
- There is no photography and no illustration. Every visual is a live-looking product surface: a run log, an approval card, a chart, a region bar.

## 7. What Roski takes, and what it deliberately does not

Taken: the dark ribbon field, the grotesk + italic serif accent word + lowercase mono system, the two-column section header with an eyebrow pill, translucent hairline cards that hold *real* product surfaces, the reveal choreography, the accent interlude, and the split closing block.

Not taken: the logo, the copy, the vendor names, the 3D bar chart, the testimonial row (Roski has no customer quotes, so we will not invent any), the pricing section (Roski is free), and the fake stats (Roski shows only live API figures or nothing).

Deviation by rule: the reveal **does not animate `filter: blur`**. The brief limits motion to `transform` and `opacity`, so the blur-in is approximated by opacity plus an 8 px rise.
