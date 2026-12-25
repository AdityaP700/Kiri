# Shoebox: the design

Tokens are in `src/styles/tokens.css`. Everything here uses those names. Sizes are CSS px. Phone means 390 x 844, desktop means 1440 x 900.
No reference sites were seen for this; it comes from DIRECTION.md, the box itself, and mock-ups drawn with the real drawing code.

## 1. The idea

**A craft table in winter, seen from above, where every tool has its place.** On a real workbench a dashed outline shows where the scissors go. Here three places are marked on the table: **Drop, Make, Send**. An empty place is a dashed outline. A place in use has real paper lying on it. That is the whole interface.

| Rule | Means |
| --- | --- |
| One loud thing at a time | Exactly one filled button (`--go` on the table, `--paper-go` on paper) or the "Pull to open" tag in view. See the table in 5.1 |
| The box is the star | Biggest and most detailed. Everything else is plain paper |
| Paper is told by edge, shadow and fold | No texture, blur, gradient, glow, glass or emoji |
| Shadows are cut shapes | Blur is always 0, always to the lower right |
| The seal comes off in your hand | The star peels off, follows the finger, then sticks to the corner as the "Shut" button |
| The table wears the box's colour | Choosing a colour sets `data-hue` on `<html>` |

First box: `looks.ready` id `winter` (fortune fold, waves, holly, house photo; snow, trees, snowman, lights; "Happy New Year 2027").

## 2. Type

| Use | Family | Phone | Desktop |
| --- | --- | --- | --- |
| h1 | `--font-cut` 400 | 32/34 | 50/50 |
| h2 | `--font-cut` 400 | 30/32 | 44/46 |
| Wordmark "Shoebox" | `--font-cut` 400 | 22/24 | 28/30 |
| Card titles, tray headings | `--font-hand` 700 | 20/26 | 22/30 |
| Body | `--font-hand` 400 | 17/25 | 17/25 |
| Buttons, tag | `--font-hand` 700 | 18/22 | 18/22 |
| Tabs, small tags | `--font-hand` 700 | 16/20 | 16/20 |
| Small lines | `--font-hand` 400 | 15/20 | 15/20 |

- `--font-cut` is **Lilita One**: the box's lettering, also used for h1, h2 and wordmark, nowhere else and never under 22 px.
- `--font-hand` is **Averia Sans Libre**: soft corners, as if printed on paper. Package **`@fontsource/averia-sans-libre`** (OFL-1.1, 5.3.1), files **latin 400 normal and latin 700 normal** only. No italic, no 300. Self-host in `/fonts/` as with Lilita One; `font-display: swap`; preload Lilita One and Averia 700.
- Sentence case. No letter spacing. `text-wrap: balance` on h1 and h2. Longest line 34ch.

## 3. Colour

`holly` is the default and also sits on `:root`. `data-hue` works on any element, so a shelf box can wear its own set.

| Token | Use |
| --- | --- |
| `--table`, `--table-ink` | Table; text straight on it |
| `--go`, `--go-ink` | The loud button when it lies on the table |
| `--quiet`, `--quiet-ink` | Quiet buttons on the table: Undo, Surprise me, Stop |
| `--paper`, `--paper-ink`, `--paper-ink-2` | Tray, cards, prints, tags; text; small second text |
| `--paper-2` | Resting choices, text field |
| `--paper-3` | Tabs behind, the current panel of the strip |
| `--paper-go`, `--paper-go-ink` | The loud button when it lies on paper |
| `--box-out`, `--box-out-2`, `--box-print`, `--box-wall` | Small drawn things: chosen star, tag hole, empty photo window, snowman's scarf |
| `--bit-1` to `--bit-5` | Pins and paper scraps. Never text |
| `--snow`, `--snow-shade`, `--snow-ink` | Snow, its fold, text on it |
| `--trouble` | Error heading on paper |
| `--place-line` | Dashed outlines |

All values come from `reference/looks.js`. Two swaps inside a set so text can be read: Marigold's button uses its darker pink, Sky's paper ink uses its page ink.
Never put opacity on text. Table colour changes over `--t-table`.

**Contrast, measured from `tokens.css` by `.tmp/ad-contrast.mjs`** (rounded down; needed value in brackets). 0 fail.

