# A Dictionary of Color Combinations

An offline static site for Sanzo Wada’s 1933 dictionary: **159 named colours** and **348 combinations**. Open it without a network connection.

## How to open

Double-click `index.html`, or open that file from a browser. Everything lives in this folder — there is no build step, and nothing is fetched from the internet.

The homepage is a single grid of all 159 colours, sized to fit the window without scrolling on desktop and tablet. On narrow (mobile) screens the grid column may scroll; the title is centred in the header, and the title and the footer stay in view. Hover a swatch to see its name on the left of the band under the nav. On a desktop pointer, the swatch also gets a 1px white frame and a straight leader line from the top-centre of the swatch to the centre of the name, each colour at a slightly different angle. The line stops just short of the letters. The line and frame are not shown on touch or phone, and they clear with the name when you click, when a popup is open, or when the pointer leaves the grid. Click a colour to copy its hex and open a panel of every plate that uses it, with the colour's name and values at the right edge of the colour field, vertically centred and right-justified (Esc or Close to dismiss); the hover name clears on click and stays clear after the panel closes until you move onto a swatch again. Compact 2 < 3 < 4 < ALL controls live on the left of the footer, Sample photo is centred in the bar, and About stays on the right. The filters filter the grid to colours that appear in combinations of that size; the panel lists only those plates. The choice is kept in `?size=2` (or 3 or 4). A plate can also be opened directly at `index.html#combo-46`. Colours are addressable as `#color-12` (book order, 1–159) or `#color-burnt-sienna`. Older `swatches.html` links still work: that file redirects to `index.html` and keeps `?size=` and the `#` hash.

On the grid, click a colour to copy its hex and open its plates. Inside a combination plate (`#combo-N`), copying is only through the Copy hex and Copy values buttons. Copy values copies a single line:

```
Burnt Sienna — #AE5224 — RGB 174, 82, 36 — CMYK 22, 76, 100, 15 — Lab 46.4, 36.2, 43.8
```

A short “Copied” notice appears when it works. On `file://`, some browsers block the Clipboard API; the site then falls back to a hidden textarea and `document.execCommand('copy')`.

Optional: if you serve the folder over `http` (for example `python3 -m http.server` in this directory), a service worker and `manifest.webmanifest` let you install it as a small app and keep using it offline. That install path is not available when the file is opened directly.

## Data and credit

