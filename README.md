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

The **Sample photo** link, centred in the footer, opens a popup in the same frame as the others. Choose a photo (or, on a phone, take one) and the site lists the dictionary combinations closest to its colours. Everything happens in the page: the photo is read, shrunk and measured locally, nothing is uploaded, and no network is used (it works offline like the rest of the site). The popup text lives in `index.html` between the `MATCH TEXT` comments.

**How it works** (`js/matcher.js`, about 380 lines, no dependencies):

1. The photo is shrunk to at most 200px on its longest side. Pixels that are mostly transparent are ignored.
2. Colours are counted into coarse RGB buckets, then **k-means** (k = 4) groups those buckets in CIELAB, so “close” means “looks alike”. Starting centres are chosen deterministically (heaviest bucket first, then heavy-and-far), so the same photo always gives the same four colours. Each cluster’s colour is the average of its pixels, and its **share** is the fraction of the photo it covers.
3. Every combination is scored against those colours with **CIEDE2000**. The photo’s colours are paired one-to-one with the combination’s colours; every pairing is tried (24 for a four-colour combination) and the cheapest kept. The cost is the average colour difference, weighted by each photo colour’s share. A 2- or 3-colour combination matches only some of the photo’s colours and may choose which; each colour it leaves out adds a penalty in proportion to its share, so the big colours win.
4. The popup shows the four extracted colours in a flush row. Each one is named after the closest colour in the dictionary (by CIEDE2000). Click the name to type your own (up to 24 characters; Enter or leaving the field saves, Escape cancels). Clearing the name restores the dictionary default. Names reset to new defaults when you choose a new photo. Then come the top three combinations of 4, 3 and 2 colours, each with a “fit” percentage (100% means identical). 2- and 3-colour combinations only appear if they are a close match.

The dictionary’s own Lab values are D50 print data, so the matcher recomputes Lab (D65) from the sRGB hex of both the photo and the dictionary, using one formula.

Each result is a combination strip, laid out like the strips in the colour popup, and opens that combination. Reopen the Sample photo popup and your last results are still there until you choose another photo.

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