| Pair | holly | marigold | sky | plum | peacock | rose | cobalt | kraft |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| table-ink on table (4.5) | 5.9 | 9.1 | 8.7 | 11.9 | 5.1 | 8.8 | 6.7 | 7.5 |
| go-ink on go (4.5) | 8.6 | 6.4 | 13.4 | 7.1 | 8.4 | 7.0 | 9.4 | 13.3 |
| quiet-ink on quiet (4.5) | 7.7 | 11.4 | 10.5 | 8.7 | 6.8 | 10.8 | 8.3 | 9.4 |
| paper-ink on paper (4.5) | 11.5 | 12.4 | 12.9 | 16.8 | 12.0 | 11.3 | 13.2 | 9.9 |
| paper-ink on paper-2 (4.5) | 10.1 | 11.3 | 12.2 | 15.5 | 11.0 | 10.5 | 12.1 | 8.6 |
| paper-ink on paper-3 (4.5) | 8.3 | 9.8 | 11.4 | 13.8 | 9.6 | 9.4 | 10.8 | 7.0 |
| paper-ink-2 on paper (4.5) | 6.4 | 7.2 | 6.9 | 9.5 | 6.7 | 6.7 | 7.5 | 5.6 |
| paper-ink-2 on paper-2 (4.5) | 5.6 | 6.5 | 6.6 | 8.8 | 6.1 | 6.2 | 6.9 | 4.9 |
| paper-go-ink on paper-go (4.5) | 5.8 | 6.4 | 13.4 | 11.9 | 5.1 | 7.0 | 6.7 | 13.3 |
| trouble on paper (4.5) | 7.5 | 6.8 | 7.9 | 7.5 | 7.6 | 7.6 | 7.5 | 7.9 |
| snow-ink on snow (4.5) | 13.1 | 13.1 | 13.1 | 13.1 | 13.1 | 13.1 | 13.1 | 13.1 |
| go on table (3) | 5.9 | 3.6 | 8.7 | 7.1 | 3.8 | 4.2 | 4.7 | 7.5 |
| paper-go on paper (3) | 5.8 | 5.3 | 12.9 | 12.5 | 5.1 | 6.5 | 6.1 | 14.1 |

`--trouble` and `--snow-ink` are the same in every set.

## 4. Light, edges, shapes

Light comes from the top left. Offsets are always about 7 across to 10 down, the same angle as the box.

| Height | Box shadow | Cut shapes (`filter`) | Shifts by | Used for |
| --- | --- | --- | --- | --- |
| Flat | `--shadow-flat` 2 3 0 | `--cut-flat` | 0 | Resting tiles, print, quiet buttons, tags, flakes |
| Lifted | `--shadow-lifted` 5 7 0 | `--cut-lifted` | `--rise-lifted` -2 -3 | Hover, chosen, tray, the loud button |
| Held | `--shadow-held` 11 16 0 | `--cut-held` | `--rise-held` -5 -8 | Under a finger, or a photo in flight |

- Every light sheet adds `--edge-lit` (1 px light line, top and left). Tiles on paper also add `inset 0 0 0 1px var(--edge-line)`.
- Corners: `--r-sheet` 6, `--r-tile` 4 (buttons too), `--r-print` 2. No pills. Only punched holes and seals are round.
- Slight mistakes: print -0.8deg on phone and -1.5deg on desktop, tag 5deg, pinned things between -2 and 2deg. Tray, tabs and buttons are straight.
- A height change swaps the shadow and moves the thing. Do not animate a shadow on anything over 200 px wide; fade a `::after` that has it.

| Shape | Drawing |
| --- | --- |
| Tag | 40 high, padding 0 16 0 30, `clip-path: polygon(12px 0,100% 0,100% 100%,12px 100%,0 70%,0 30%)`, hole 8 px at 12 px in `--box-print`. `--cut-flat` goes on a wrapper |
| Star seal | 24-point polygon, inner points at 78%, lining colour. While held: a 6-point star inside in `--box-print`, 63% of the size, inner points at 45%. As "Shut": the word, 14 px bold |
| Chosen star | 6-point, 20 px, `--box-print`, 6 px outside the tile's top right |
| Print | Sheet with 12 px margins; window in `--box-wall` with a 56 x 44 dashed line drawing of hills and a sun in `--paper` |
| Place | 2 px dashed `--place-line`, `--r-sheet`; word 20 bold at left 16, top 12; dashed drawing in the middle at 60%: scissors 132 wide (Make), envelope 92 wide (Send), both `aria-hidden` |

## 5. The hero

### 5.1 One thing at a time

| State (`data-state`, `data-photo`) | Loud | Drop | Make | Send |
| --- | --- | --- | --- | --- |
| shut, sample | Tag "Pull to open" | Print, outlined button | Dashed | Dashed |
| pulling | The box | No change | No change | No change |
| open, sample | Print rises, its button fills | **Current** | Dashed | Dashed |
| photo held over | Print, "Let go anywhere" | Held height | Dashed | Dashed |
| working | Scissors on the line | Progress | Dashed | Dashed |
| shut, mine | Tag "Pull to open" | Done | Dashed until opened | Dashed until opened |
| open, mine | "Send it" | Done | Tray | Loud |
| error | The note's button | Note | As before | As before |
| clip being made | The filling strip | Done | Tray gone | Progress |
| clip ready | "Send the clip" (phone), "Save the clip" (desktop) | Done | Tray gone | Card |

### 5.2 Measures

The canvas keeps the shape from `engine.size()`: 0.863 to 1.335 times as high as wide. The empty space around the box is part of the canvas. It is drawn with `ground: false`, and the hero is painted `--table`.