The About panel — opened from the About link on the right of the footer — is written in `index.html` (see [Editing the About text](#editing-the-about-text)) and carries the same credits.

Sanzo Wada, *A Dictionary of Color Combinations*, 1933 (six volumes). The 1933 plates are in the public domain by age, according to [colorcombinations.org/copyright](https://colorcombinations.org/copyright/). The modern Seigensha reprint (2010) is under copyright; this site does not copy its scans or text. This project is not affiliated with, endorsed by, or connected to Seigensha Art Publishing or the Wada estate.

Plate titles, colour names, hex and RGB come from the bulk CSVs at [colorcombinations.org/data](https://colorcombinations.org/data/) (CC BY 4.0). When citing or reusing, please attribute colorcombinations.org. Suggested form: `Data: [The Dictionary of Color Combinations](https://colorcombinations.org/data/) (colorcombinations.org), CC BY 4.0.` Their [copyright](https://colorcombinations.org/copyright/) and [terms](https://colorcombinations.org/terms/) pages allow personal and commercial use of palette hex values, colour names, and export formats; do not republish their written editorial content or design in bulk.

- `source-data/palettes.csv` — 378 palettes; this site uses the **348** Sanzo Wada plates (`wada-001` … `wada-348`)
- `source-data/colors.csv` — 210 named colours; this site uses the **159** that appear in those plates
- `source-data/collections.csv` — downloaded with the others, not used here

CMYK, Lab (D50), and the six-volume swatch order come from [mattdesl/dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations) (`source-data/colors-mattdesl.json`, MIT), which colorcombinations.org also credits. Hex values match between the two sources. Two name spellings were normalised to the colorcombinations.org forms: “Eugenia Red A/B” (for “Eugenia Red | A/B”) and “Calamine Blue” (for “Calamine BLue”).

The thirty extra editorial palettes on colorcombinations.org are not part of the 1933 book and are not included.

To rebuild `js/data.js` after updating the files in `source-data/`:

```
python3 scripts/build-data.py
```

## Editing the About text

Open `index.html` and find the block marked `ABOUT TEXT`. That is the About panel, written as ordinary HTML (`h2`, `p`, `a`, `em`, `ul` / `li`). Edit the text between the start and end comments; there is no build step, and the same wording appears whether you double-click the file or serve the folder.

## Match a photo

The **Sample photo** link, centred in the footer, opens a popup in the same frame as the others. It has two steps. The first is an upload screen: drop a photo onto the box, or choose one (on a phone you can also take one). The second is the results screen, a 1×2 on desktop and tablet (the share-card preview, centred and scaled to fit the left column; the sampled colours, combination links, and a **New photo** button on the right). On phone widths (below `--mobile-max`, 599px) those two columns stack, card first. There is no upload box on the results screen; **New photo** returns to the upload step. The last results are kept until you sample another photo, and reopening the popup shows them again.

Everything happens in the page: the photo is read, shrunk and measured locally, nothing is uploaded, and no network is used (it works offline like the rest of the site). The popup text lives in `index.html` between the `MATCH TEXT` comments. The popup has no dimmed backdrop or side shading: the backdrop is the page colour (`--paper`) so the swatch grid cannot show around the panel. `--popup-left` and `--popup-right` are floored to whole pixels so a fractional page margin cannot leave a sliver of the grid visible on the left. The Close bar uses `--close-bar-border` (a 1px ink stroke on all four sides).

**How it works** (`js/matcher.js`, about 380 lines, no dependencies):

1. The photo is shrunk to at most 200px on its longest side. Pixels that are mostly transparent are ignored.
2. Colours are counted into coarse RGB buckets, then **k-means** (k = 4) groups those buckets in CIELAB, so “close” means “looks alike”. Starting centres are chosen deterministically (heaviest bucket first, then heavy-and-far), so the same photo always gives the same four colours. Each cluster’s colour is the average of its pixels, and its **share** is the fraction of the photo it covers.
3. Every combination is scored against those colours with **CIEDE2000**. The photo’s colours are paired one-to-one with the combination’s colours; every pairing is tried (24 for a four-colour combination) and the cheapest kept. The cost is the average colour difference, weighted by each photo colour’s share. A 2- or 3-colour combination matches only some of the photo’s colours and may choose which; each colour it leaves out adds a penalty in proportion to its share, so the big colours win.
4. The results screen shows the four extracted colours in a flush row. Each one is named after the closest colour in the dictionary (by CIEDE2000). Click the name to type your own (up to 24 characters; Enter or leaving the field saves, Escape cancels). Clearing the name restores the dictionary default. Names reset to new defaults when you choose a new photo. Then come the top three combinations of 4, 3 and 2 colours, each with a “fit” percentage (100% means identical). 2- and 3-colour combinations only appear if they are a close match.

The dictionary’s own Lab values are D50 print data, so the matcher recomputes Lab (D65) from the sRGB hex of both the photo and the dictionary, using one formula.

Each result is a combination strip, laid out like the strips in the colour popup, and opens that combination. Reopen the Sample photo popup and your last results are still there until you choose another photo. **New photo** goes back to the upload screen without changing the saved results until you pick a new file.

**Save card.** A 1080 × 1350 PNG: the photo, centre-cropped to a 1080 × 1080 square, with a flush row of the extracted colours directly underneath (270 px tall, a quarter of the square). There is no padding, border, or title. Each bar is labelled with its name above its hex value, in small Courier, in white or black depending on the colour. The name is the closest dictionary colour by default, or your own if you renamed it, and is truncated with an ellipsis if it is too long for the bar. On phones with the Web Share API it opens the share sheet (choose “Save Image” to put it in Photos); everywhere else it downloads `color-card.png`.

**Knobs.** At the top of `js/matcher.js` (`SETTINGS`):

| Setting | Default | Effect |
| --- | --- | --- |
| `sampleMax` | `200` | Longest side, in px, the photo is shrunk to before counting colours. |
| `alphaMin` | `128` | Pixels with less opacity (0–255) are ignored. |
| `paletteSize` | `4` | How many dominant colours to extract. |
| `binBits` | `5` | Bits per channel for the colour buckets (32 levels each). |
| `maxIterations` | `16` | Cap on k-means rounds. |
| `resultsPerSize` | `3` | Results listed for each combination size. |
| `maxDeltaESmall` | `25` | 2- and 3-colour combinations are listed only if their average CIEDE2000 difference is at most this. Lower is pickier. |
| `dropPenalty` | `20` | Cost, in ΔE, of leaving out a photo colour (scaled by its share). Higher favours combinations that use more of the photo. |
| `zeroFitDeltaE` | `50` | The colour difference shown as 0% fit. |

At the top of `js/match-ui.js`: `CARD.size` (the square photo's side, and the card's width; default 1080) and `CARD.rowRatio` (the colour row's height as a fraction of that side; default 0.25, so 270 px). The card is then `size` × `size × (1 + rowRatio)` (1080 × 1350). `NAME_MAX` (24) is the longest custom colour name. Clearing a name restores the dictionary default. `PHOTO_MAX` is the size of the copy of the photo kept for the card. The popup uses `--space`, `--close-bar-height`, `--close-bar-border` and `--combo-strip-height` like the other popups; its own styles are in `css/matcher.css`.

## Typeface

The interface uses Courier (`Courier, "Courier New", monospace`). A local copy of [EB Garamond](https://github.com/georgd/EB-Garamond) (SIL Open Font License; see `fonts/OFL.txt`) remains in `fonts/` but is not applied.

## Tweaking the layout

All layout knobs live together at the top of `:root` in `css/base.css`. The page uses a simple grid system:

- **Page margins** are built from one unit, `--page-margin`, times a ratio for each edge. The defaults are top 1.5, bottom 3, left 1, and right 2, so the edges are `1.5u`, `3u`, `1u`, and `2u`. `--page-top`, `--page-bottom`, `--page-left`, and `--page-right` are those derived values. The unit is separate from `--space` and uses the same formula on desktop and on the phone.
- **`--space`** is the one gap *between* elements: the header to the hover-name band, that band to the grid, and the grid to the footer. The colour-to-combos gap (desktop) and the About Close-button inset follow `--space` as well. Combination plates in the colour popup use `--combo-list-gap` (0 by default), not `--space`.

`--popup-top` follows `--header-bottom` (the measured bottom of `.site-header`, set in `js/common.js`). `--popup-bottom` is measured the same way from the top of `.site-footer`. `--popup-span` is the height between the header and the footer. Colour and combination popups always fill that span, at every viewport and for every combination size. On mobile the bars in a 2- or 3-colour plate simply grow to share the space above the Close bar. The title and the About footer stay visible and clickable. `--popup-inset` is derived from those measurements plus snapped `--popup-left` and `--popup-right` (which follow the page margins). Prefer editing `--page-margin` or the ratio knobs rather than `--popup-inset` itself. Popups have no border or outline. `--hover-line` and `--hover-line-width` are the colour and thickness of the hover swatch frame and of the leader line up to the name; they follow `--ink` and 1px by default. `--hover-leader-gap` is how far short of the name the line stops, measured along the line. Colour and combination popups share a full-width Close bar (`--close-bar-height`) at the bottom of the panel; About keeps a corner Close button (`--close-inset`). The header and footer have no stroke or border lines.

On viewports narrower than `--mobile-max` (599px), `--space` is fixed at `0.75rem`, and the colour popup’s combination list switches from a single row of columns to a stack of horizontal strips. Page margins keep using `--page-margin` and the same ratios; the unit’s clamp shrinks them on a narrow screen. Below `--popup-full-max` (640px), popups keep their inset between the header and the footer (they no longer go full-bleed) and the drop shadow is dropped. Those two pixel values are also written in the `@media` queries (CSS cannot read custom properties in `@media`); if you change the variables, update the queries to match. The swatches-page script reads `--mobile-max` and `--swatch-min-chip`.

| Variable | File, line | Default | What it controls | Safe range |
| --- | --- | --- | --- | --- |
| `--slate` | `css/base.css` 31 | `#3f4a55` | Page background. `--paper` follows this. | Any mid-dark grey; check white text contrast. |
| `--ink` | `css/base.css` 34 | `#f4f6f7` | UI text (header, filters, footer, About, chrome). Colour-field text still uses luminance contrast. Also used as `--hover-line`. | Light values on the slate background. |
| `--page-margin` | `css/base.css` | `clamp(0.85rem, 2.8vw, 2.5rem)` | Base unit (`u`) for the four page margins, separate from `--space`. On a 1440px-wide window this lands at `2.5rem`; on a narrow phone it floors at `0.85rem`. | About `0.6rem`–`3rem`, or `2vw`–`4vw`. Larger values grow every edge by its ratio and shrink the grid. |
| `--page-top-ratio` | `css/base.css` | `1.5` | Multiplier for the top margin: `--page-top` is `1.5u`. | `1`–`4`. Keep it in proportion with `--page-bottom-ratio`. |
| `--page-bottom-ratio` | `css/base.css` | `3` | Multiplier for the bottom margin: `--page-bottom` is `3u`. Default top:bottom is 1.5:3. | `1`–`5`. |
| `--page-left-ratio` | `css/base.css` | `1` | Multiplier for the left gutter: `--page-left` is `1u`. | `0.5`–`3`. Too large and the 159 chips get cramped. |
| `--page-right-ratio` | `css/base.css` | `2` | Multiplier for the right gutter: `--page-right` is `2u`. Default left:right is 1:2. | `0.5`–`4`. |
| `--page-top` | `css/base.css` | `calc(var(--page-margin) * var(--page-top-ratio))` | Space from the top of the window to the site title. Derived; prefer editing `--page-margin` or `--page-top-ratio`. | Leave it derived. |
| `--page-bottom` | `css/base.css` | `calc(var(--page-margin) * var(--page-bottom-ratio))` | Space from the About footer text to the bottom of the window. Derived. | Leave it derived. |
| `--page-left` | `css/base.css` | `calc(var(--page-margin) * var(--page-left-ratio))` | Left inset of the header, hover name, footer filters, colour grid, and popups. Derived. | Leave it derived. |
| `--page-right` | `css/base.css` | `calc(var(--page-margin) * var(--page-right-ratio))` | Right inset, derived the same way. | Leave it derived. |
| `--space` | `css/base.css` | `clamp(0.75rem, 2.25vh, 1.35rem)` | The one gap between elements: header → hover-name band → grid → footer. Also the desktop colour-to-combos gap, the gap between photo-matcher result strips, and the About Close inset. Separate from the page margins. | About `0.5rem`–`2.5rem`, or `1.5vh`–`4vh`. Larger values shrink the grid. |
| `--rule-gap` | `css/base.css` 66 | `0.5rem` | Space between the header/footer text and the inner edge of the bar. | `0.25rem`–`1rem`. |
| `--header-bottom` | `css/base.css` 69 | measured (fallback `5.5rem`) | Bottom of `.site-header`, in pixels, set by `js/common.js` on load and resize. | Leave this to the script. |
| `--footer-top` | `css/base.css` 70 | measured (fallback `4.5rem`) | Top of `.site-footer`, set by the same script. | Leave this to the script. |
| `--popup-top` | `css/base.css` 76 | `var(--header-bottom)` | Top edge of every popup: flush with the bottom of the header. | Prefer leaving it derived. |
| `--popup-bottom` | `css/base.css` 71 | measured (JS, whole pixels) | Bottom inset of every popup: flush with the top of the footer. | Leave this to the script. |
| `--popup-left` | `css/base.css` 72 | measured (follows `--page-left`) | Left inset of popups, snapped to a whole pixel by `js/common.js`. | Leave this to the script; change `--page-margin` or `--page-left-ratio` instead. |
| `--popup-right` | `css/base.css` 73 | measured (follows `--page-right`) | Right inset of popups, snapped the same way. | Leave this to the script; change `--page-margin` or `--page-right-ratio` instead. |
| `--popup-inset` | `css/base.css` 81 | `var(--popup-top) var(--popup-right) var(--popup-bottom) var(--popup-left)` | Size and position of the colour, combination, and About popups. | Prefer changing the page margins. |
| `--hover-line` | `css/base.css` | `var(--ink)` | Colour of the hover swatch frame and of the leader line to the name. Fine pointer only. | Leave as `var(--ink)`, or any light value. |
| `--hover-line-width` | `css/base.css` 92 | `1px` | Thickness of that frame and line. | `1px`–`2px`. Thicker than 2px starts to eat the chips. |
| `--hover-leader-gap` | `css/base.css` 93 | `4px` | Clearance along the leader line, just before the name, so the line does not run through the letters. | `2px`–`10px`. |
| `--swatch-grid-gap` | `css/base.css` 96 | `2px` | Gap between chips on the colour grid (CSS and the layout script). | `0`–`8px`. Larger gaps make chips smaller; the desktop grid still tries to fit all 159 without scrolling. |
| `--swatch-min-chip` | `css/base.css` 99 | `36px` | Target chip width the script uses to pick a column count on mobile. | `24px`–`48px`. Only affects narrow screens. |
| `--combo-box-gap` | `css/base.css` 102 | `var(--space)` | Space between the colour field and the combos list in the colour popup on tablet and desktop. Follows `--space`. The combos box uses the page background (`--paper`). | Prefer leaving it as `var(--space)`. |
| `--combo-pane-inset` | `css/base.css` | `var(--space)` | Shared inset of the colour field and the combination list from the popup frame (and the gap between those panes on mobile). Follows `--space`. | Prefer leaving it as `var(--space)`. |
| `--combo-strip-height` | `css/base.css` | `2.15rem` | Height of a horizontal compact strip (photo matcher results). Also the source of `--combo-strip-min`. | `1.5rem`–`3rem`. |
| `--combo-strip-width` | `css/base.css` | `5.25rem` | Fallback width of a horizontal compact strip (photo matcher). | `3.5rem`–`8rem`. |
| `--combo-strip-gap` | `css/base.css` 111 | `0.35rem` | Fallback gap used by compact strip helpers. Photo-matcher result lists use `--space`. | `0.15rem`–`0.75rem`. |
| `--combo-strip-min` | `css/base.css` | `var(--combo-strip-height)` | Shortest one colour bar in a photo-matcher result strip may be. The colour popup’s bookshelf columns fill the pane height instead. | `1.5rem`–`3rem`. |
| `--combo-list-gap` | `css/base.css` | `0` | Gap between combination plates in the colour popup (between columns on desktop, between rows on the phone). Default 0, so the plates sit flush and shrink to fit with no scrolling. | `0`–`0.75rem`. |
| `--close-inset` | `css/base.css` 119 | `var(--space)` | Offset of the About Close button from the bottom-right of its panel. Follows `--space`. | Prefer leaving it as `var(--space)`. |
| `--close-bar-height` | `css/base.css` 123 | `2.75rem` | Height of the full-width Close bar on colour and combination popups. Sized as a slim bottom margin, not as an equal row. | `2.25rem`–`3.5rem`. Stay at or above ~44px for a comfortable tap target. |
| `--close-bar-border` | `css/base.css` | `1px solid var(--ink)` | Border of the full-width Close bar, on all four sides, on colour, combination, and photo-sampler popups. | Leave as a 1px ink stroke, or `0` to remove it. |
| `--popup-span` | `css/base.css` 128 | measured (JS, whole pixels) | Height between the header and the footer, which every colour and combination popup fills. First-paint fallback is `100vh` minus the popup top and bottom insets. | Leave this to the script. |
| `--mobile-max` | `css/base.css` 132 | `599px` | Below this width the colour grid may scroll, `--space` is fixed at `0.75rem`, and the colour popup lists combinations as stacked horizontal strips. Also read by `js/swatches.js`. | Update the `@media (max-width: 599px)` queries to the same number. |
| `--popup-full-max` | `css/base.css` 133 | `640px` | Below this width the popup shadow is dropped; panels still start below the nav and stop at the footer. | Update the `@media (max-width: 640px)` queries to the same number. |

On viewports narrower than 599px, `--space` is `0.75rem`, and `--page-margin` floors at `0.85rem` with the same 1.5:3 and 1:2 ratios. Below 720px, combination plates stack as a vertical list of equal-height bars that share the full popup, and the colour popup is a 1×3 of swatch, combination list, and Close bar. Above 720px, the colour popup is a 1×2: the swatch on the left and the combination list on the right. The colour’s name and values sit at the right edge of the colour field, vertically centred and right-justified. The colour field and the combination list share one inset from the popup frame (`--combo-pane-inset`). The heading reads “found in N combinations” (or “found in 1 combination”), including when a size filter is on: it counts only the visible plates and does not add “of 2” (or 3 or 4). On tablet and desktop the combinations are a single gapless row of vertical colour stacks that fill the pane height and shrink so every plate fits (Black has 23); the row never scrolls. Below 599px the same plates become a gapless stack of horizontal strips that also shrink to fill the pane, with no scrolling. `--combo-list-gap` (default 0) is the only gap between those plates. Popups have no border. Every colour and combination popup is the same outer size.

## File layout

```
index.html          Colour grid (homepage), colour plates, combination permalinks
swatches.html       Redirects to index.html, keeping ?size= and #hash
css/base.css        Shared tokens, typography, resets
css/nav.css         Centred site title
css/footer.css      Size filters (left), Sample photo (centre), About (right)
css/body.css        Page shell
css/popup.css       Colour popup, #combo-N frame, About
css/swatch.css      Colour grid, hover-name band, size-filter buttons
css/combo.css       Combination plate bands, copy buttons, popup strips
css/matcher.css     Photo sampler popup (upload step and results)
js/data.js          Embedded dataset (no fetch)
js/common.js
js/swatches.js
js/credits.js       About panel (open, close, and focus)
js/matcher.js       Photo matcher maths: dominant colours, CIEDE2000, matching
js/match-ui.js      Photo sampler popup (upload, results) and the saved card
sw.js               Optional; used only over http(s)
manifest.webmanifest
fonts/              EB Garamond
icons/              App icons
source-data/        Downloaded CSVs and colors.json
scripts/build-data.py
```