At the top of `js/match-ui.js`: `CARD.size` (the square photo's side, and the card's width; default 1080) and `CARD.rowRatio` (the colour row's height as a fraction of that side; default 0.25, so 270 px). The card is then `size` × `size × (1 + rowRatio)` (1080 × 1350). `NAME_MAX` (24) is the longest custom colour name. Clearing a name restores the dictionary default. `PHOTO_MAX` is the size of the copy of the photo kept for the card. The popup uses `--space`, `--close-bar-height`, `--combo-list-gap` and `--combo-strip-height` like the other popups; its own styles are in `css/matcher.css`.

## Typeface

The interface uses Courier (`Courier, "Courier New", monospace`). A local copy of [EB Garamond](https://github.com/georgd/EB-Garamond) (SIL Open Font License; see `fonts/OFL.txt`) remains in `fonts/` but is not applied.

## Tweaking the layout

All layout knobs live together at the top of `:root` in `css/base.css`. The page uses a simple grid system:

- **Page margins** (`--page-top`, `--page-bottom`, `--page-left`, `--page-right`) are the space from each window edge to the first or last element. Each edge has its own value, so you can change one side without touching the others.
- **`--space`** is the one gap *between* elements: the nav underline to the hover-name band, that band to the grid, and the grid to the footer line. The colour-to-combos gap (desktop) and the About Close-button inset follow `--space` as well.

`--popup-top` follows `--header-bottom` (the measured bottom of `.site-header`, including its underline, set in `js/common.js`). `--popup-bottom` is measured the same way from the top of `.site-footer` (including its top rule). `--popup-span` is the height between those two rules. Colour and combination popups always fill that span, at every viewport and for every combination size. On mobile the bars in a 2- or 3-colour plate simply grow to share the space above the Close bar. The title and the About footer stay visible and clickable. `--popup-inset` is derived from those measurements plus snapped `--popup-left` and `--popup-right` (which follow the page margins). Prefer editing the page margins rather than `--popup-inset` itself. `--popup-outline` is the colour of the 1px frame drawn on top of every popup (colour, `#combo-N`, and About). `--hover-line` and `--hover-line-width` are the colour and thickness of the hover swatch frame and of the leader line up to the name; they follow `--popup-outline` and 1px by default. `--hover-leader-gap` is how far short of the name the line stops, measured along the line. Colour and combination popups share a full-width Close bar (`--close-bar-height`) at the bottom of the panel; About keeps a corner Close button (`--close-inset`).

On viewports narrower than `--mobile-max` (599px), the stylesheet itself reduces the page margins and `--space`. Below `--popup-full-max` (640px), popups keep their inset between the nav and footer rules (they no longer go full-bleed). Those two pixel values are also written in the `@media` queries (CSS cannot read custom properties in `@media`); if you change the variables, update the queries to match. The swatches-page script reads `--mobile-max` and `--swatch-min-chip`.

| Variable | File, line | Default | What it controls | Safe range |
| --- | --- | --- | --- | --- |
| `--slate` | `css/base.css` 31 | `#3f4a55` | Page background. `--paper` follows this. | Any mid-dark grey; check white text contrast. |
| `--ink` | `css/base.css` 34 | `#f4f6f7` | UI text (header, filters, footer, About, chrome). Colour-field text still uses luminance contrast. Also used as `--popup-outline`. | Light values on the slate background. |
| `--page-top` | `css/base.css` 57 | `clamp(1.75rem, 6.5vh, 4rem)` | Space from the top of the window to the site title. | About `0.75rem`–`5rem`, or `4vh`–`10vh`. Larger values make the header taller and push popups down. |
| `--page-bottom` | `css/base.css` 58 | `clamp(1.25rem, 4.5vh, 3rem)` | Space from the About footer text to the bottom of the window. | About `0.75rem`–`5rem`, or `3vh`–`8vh`. |
| `--page-left` | `css/base.css` 59 | `clamp(1.75rem, 6vw, 5rem)` | Left inset of the header, hover name, footer filters, colour grid, and popups. | About `1rem`–`8rem`, or `4vw`–`10vw`. Too large and the 159 chips get cramped. |
| `--page-right` | `css/base.css` 60 | `clamp(1.75rem, 6vw, 5rem)` | Right inset, independent of `--page-left`. Same default. | Same as `--page-left`. |
| `--space` | `css/base.css` 63 | `clamp(0.75rem, 2.25vh, 1.35rem)` | The one gap between elements: nav rule → hover-name band → grid → footer rule. Also the desktop colour-to-combos gap and the About Close inset. | About `0.5rem`–`2.5rem`, or `1.5vh`–`4vh`. Larger values shrink the grid. |
| `--rule-gap` | `css/base.css` 66 | `0.5rem` | Space between the header/footer text and its rule. | `0.25rem`–`1rem`. |
| `--header-bottom` | `css/base.css` 69 | measured (fallback `5.5rem`) | Bottom of `.site-header`, in pixels, set by `js/common.js` on load and resize. | Leave this to the script. |
| `--footer-top` | `css/base.css` 70 | measured (fallback `4.5rem`) | Top of `.site-footer` (the footer rule), set by the same script. | Leave this to the script. |
| `--popup-top` | `css/base.css` 76 | `var(--header-bottom)` | Top edge of every popup: flush with the nav underline. | Prefer leaving it derived. |
| `--popup-bottom` | `css/base.css` 71 | measured (JS, whole pixels) | Bottom inset of every popup: flush with the footer rule. | Leave this to the script. |
| `--popup-left` | `css/base.css` 72 | measured (follows `--page-left`) | Left inset of popups, snapped to a whole pixel by `js/common.js`. | Leave this to the script; change `--page-left` instead. |
| `--popup-right` | `css/base.css` 73 | measured (follows `--page-right`) | Right inset of popups, snapped the same way. | Leave this to the script; change `--page-right` instead. |
| `--popup-inset` | `css/base.css` 81 | `var(--popup-top) var(--popup-right) var(--popup-bottom) var(--popup-left)` | Size and position of the colour, combination, and About popups. | Prefer changing the page margins. |
| `--popup-outline` | `css/base.css` 85 | `var(--ink)` | Colour of the 1px frame on every popup. Painted on a `::after` above the colour field and combo plate so they cannot cover it. | Leave as `var(--ink)`, or any light value. |
| `--hover-line` | `css/base.css` 91 | `var(--popup-outline)` | Colour of the hover swatch frame and of the leader line to the name. Fine pointer only. | Leave as `var(--popup-outline)`, or any light value. |
| `--hover-line-width` | `css/base.css` 92 | `1px` | Thickness of that frame and line. | `1px`–`2px`. Thicker than 2px starts to eat the chips. |
| `--hover-leader-gap` | `css/base.css` 93 | `4px` | Clearance along the leader line, just before the name, so the line does not run through the letters. | `2px`–`10px`. |
| `--swatch-grid-gap` | `css/base.css` 96 | `2px` | Gap between chips on the colour grid (CSS and the layout script). | `0`–`8px`. Larger gaps make chips smaller; the desktop grid still tries to fit all 159 without scrolling. |
| `--swatch-min-chip` | `css/base.css` 99 | `36px` | Target chip width the script uses to pick a column count on mobile. | `24px`–`48px`. Only affects narrow screens. |
| `--combo-box-gap` | `css/base.css` 102 | `var(--space)` | Space between the colour field and the combos list in the colour popup on tablet and desktop. Follows `--space`. The combos box uses the page background (`--paper`). | Prefer leaving it as `var(--space)`. |
| `--combo-pane-inset` | `css/base.css` | `var(--space)` | Shared inset of the colour field and the combination list from the popup frame (and the gap between those panes on mobile). Follows `--space`. | Prefer leaving it as `var(--space)`. |
| `--combo-strip-height` | `css/base.css` | `2.15rem` | Height of a horizontal compact strip (photo matcher results). Also the source of `--combo-strip-min`. | `1.5rem`–`3rem`. |
| `--combo-strip-width` | `css/base.css` | `5.25rem` | Fallback width of a horizontal compact strip (photo matcher). The colour popup stretches each vertical combination to the full column width. | `3.5rem`–`8rem`. |
| `--combo-strip-gap` | `css/base.css` 111 | `0.35rem` | Fallback gap between compact strips. The colour popup uses `--combo-list-gap`. | `0.15rem`–`0.75rem`. |
| `--combo-strip-min` | `css/base.css` | `var(--combo-strip-height)` | Shortest one colour bar in a vertical combination (colour popup) may be. The strip’s minimum height is this times the number of colours. When the list would pack tighter than this, it scrolls inside its pane. | `1.5rem`–`3rem`. |
| `--combo-list-columns` | `css/base.css` 113 | `2` | Number of columns in the colour popup's combination list when there are more than `ONE_COLUMN_MAX` plates. | `2` or `3`. |
| `--combo-list-gap` | `css/base.css` 114 | `var(--space)` | Gap between those list columns and rows, on every viewport. Follows `--space`. | Prefer leaving it as `var(--space)`, or `0.5rem`–`1.5rem`. |
| `--close-inset` | `css/base.css` 119 | `var(--space)` | Offset of the About Close button from the bottom-right of its panel. Follows `--space`. | Prefer leaving it as `var(--space)`. |
| `--close-bar-height` | `css/base.css` 123 | `2.75rem` | Height of the full-width Close bar on colour and combination popups. Sized as a slim bottom margin, not as an equal row. | `2.25rem`–`3.5rem`. Stay at or above ~44px for a comfortable tap target. |
| `--popup-span` | `css/base.css` 128 | measured (JS, whole pixels) | Height between the nav and footer rules, which every colour and combination popup fills. First-paint fallback is `100vh` minus the popup top and bottom insets. | Leave this to the script. |
| `--mobile-max` | `css/base.css` 132 | `599px` | Below this width the colour grid may scroll, and page margins shrink. Also read by `js/swatches.js`. | Update the `@media (max-width: 599px)` queries to the same number. |
| `--popup-full-max` | `css/base.css` 133 | `640px` | Below this width the popup shadow is dropped; panels still start below the nav and stop at the footer. | Update the `@media (max-width: 640px)` queries to the same number. |

On viewports narrower than 599px, `--page-top`, `--page-bottom`, `--page-left`, `--page-right`, and `--space` shrink to `0.85rem`, `0.85rem`, `1.1rem`, `1.1rem`, and `0.75rem` (`css/base.css` 139–143). Below 720px, combination plates stack as a vertical list of equal-height bars that share the full popup, and the colour popup is a 1×3 of swatch, combination list, and Close bar. Above 720px, the colour popup is a 1×2: the swatch on the left and the combination list on the right. The colour’s name and values sit at the right edge of the colour field, vertically centred and right-justified. The colour field and the combination list share one inset from the popup frame (`--combo-pane-inset`). The heading reads “found in N combinations” (or “found in 1 combination”), including when a size filter is on: it counts only the visible plates and does not add “of 2” (or 3 or 4). In both layouts the list is one column when there are `ONE_COLUMN_MAX` (6) or fewer plates, otherwise two. Each combination in the list stacks its colours vertically and stretches to the column width; the items grow so the list fills its pane, and a longer list (Black has 23) keeps a minimum bar height (`--combo-strip-min`) and scrolls inside. Every colour and combination popup is the same outer size.

## File layout

```
index.html          Colour grid (homepage), colour plates, combination permalinks
swatches.html       Redirects to index.html, keeping ?size= and #hash
css/base.css        Shared tokens, typography, resets
css/nav.css         Centred site title and header rule
css/footer.css      Footer rule, size filters (left), Sample photo (centre), About (right)
css/body.css        Page shell
css/popup.css       Colour popup, #combo-N frame, About
css/swatch.css      Colour grid, hover-name band, size-filter buttons
css/combo.css       Combination plate bands, copy buttons, popup strips
css/matcher.css     Photo matcher popup
js/data.js          Embedded dataset (no fetch)
js/common.js
js/swatches.js
js/credits.js       About panel (open, close, and focus)
js/matcher.js       Photo matcher maths: dominant colours, CIEDE2000, matching
js/match-ui.js      Photo matcher popup and the saved card
sw.js               Optional; used only over http(s)
manifest.webmanifest
fonts/              EB Garamond
icons/              App icons
source-data/        Downloaded CSVs and colors.json
scripts/build-data.py
```