**Phone: under 1200 px.** One column, at most 560 wide and centred from 600 up. The hero is `min-height: 100svh`; its parts follow each other, `strip` at the bottom.

*Layout A, their photo not yet given*

| Part | Left | Top | Size | Layer |
| --- | --- | --- | --- | --- |
| Wordmark | 16 | 14 | auto x 24 | place |
| h1, two lines | 16 | 56 | 358 x 68 | place |
| Stage, canvas contained and centred | 0 | 132 | 390 x 344 (`--stage-h`) | box |
| Opening of the box | 38 | 171 | 313 x 241 | - |
| Ribbon middle | 195 | 448 | about 258 x 36 | - |
| Seal button | centred on `engine.seal()` | | as drawn (62), at least 44 | seal |
| Tag | seal centre + 11 | seal centre + 26 | about 140 x 40 | seal |
| Print | 16 | 486 | 358 x 128 | print |
| Two small lines, centred | 16 | 624 | 358 x 40 | place |
| Snowman, behind the drift | 312 | 684 | 64 wide | snowman |
| Drift | 0 | 720 | 390 x 124, at the bottom | place |
| Strip: three panels, gaps 8, side margins 16 | 16 | 780 | 114 x 56 each, 8 from the bottom + `env(safe-area-inset-bottom)` | bench |

Print inside: 12 margins; window 104 x 104 on the left; button 218 x 52; below it "Use the camera", 44 high, only where `(pointer: coarse)`.
At 844 the gap between the small lines and the drift is the only stretchy space. With 730 visible the stage becomes 290 high and all still fits. Under 690 the hero grows and the page scrolls.

*Layout B, from the moment a photo is accepted until they leave*

| Part | Left | Top | Size |
| --- | --- | --- | --- |
| Head: wordmark; right side Surprise me, Undo (gap 8) | 16 | 0 | 358 x 52, buttons 44 high at top 4 |
| Stage, canvas contained and centred | 0 | 52 | 390 x 424 (`--stage-h-mine`) |
| A 1.3 wide photo: canvas | 0 | 92 | 390 x 344 |
| A 3:4 tall photo: canvas | 36 | 52 | 318 x 424, opening 255 x 340 |
| Bench | 0 | 476 | 390 x 296 (`--bench-h`) |
| Strip, on the same paper as the bench once there is one | 0 | 772 | 390 x 72 |
| Drift, only while there is no tray or card | 0 | 752 | 390 x 92 |

- h1 stays for screen readers but is hidden from view. Layout A to B happens during the photo's flight, so the box never moves while someone pulls it.
- **Scrolling:** nothing in the hero is `position: fixed` and nothing scrolls up and down inside it. Rows of choices scroll sideways only (`overflow-x: auto; touch-action: pan-x pan-y`, no scrollbar, 16 px side padding, last tile cut off by the edge). Canvas: `touch-action: pan-y`, so sideways looks around and up-down scrolls the page. Only the seal has `touch-action: none`.
- Typing on a phone: the message field is the first row in its tab. Do not resize the stage when the keyboard opens.

**Desktop: 1200 px and up.** Grid 280 / rest / 304, side margins 48, widest 1440, centred. Hero `min-height: max(100svh, 860px)`.

| Part | Left | Top | Size |
| --- | --- | --- | --- |
| Wordmark | 48 | 36 | auto x 30 |
| h1, four lines | 48 | 116 | 280 x 200 |
| Print | 48 | 388 | 280 x 284; window 256 x 172, button 256 x 52, line 20 |
| Small lines, left-aligned | 48 | 688 | 280 x 60 |
| Canvas | 344 | 116 | 720 x 635 (up to 1.335 high: contain in 720 x 660) |
| Opening of the box | 415 | 188 | 579 x 445 |
| Tag | seal centre + 30 | seal centre + 45 | 140 x 40 |
| Place A (Make: tray; later the send card) | 1088 | 116 | 304 x 520 |
| Place B (Send) | 1088 | 660 | 304 x 112 |
| Drift | 0 | bottom | full x 84 |
| Snowman, behind the drift | 1000 | 790 | 72 wide |

Narrower than 1440: canvas = `min(720px, 100vw - 712px)`. Shorter: also `(100svh - 180px)`, whichever is smaller. **Nothing moves sideways between states.** There is no strip on desktop; the places do its work.

### 5.3 Every state

"A" and "B" are the phone layouts. If nothing is said for desktop, it uses the same parts at the places above.

