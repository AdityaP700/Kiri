# 1: art-director to landing-builder
Status: ready

## What you are getting
The whole look of the page: one design to build from, and the tokens it uses. A winter craft table where Drop, Make and Send each have a dashed place that fills with real paper.

## Files
- `docs/design/DESIGN.md`: layouts for every state at 390 and 1440, movement, the tray, snow, sections, all words, build order.
- `src/styles/tokens.css`: every value, for all eight colour sets.
- `.tmp/m-sheet.png` (phone: open, cutting, tray, clip ready), `.tmp/m-shut-390-holly.png`, `.tmp/m-shut-1440-holly.png`, `.tmp/m-make-1440-holly.png`, `.tmp/m-sheet2.png` (other colours): mock-ups drawn with the real box code. Not in git.
- `.tmp/mock.html`, `.tmp/ad-shot.mjs`: how they were made. For looking only; do not copy the code.
- `.tmp/ad-contrast.mjs`: contrast check. Run it again if you touch a colour.

## How to use it
```css
/* src/app/globals.css */
@import "tailwindcss";
@import "../styles/tokens.css";
body { background: var(--table); color: var(--table-ink); font: 400 var(--text-body)/var(--lead-body) var(--font-hand); }
```
```tsx
document.documentElement.dataset.hue = design.hue;   // the whole table follows
<div className="on-paper" />                          // on the tray, cards, prints: ink and focus ring
<div data-hue="rose" />                               // one shelf box in its own colours
```
Start with DESIGN.md 5.2, then 6.1. Build in the order of section 12.

## Decisions, and why
- **Words win over mock-ups.** The pictures differ from DESIGN.md in small ways: places you may already go to have a solid line, not a dashed one; the desktop print shows their photo once there is one; the snowman is missing inside the box because the reference has none.
- **First box is `winter` in `looks.ready`** (fortune fold): the wave-print corners are what the user liked.
- **The star is drawn by the page while held.** Only the envelope moves its seal with the flap; with a star in the hand, every fold feels pulled.
- **Nothing in the hero is fixed, nothing scrolls up and down inside it.** That is what keeps page scrolling alive with the tray up. The tray's rows scroll sideways only.
- **Desktop starts at 1200 px.** Below that the box would get too small between two columns.
- **The box rests while the clip is made,** so a phone has its power for the clip.
- **"Shut" on the star** is short to fit; its accessible name stays "Close the box".

## Checked
- Contrast, by script: 13 pairs in 8 sets, 0 fail. Lowest text pair 4.9.
- `tokens.css` goes through lightningcss without a warning, and every token named in DESIGN.md or used in the file is defined.
- Mock-ups looked at in headless Chrome: phone shut, open, cutting, tray and clip ready; desktop shut and tray; tray in Sky and Marigold, shut in Plum. Text fits with Averia Sans Libre.
- `npm view @fontsource/averia-sans-libre`: 5.3.1, OFL-1.1.

## Not done, or not sure
- No references were seen; design-scout was blocked.
- Not drawn, only measured: photo held over, error, clip being made, the Boxes, Inside and Layers tabs, all desktop states but two, and every section below the hero.
- Spring values were chosen by calculation, not felt. Expect to tune "Released past the rim" and the 0.5 rim point on a real phone. Tell me what you change.
- Very long messages, 3:4 photos and 200% text were not looked at.

## What I need from you
- A screen recording of the pull at both widths after step 2, before you go on, and again after step 3.
- From the lead: install `@fontsource/averia-sans-libre` and host latin 400 and 700 in `/fonts/`.
- From the lead, wanted but not blocking: an optional `seal?: boolean` in `View`, so the engine can leave its star out while the page draws the held one. Without it, the engine's star shrinks away under the finger.
- From the lead: three more entries in `looks.ready` (Birthday, Love letter, Moonlight; values in DESIGN.md 9.1).