| State | Phone | Desktop | What moves |
| --- | --- | --- | --- |
| **Shut** | A. Tag on. Strip: Drop current, others dashed | Places A and B dashed with drawings | The tag swings 5 to 9 to 5deg, twice, after 1.2 s, then every 7 s, 3 times in all |
| **Being pulled** | A or B. Star at the finger, Held height, 62 wide. Tag gone | Star 116 wide | Section 6.1. Resting flakes within 160 px slide 10 px away as the paper passes the rim |
| **Open, sample** | A. "Shut" star 52 x 52, centred on the rim's top right corner, kept 12 from the edge. Print lifted, button filled | Same | The star flies to the corner. The print rises 400 ms after the box is open and gives one 2deg nod |
| **Photo held over the page** | A or B. Whole page takes the drop. In B a print, 358 x 128, lies on the bench for this moment | Print at Held height, turned to 0deg, button reads "Let go anywhere". A 12 px solid `--table-ink` band runs around the window, `pointer-events: none`, layer held | From shut the box lifts its lid to open 0.18; from open it closes to 0.18. Back over 260 ms if they leave. A counter on enter and leave stops flicker |
| **Cutting** | B. Box shut, `line: ''` so there is no ribbon. Dashed line where the ribbon was: 313 wide, middle 316 below the canvas top. Bench: dashed place with side margins 16, and in it, centred: heading 20/26, line 17/25, "Stop" 44 high | Line 579 wide, under the box at the ribbon's height. The words lie where the print was, 280 x 284, same dashed place | Section 6.3. The line behind the scissors disappears, as cut |
| **Ready, shut again** | B. Ribbon and tag return. Bench place holds one line: "It is ready. Pull it open." Strip: Drop done, others dashed | Print shows their photo (memory only) in its window, button "Change photo" | Ribbon lands with the Drop spring. The tag swings as in Shut. **Never open it for them** |
| **Open (theirs), tray** | B. 700 ms after it is open, the tray fills bench and strip area: tabs 48, content 248, strip 72. Strip: Drop available, Make current, "Send it" loud | Tray in place A. "Send it" 304 x 56 at the top of place B, small line under it | Tray in, once. Next time they open the box it is already there |
| **Error** | From sample: B, box shut with the sample. Note fills the bench, 358 x 280, side margins 16, `--paper`, torn top edge (12 zigzag teeth, 6 deep), rotated -0.8deg | Note where the print was, 280 x 284 | Note drops in. Box gives one small shake, 3 swings of 4 px in 300 ms |
| **Error, already had a photo** | Their box and tray stay. Note covers the bench, second button "Keep the one I have" | Note where the print is | Same |
| **Clip being made** | B. Tray slides out. Bench paper: heading, strip of 8 squares (358 x 36, gaps 4), line, "Stop". Strip: Send current, others outlined and disabled | Send card in place A, 304 x 520, squares in one row 272 x 30. Place B: "Keep making", disabled | Each square fills left to right with `--box-out`, real progress. **The box rests, open and still**, so the phone can work |
| **Clip ready** | B. Bench paper, padding 20 16: heading; button 56; two buttons 48 side by side, gap 12; link 44; small line. Strip: Make available, Send current | Same card in place A, stacked: loud 56, quiet 48, quiet 48, link 44, small line. Place B: "Keep making", quiet, 56 | The box plays the clip on the page (`engine.clip(t)`) until touched |

**Strip panels, phone** (56 high, 18 bold)

| Look | When |
| --- | --- |
| Dashed 2 px, no shadow, `aria-disabled`. A tap says "Add a photo first." in `news` | Not yet |
| Solid 2 px line, no fill | Available: Drop opens the file picker, Make goes back to the tray |
| `--paper-3`, flat shadow, `aria-current="step"` | Current |
| `--paper-go`, lifted shadow | Send, once their box has been open |

On snow, lines and words are `--snow-ink`. On paper they are `--paper-ink`.

## 6. Movement

Springs are for the `motion` package. Durations are tokens.

| What | Stiffness | Damping | Mass | Reduced motion |
| --- | --- | --- | --- | --- |
| Pulled: finger down | none, 1 to 1 | - | - | Same |
| Finger jumped more than 24 px in one frame: catch up | 1200 | 70 | 1 | Same |
| Released past the rim: springs open | 22 | 8.4 | 1 | Open drawn at once, canvas fades 120 ms |
| Released before the rim: springs shut | 90 | 16 | 1 | Same, shut |
| "Shut" pressed | 60 | 15 | 1 | Same, shut |
| Star flies to the corner | 180 | 18 | 1 | Appears there, fade 120 ms |
| Lifted, chosen, hover | 500 | 32 | .6 | Shadow and outline only |
| Dropped: print, note, ribbon, card (from -24 px, 3deg) | 320 | 20 | .9 | Fade 120 ms |
| Folded: calendar page, print entering the box | 140 | 19 | 1 | Fade 120 ms |
| Tray in (from 100% below; on desktop from 48 px right plus fade) | 260 | 30 | 1 | Fade 120 ms |
| Tray out | 420 | 42 | 1 | Fade 120 ms |
| Eye: looking around | 120 | 22 | 1 | Eye only moves by drag or keys, no idle sway, no phone tilt |

| Other | Value |
| --- | --- |
| Tab change | New content slides 12 px from the side it lies on and fades, 160 ms. Tabs change at once |
| Press | Down to the table, 90 ms |
| Colour change | Table 500 ms, box at once |
| Idle, box open | The time `t` runs. After 4 s untouched, the eye follows the clip's slow sway at 40% strength |
| Box out of view, page hidden, clip being made | Drawing stops |

`open` never goes over 1. The little bounce is already inside the drawing. With reduced motion, `t` holds at 1 and the canvas is drawn only on change; nothing swings, drifts or shakes.

### 6.1 The pull
1. Press the seal: star goes to Held, box opens to 0.02, tag falls 12 px and fades in 160 ms.
2. `d` = distance pulled in px, any direction. `H` = height of the opening on screen. `p = d / H`.
3. `open = p <= .5 ? .6 * p : .3 + .92 * (p - .5)`, capped at .85.
4. Envelope only, and only for upward pull, so its flap stays at the finger, for `p <= .5`: `f = 1 - 2p; k = acos(f) / 1.74; open = .36 * (.5 - sin(asin(1 - 2k) / 3))`. The two rules differ by .01 at the rim; blend them over 20 px.
5. **Let go at `p >= .5`, or faster than 500 px/s outward: opens.** That is when the finger passes the rim. Otherwise the star returns and the box shuts.
6. A tap (under 8 px) or Enter or Space opens it. A cancelled pointer counts as letting go.
7. The held star is drawn in the page. The engine's own star shrinks away under it.
8. While held, the eye leans to the finger: x and y up to .35.

### 6.2 Looking around
Mouse: eye follows across the hero, -1 to 1. Touch: sideways drag of 160 px is a full turn, springs back to 0. Keys on the focused canvas: arrows move .25, Home centres.

### 6.3 Photo in, scissors
1. The print takes their picture, lifts to Held, flies to the middle of the box, shrinks to 60% of the opening: `--t-fly`. Lid at 0.18. It fades over the last 80 ms as the lid shuts.
2. The scissors' place on the line is real. Only `fetching` has a number. In the other steps they travel to the mark, then snip where they are (blades 0 to 14deg, 360 ms) until the next step.

| Step | Helper already here | First time |
| --- | --- | --- |
| opening | .10 | .02 |
| fetching | - | .02 to .70, by `part` |
| looking | .35 | .75 |
| cutting | .80 | .90 |
| done | 1 | 1 |

Between marks: 400 ms, `--ease-paper`. Reduced motion: scissors jump, no snipping. `scissors` has `aria-valuenow` 0 to 100 and `aria-valuetext` with the words shown.

## 7. The tray

Phone: full width, `--paper`, tabs 48 high with 4 between, content padding 16 (8 at the bottom), rows 12 apart. Desktop: 304 x 520, tabs 44, content 412, padding 16, and a fixed foot: "Undo" 108 x 44 and "Surprise me" 156 x 44, outlined. On a phone those two are in the head. Use one set of buttons and move them with CSS.

| Tab | Row | Phone | Desktop |
| --- | --- | --- | --- |
| **Boxes** | Ready boxes | One row, tiles 140 x 200, scrolls sideways: tiny shut box 124 wide, name 16 bold | 3 across, 85 x 104, name 15 bold |
| **Paper** | Fold | 5 x 64 x 64 | 5 x 48 x 56 |
| | Pattern | 6 x 52 x 52 | 3 across, 48 high |
| | Colour | 8 x 44 x 56, scrolls | 4 across, 48 high |
| **Inside** | Message | Field 48 high, first | Same |
| | Decorations | 2 rows of 64 x 64, scrolls | 5 across, 48 x 48 |
| **Layers** | Sheets | 6 x 52 x 56 | 6 x 40 x 48 (gaps 6; hit area 44 with padding) |
| | Edge, then Wonky apart by 20 | 4 x 56 x 56, then 84 x 56 | Two rows |
| | Depth | 44 high | 44 high |

Desktop shows small bold labels (Fold, Pattern, Colour, Message, Decorations, Sheets, Edge, Depth). Phone has 224 of height to fill, so it shows only three: "Message" above the field, "Sheets of paper" above the sheets (15/20 bold, 4 below), and "Depth" left of the ruler. The rest explain themselves. Every tile's accessible name is its word from `looks`, and desktop also shows it as `title`.

**How each choice looks**

| Choice | Drawing |
| --- | --- |
| Fold | Tiny box, plain paper, current colours, open .34. `engine.blank()`, drawn once per colour |
| Pattern | Flat swatch: `--box-out` with the pattern in `--box-print` at 50%, as on the box |
| Colour | Folded chip, viewBox 44 x 56: all table colour; `M0 56 44 12v44z` outside colour; `M44 12 20 36l24 6z` lining, the turned corner |
| Decoration | One flat cut-out, 40 px, in the set's `bits`: one tree, one lantern, one star and so on, shape taken from `draw.ts`. "Year" is the digits 27 |
| Sheets | That many small sheets stacked, each 4 right and 4 down, number below, 16 bold. "Auto" shows one sheet with a folded corner |
| Depth | Paper ruler: track 12 high in `--paper-2` with a tick every 24 px; thumb is a 28 x 36 folded box side in `--box-out`, 44 hit area. A native range input |
| Edge | 40 px piece of photo-grey paper with that white edge: none, 2 px, 5 px, zigzag |
| Wonky | Two sheets, leaning 5deg when on, straight when off. A toggle with the word beneath |

**States of a choice**

| State | Look |
| --- | --- |
| Resting | `--paper-2`, `--edge-line`, no shadow |
| Hovered (`hover: hover` only) | `--rise-lifted`, `--shadow-lifted` |
| Pressed | Shift 1 1, no shadow, `--paper-3`, 90 ms |
| Chosen, `aria-pressed="true"` | Lifted, 3 px `--paper-ink` line just inside the edge, chosen star |
| Focused | 3 px `--focus` ring, 3 px gap, on top of any other state |
| Disabled | Dashed 2 px outline, no fill, no shadow, words at full strength |

**States of a button**

| Kind | Resting | Hovered | Pressed | Disabled |
| --- | --- | --- | --- | --- |
| Loud | `--go` or `--paper-go`, lifted, no outline | Held shadow, shift -2 -3 | Flat shadow, shift 2 3 | Dashed |
| Quiet, on the table | `--quiet`, flat | Lifted | No shadow, shift 1 1 | Dashed |
| Quiet, on paper | 2 px `--paper-ink` line, no fill | `--paper-2` | `--paper-3` | Dashed |
| Link | Underlined, 4 px off | Underline 2 px | `--paper-3` | - |

Tabs: resting `--paper-3`; hover rises 2 px; current `--paper` and joined to the content; arrow keys move between them. Everything you can press is at least 44 x 44.
The field: `--paper-2`, 2 px `--paper-ink` line below only, 17 px text, at most 48 characters, `dir="auto"`.
Undo is disabled when there is nothing to undo. It steps back up to 20 choices; typing counts as one step.

## 8. Winter on the table

| Thing | Phone | Desktop | Touch | Reduced motion |
| --- | --- | --- | --- | --- |
| Flakes lying still | 5 in A, 1 in B | 8 | A tap turns it 60deg. A mouse passing within 60 px pushes it 14 px, once a second at most | Lie still |
| Flakes drifting down | 4 | 7 | None, `pointer-events: none` | Not shown |
| Drift | 1, bottom of the hero | 1 | - | Same |
| Snowman | 1, head showing (about 44 px) | 1 | A tap: rises 58 px, tips his hat 20deg, waits 2.4 s, sinks | Shown at full height for 2.4 s, no slide |

- **Where they lie.** Phone A (left, top, size): 300 24 20; 352 128 14; 22 462 18; 28 690 20; 200 700 14. Phone B: 120 14 12. Desktop: 380 70 18; 620 40 26; 1010 60 20; 1240 60 24; 90 790 26; 300 820 22; 700 790 14; 1060 790 18. Turned by 17deg times their number.
- **Drifting:** 10 to 16 px, 16 to 26 s from top to bottom, with a 24 px sideways wander, different negative delays. CSS `transform` only, on the wrapper. They lie **under** the canvas, print, tray and text (layer snow), so they never cross a photo. Paused when the hero is out of view, while pulling, and while cutting or filming.
- **When the box springs open** the lying flakes slide 18 px outward, once, then stay.
- No second canvas. One `<symbol>` for the flake, one small SVG for the drift and one for the snowman.
- Snowman is a real button, 64 x 60, named "Snowman". After three taps he keeps his hat off. He is hidden behind the bench in B, and stands full size in the last fold.

**Drawings, ready to use**

```svg
<!-- flake, viewBox -12 -12 24 24, fill --snow, these two paths turned 0, 60 and 120 -->
<path d="M-1.3-11.5h2.6v23h-2.6z"/>
<path d="M0-5.2 4.2-9.4 5.8-7.8 0-2-5.8-7.8-4.2-9.4zM0 5.2 4.2 9.4 5.8 7.8 0 2-5.8 7.8-4.2 9.4z"/>

<!-- drift, viewBox 0 0 1440 120, preserveAspectRatio none; --snow-shade, then --snow -->
<path d="M0 40C180 4 330 22 520 48S900 74 1080 36s280-26 360-6v90H0z"/>
<path d="M0 62C200 22 380 44 600 70s420 14 560-10 220-22 280-10v70H0z"/>

<!-- snowman, viewBox 0 0 80 112: body --snow, right side --snow-shade, scarf --box-out, hat, eyes and buttons --coal, nose --carrot -->
<path d="M40 108c-20 0-32-9-32-25 0-11 6-19 14-23-4-4-6-9-6-14 0-13 10-22 24-22s24 9 24 22c0 5-2 10-6 14 8 4 14 12 14 23 0 16-12 25-32 25z"/>
<path d="M58 60c8 4 14 12 14 23 0 16-12 25-32 25-6 0-11-1-15-2 22 0 36-9 36-25 0-8-3-14-8-19z"/>
<path d="M18 57c14 7 30 7 44 0l3 8c-5 3-10 4-15 5l4 18-10 2-3-19c-9 0-18-2-26-6z"/>
<path d="M24 23 22 5l33-3 2 18 9-1 1 6-53 5-1-6z"/>
<circle cx="33" cy="42" r="3"/><circle cx="49" cy="41" r="3"/><circle cx="40" cy="79" r="3"/><circle cx="40" cy="91" r="3"/>
<path d="M40 46 60 51 40 53z"/>

<!-- scissors on the line, 44 x 36, stroke 3: two handles, two blades; turn the blades for a snip -->
<circle cx="8" cy="10" r="5"/><circle cx="8" cy="26" r="5"/><path d="M12 13 36 25M12 23 36 11"/>

<!-- Make place, viewBox 0 0 120 120, stroke 2.5, dashes 6 5 -->
<circle cx="34" cy="92" r="16"/><circle cx="86" cy="92" r="16"/><path d="M42 78 74 10c6 10 5 20 1 28L50 84M78 78 46 10c-6 10-5 20-1 28l25 46"/>
<!-- Send place, viewBox 0 0 92 60 -->
<path d="M2 2h88v56H2zM2 2l44 32L90 2"/>
```

## 9. Below the hero

The table runs on. Sections are `--section-y` apart, h2 on the left (never centred), at most one sentence each. Content is 1344 wide on desktop. Sections arrive already in place: no fade-in on scroll.

| Section | Words | Phone | Desktop |
| --- | --- | --- | --- |
| **Shelf** `shelf` | h2 "Pick a box" | Row that scrolls sideways, boxes 200 wide with 16 between; under them one paper shelf 12 high in `--paper`, lifted | 2 shelves of 4, boxes 264 wide with 48 between. The 8th place is a kraft box, "Surprise me" |
| **How** `how` | h2 "Drop, make, send" | 3 cards stacked, 358 x 132: drawing 132 left, words right | 3 cards 432 x 400: drawing 432 x 280 above |
| **Corkboard** `corkboard` | h2 "On the board" | `data-hue="kraft"` board, full width, padding 24 16; 2 prints across, 171 wide | Board 1344 x 460; 4 prints 280 wide, turned -2, 1, -1, 2deg, 11 px pins in `--bit-1` to `--bit-4` |
| **Countdown** `countdown` | See 9.2 | Calendar 200 x 240 centred, line below | Calendar 280 x 336 at the left edge, line beside it at 32 |
| **Privacy** `privacy` | See 9.3 | h2 size, at most 5 lines | h2 size, at most 880 wide, print outline 120 x 96 at its left |
| **Last fold** `last-fold` | Button "Make yours" | Shut box 300 wide, loud button 56, snowman full size at its right foot, drift, footer | Shut box 480 wide, same |

### 9.1 Shelf boxes
Draw with `engine.blank()`, once, shut, no ribbon; name below, 20 bold. Hover, focus or first touch-down: open to .22 with the Lifted spring and draw only then. Click: the style goes on, the page scrolls to the hero (600 ms; at once with reduced motion), the photo stays. The box is then shut, ready to pull.

| Name | Fold | Paper | Colour | Inside | Ribbon |
| --- | --- | --- | --- | --- | --- |
| Winter, New Year, Christmas, Origami | as in `looks.ready` | | | | |
| Birthday (new) | fan | stripes | cobalt | confetti, lanterns | Happy Birthday |
| Love letter (new) | envelope | plain | rose | stars, tulips | I miss you |
| Moonlight (new) | lotus | plain | plum | stars, clouds | Good night |

### 9.2 How, board, calendar
- **Cards.** Drop: a print half-way into a box at open .18. Make: the same box in three colours, one behind the other. Send: the open box with the clip's 8 squares below. All drawn once with the house sample.

| Card | Title | Line |
| --- | --- | --- |
| 1 | Drop | A photo of someone you love. |
| 2 | Make | Pick the paper, the snow, the words. |
| 3 | Send | It becomes an 8-second clip. |

- **Board.** Three of our sample boxes, one label "Made by us". The fourth is an empty dashed print: "Yours could go here", button "Post yours on X". Under it: "Attach your clip, then tag #shoebox." Post text: "I put a photo in a little paper box. #shoebox". Real posts and a real count come only from `social.ts`; when it is empty nothing else shows and no space is left for it.
- **Calendar.** Tear-off block, `--paper`, red-letter band 48 high in `--box-out` with two punched holes, number in `--font-cut` at 96 (phone) or 144 px. Visitor's own midnight. Yesterday's page turns up at the corner on hover.

| When | Number | Band | Line beside it |
| --- | --- | --- | --- |
| Up to 30 December | Days left | "days" | "until New Year. One photo is enough." |
| 31 December | 1 | "day" | "Tonight. There is still time to send one." |
| 1 to 7 January | 1 | "January" | "Happy New Year." |
| Later | Section gone | | |

The day changes with one page tearing off: turns -8deg and falls 160 px, once, when it comes into view. No ticking seconds.

### 9.3 Privacy, last fold, footer
- Privacy: "After your first box, turn off your internet and make another. It still works, because your photo never goes anywhere." Only when the privacy test passes.
- Footer, 15 px, `--snow-ink` on snow, 24 padding: "Photos: Getty Open Content; Rachel Michetti (CC0)." and "Licences", a link. Credit the photos as `public/samples` says.

## 10. Words

| Where | Words |
| --- | --- |
| Wordmark, h1 | "Shoebox"; "Someone you love, in a little paper box" |
| Tag; seal name | "Pull to open"; "Pull to open", or "Close the box" when open |
| Star when open, to see | "Shut" |
| Print | "Drop in your photo"; touch: "Use the camera"; desktop line: "or paste it, or click to choose"; held over: "Let go anywhere"; later: "Change photo" |
| Under the print | "Your photo stays on this device." Then, only while `helperReady()` is false: "The first time, we fetch the scissors (41 MB)." Keep "41 MB" on one line |
| Strip, places | "Drop", "Make", "Send"; "Send it" once ready |
| Working: opening | "Opening your photo" |
| Working: fetching | "Fetching the scissors"; "19 of 41 MB. Only this once." |
| Working: looking | "Looking at who is near and who is far" |
| Working: cutting | "Cutting along the edges" |
| Stop a job | "Stop" |
| Ready | "It is ready. Pull it open." |
| Tray | "Boxes", "Paper", "Inside", "Layers"; "Undo", "Surprise me"; field label "Message", hint "Write on the ribbon"; "Auto"; "Wonky" |
| Sheets fewer than asked | "This photo makes 2 sheets." (the real number) |
| Send, desktop line | "An 8-second clip, made here." |
| Clip being made | "Folding your clip"; "3 of 8 seconds. Keep this page open." |
| Clip ready | "Your clip is ready"; "Send the clip"; "Save the clip"; "Save a picture" |
| Third way | "Make one like mine"; "Copies a link to the style. Never your photo."; then "Link copied" for 2 s |
| Opened from such a link | Small paper tag above the print: "A friend picked this paper. Add your own photo." |
| After saving | "Saved. Look in your downloads." |
| WebM only | "This browser makes WebM clips. WhatsApp may refuse them. The picture always works." |
| Cannot make clips | Heading "No clips in this browser". Line "Save the picture, or open this page in Chrome." The picture button becomes the loud one |
| Back to the tray, desktop | "Keep making" |

**When something goes wrong** (`photo-problem`; heading 20 bold in `--trouble`, line in `--paper-ink`, one loud button)

| Case | Heading | Line | Button |
| --- | --- | --- | --- |
| HEIC | "This is an iPhone photo file" | "Our scissors cannot cut HEIC. Save it as a JPEG, or take a screenshot of it." | "Choose another photo" |
| Not a picture, broken, too big | "That one will not cut" | "Try a JPEG, PNG or WebP photo." | "Choose another photo" |
| `helper-download` | "The scissors did not arrive" | "Check your internet, then try again. Your photo is still here." | "Try again" |
| `recording` | "The clip did not finish" | "Keep this page open while it folds. Your box is safe." | "Try again" and "Save a picture" |
| `unknown` | "Something tore" | "It was us, not your photo." | "Try again" |
| `cancelled` | Nothing is shown | | |

Second, quiet button on photo errors: "Never mind" (or "Keep the one I have").

**Send rules.** Pressing "Send it" starts the clip at once. On a touch device that can share files, "Send the clip" is loud and "Save the clip" quiet. Elsewhere "Save the clip" is loud and sharing is left out unless it works. The picture is always there. The style link keeps the style after `#`, so it is never sent to a server; no message, no photo.

## 11. For everyone
- Order of focus: seal, print, camera, head buttons, tabs, tray, send, then the sections. The snowman comes last in the hero. When the tray first comes in, focus stays put and `news` says "Your box is open. Change the paper below, or send it."
- Chosen, current and error are never shown by colour alone.
- Zoomed text at 200%: the bench grows, the page scrolls, nothing is cut off.
- With forced colours: drop shadows and stars, keep outlines.

## 12. Build order

| Step | Build | Good enough to go on when |
| --- | --- | --- |
| 1 | Table, colours, fonts, canvas in layouts A and desktop | It matches 5.2 within 4 px |
| 2 | Pull, star, springs, tap, keys | It is fun three times in a row on a phone |
| 3 | Print, drop, scissors, ready, errors | Someone does it without help |
| 4 | Tray and strip | Every choice shows on the box in one frame |
| 5 | Send | A clip lands in a chat |
| 6 | Snow: drift and lying flakes, then snowman, then drifting ones | Pulling is as smooth as before |
| 7 | Sections in page order | - |

**If the box suffers, leave out in this order:** drifting flakes; flakes that move aside; idle sway; tiny live boxes in tiles (use one picture); the box lifting its lid under a held photo. **Never leave out:** star following the finger, them opening their own box, the dashed places, focus rings.
