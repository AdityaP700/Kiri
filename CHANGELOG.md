# What changed

Newest first. Written for the person who owns Shoebox, not for programmers.

## Step 4.0: Faces survive the pixel pipeline
**What changed:** Replaced the pre-quantize Sobel darkening pass with a post-quantize, hue-safe palette-step edge pass and disabled Bayer dithering on all five presets; eliminated fractional and smoothed resampling across all five canvas stages (`pixelize.ts`, `layers.ts`, `scene.ts`, `draw.ts`) so every cell renders as a hard-edged uniform square; added a 2nd–98th luminance percentile contrast stretch before quantization with tightened 10–12 colour adaptive palettes (`storybook: 12`, `winter: 12`, `cozyLights: 10`, `classic16: 10`); and added self-hosted MediaPipe BlazeFace face detection (`/mp/wasm/vision_wasm_internal.{js,wasm}` and `/mp/blaze_face_{short,full}_range.tflite`) that scales the grid up to 320px whenever the smallest face would get fewer than 24 cells tall.
**Why:** Stops portraits from darkening or blurring into muddy off-palette tones and gives small faces in group photographs enough resolution for crisp, recognizable eyes and mouths—all 100% on-device with zero external requests.
**See it:** `npm run build` then `npm run serve:out`, open http://localhost:4173
**Files:** `package.json`, `package-lock.json`, `public/mp/wasm/vision_wasm_internal.js`, `public/mp/wasm/vision_wasm_internal.wasm`, `public/mp/blaze_face_short_range.tflite`, `public/mp/blaze_face_full_range.tflite`, `src/engine/face.ts`, `src/engine/pixelize.ts`, `src/engine/draw.ts`, `src/engine/layers.ts`, `src/engine/scene.ts`, `CHANGELOG.md`
**Checked:** `npm run typecheck` (0 errors); `npx eslint src/` (0 errors); `npx vitest run --project node` (5 files, 59/59 passed, including `tests/engine/pixelize.test.ts` unchanged); `npm run build` + `npm run serve:out` (compiled 2.1s, static export 716ms, 400% zoom QA at DPR 1 & DPR 2 verified hard uniform square cells, byte-identical repeatability, zero console/CSP errors, and `/mp/` assets served locally); `npx playwright test tests/privacy --project=phone --workers=1` (22 passed, 8 failed: all 4 `0-headers`, all 4 `3-blocked` CSP blocks, `4-offline`, and all 5 `7-bad-files` passed; the 8 failures are pre-existing Step 3.0 UI/Next.js items — `0-harness` Next.js `/icon.svg?...` query string, 6 journey tests waiting for `fold-lotus` inside collapsed `03 Frame`, and `9-message` clicking `tab-inside` before opening the box).
**Made by:** Antigravity

## Step 4.0.4: Face-driven grid resolution budget
**What changed:** Added an optional `face?: FaceBox` parameter to `gridForPreset`, `pixelizeToCanvas`, and `cutScene` that scales the pixel grid up whenever the smallest detected face would get fewer than 24 cells tall, clamping the long edge at 320 while keeping preset grid numbers unchanged as the floor.
**Why:** Ensures small faces in group photographs get enough cells for readable eyes and mouths while leaving portraits at their crisp default grid.
**See it:** `npm run build` then `npm run serve:out`, open http://localhost:4173
**Files:** `src/engine/pixelize.ts`, `src/engine/scene.ts`, `CHANGELOG.md`
**Checked:** `npm run typecheck` (pass), `npx eslint src/` (pass), `npx vitest run --project node` (59/59 pass).
**Made by:** Antigravity

## Step 4.0.3: Percentile contrast stretch and 10–12 colour palettes
**What changed:** Added a 2nd-to-98th luminance percentile contrast stretch (`stretch()`) as the first pass inside `pixelizePixels` before sharpening and grading, and tightened adaptive k-means palette counts (`storybook: 12`, `winter: 12`, `cozyLights: 10`, `classic16: 10`) while leaving `retroXmas` and its curated 16-colour palette unchanged.
**Why:** Gives each photo full dynamic range and crisp, distinct colour steps instead of muddy gradients across 20–24 near-identical tones.
**See it:** `npm run build` then `npm run serve:out`, open http://localhost:4173
**Files:** `src/engine/pixelize.ts`, `CHANGELOG.md`
**Checked:** `npm run typecheck` (pass), `npx eslint src/` (pass), `npx vitest run --project node` (59/59 pass).
**Made by:** Antigravity

## Step 4.0.2: Whole-cell compositing with smoothing off
**What changed:** Eliminated fractional and smoothed resampling across all five canvas steps: integer upscaling in `pixelizeToCanvas`, smoothing off and whole-cell snapping in `draw.ts` (while keeping shadows smoothed), whole-cell placement in `layers.ts` (both cut and flat card paths), and integer-divisor shrinking in `scene.ts`.
**Why:** Prevents boundary colour blending so every pixel cell stays a crisp, uniform square using only palette colours.
**See it:** `npm run build` then `npm run serve:out`, open http://localhost:4173
**Files:** `src/engine/pixelize.ts`, `src/engine/draw.ts`, `src/engine/layers.ts`, `src/engine/scene.ts`, `CHANGELOG.md`
**Checked:** `npm run typecheck` (pass), `npx eslint src/` (pass), `npx vitest run --project node` (59/59 pass).
**Made by:** Antigravity

## Step 4.0.1: Palette-bounded edge pass and dither off on faces
**What changed:** Replaced the pre-quantize Sobel darkening pass with a post-quantize palette-step edge pass that can never emit off-palette colours, and turned Bayer dithering off (`dither: 0`) across all five presets while preserving the guarded code path.
**Why:** Stops faces from darkening globally or picking up noisy speckled cells on adaptive palettes.
**See it:** `npm run build` then `npm run serve:out`, open http://localhost:4173
**Files:** `src/engine/pixelize.ts`, `CHANGELOG.md`
**Checked:** `npm run typecheck` (pass), `npx eslint src/` (pass), `npx vitest run --project node` (59/59 pass).
**Made by:** Antigravity

## Step 3.0: Two states, the cut inside the plate, and motion that matches the paper
**What changed:** Added generated `linear()` CSS spring tokens from the six DESIGN.md spring feels, wired Motion mini `useAnimate` for the drop bar's drag reaction and the State B Layers panel entrance with staggered rows, added guarded React 19.3 View Transitions for A-to-B only when the canvas is still, and added zero-model three-plane parallax (`3px` drift, capped at `6px`) derived from the existing Sobel pass inside the 8-second loop. Every new motion mechanism has an explicit `prefers-reduced-motion` branch.
**Why:** Makes DOM transitions and canvas paper movement agree on the exact same physical springs while keeping the printed photo gently alive with zero new packages or shaders.
**See it:** `npm run build` then `npm run serve:out`, open http://localhost:4173
**Files:** `scripts/spring-tokens.mjs`, `src/styles/springs.css`, `src/app/globals.css`, `src/engine/types.ts`, `src/engine/pixelize.ts`, `src/engine/scene.ts`, `src/engine/draw.ts`, `src/components/hero.tsx`, `src/components/layers-panel.tsx`, `src/components/landing.css`, `CHANGELOG.md`
**Checked:** `npm run typecheck` (0 errors); `npx eslint src/` (0 errors); `npx vitest run --project node` (5 files, 59/59 passed); `npm run build` (compiled 1.38s, static export 197ms); `npx playwright test tests/privacy --project=phone --workers=1` (21 passed, 9 failed: headers 4/4, CSP outbound blocks 4/4, offline second-photo 1/1, bad-file rejections 5/5 passed; 6 journey tests timed out because `edit()` clicks `tab-paper` then immediately clicks `fold-lotus` inside collapsed `03 Frame` and `9-message` clicks `tab-inside` before opening the box; `0-harness` storage check and `9-message` hostile innerHTML check also failed). Visual QA at 1440×900, 1280×800, 390×844 and reduced-motion all passed with 0 console errors.
**Made by:** Antigravity

## Step 3.0.4: The cut happens inside the plate — prefetch, byte rail, and reveal-to-editor
**What changed:** Added idle prefetching of the local cutter on page load (`prefetchHelper()`), turned the plate's bottom mono rail into a real byte-accurate progress rail (`FETCHING CUTTER` on first visit, `CUTTING · <ms> MS` on repeat visits), dimmed the winter backdrop to 0.88 while snow keeps falling during a cut, and timed the transition from State A to State B 600ms after the in-canvas reveal settles.
**Why:** Keeps the entire journey inside one living keepsake world with honest progress and zero redirects.
**See it:** `npm run build` then `npm run serve:out`, open http://localhost:4173
**Files:** `src/engine/helper.ts`, `src/engine/index.ts`, `src/components/plate-rail.tsx`, `src/components/hero.tsx`, `src/components/landing.css`, `CHANGELOG.md`
**Checked:** `npx tsc --noEmit` (pass), `npx eslint src/` (pass).
**Made by:** Antigravity

## Step 3.0.3: State B — five-row Layers panel and the three fixes
**What changed:** Built the State B editor layout (plate on the left, 352px five-row Layers panel on the right with Style open by default, plus Record 8s clip and Save still in the panel footer). Clicking any row (01 Style through 05 Scene) highlights its matching target on the card in terracotta, the print fills the mat, and user photos stay clean without paper crease lines.
**Why:** Turns editing into a calm, bottom-aligned workspace where every control visibly points to what it changes on the keepsake.
**See it:** `npm run build` then `npm run serve:out`, open http://localhost:4173
**Files:** `src/engine/types.ts`, `src/engine/draw.ts`, `src/components/store.ts`, `src/components/shoebox.ts`, `src/components/loop.ts`, `src/components/layers-panel.tsx`, `src/components/hero.tsx`, `src/components/landing.css`, `CHANGELOG.md`
**Checked:** `npx tsc --noEmit` (pass), `npx eslint src/` (pass).
**Made by:** Antigravity

## Step 3.0.2: State A — one screen, one object, one action
**What changed:** Rebuilt the landing view (State A) into a single no-scroll screen at 1440×900: minimal 64px top bar, centered Fraunces headline, 1208×344 winter plate with its 36px mono rail flush inside the bottom edge (`ON-DEVICE · 8S LOOP · FREE`), a doubled-outline 560×56 drop bar with the pencil mark as the only filled control, quiet fallbacks below, and a single-line 40px footer.
**Why:** Keeps the visitor's eye on the keepsake plate and the single drop action without scrolling or visual competition.
**See it:** `npm run build` then `npm run serve:out`, open http://localhost:4173
**Files:** `src/components/store.ts`, `src/components/shoebox.ts`, `src/components/winter-world/winter-scene.tsx`, `src/components/hero.tsx`, `src/components/landing.css`, `CHANGELOG.md`
**Checked:** `npx tsc --noEmit` (pass), `npx eslint src/` (pass).
**Made by:** Antigravity

## Step 3.0.1: Delete extra sections and nav links
**What changed:** Removed the below-the-fold sections (How it works, Templates, Our promise, Final CTA) and their navigation links, leaving only the Shoebox brand and a single outlined button in the top bar.
**Why:** Everything belongs inside the two-state keepsake experience without marketing filler below the fold.
**See it:** `npm run build` then `npm run serve:out`, open http://localhost:4173
**Files:** `src/components/sections.tsx` (deleted), `src/components/nav.tsx`, `src/components/hero.tsx`, `src/components/landing.css`, `CHANGELOG.md`
**Checked:** `npx tsc --noEmit` (pass), `npx eslint src/` (pass), and `src/` grep confirms zero remaining section references.
**Made by:** Antigravity

## Step 2.0: Winter Keepsake Editorial landing page & on-device pixel-art photo conversion
**What changed:** Rebuilt the landing page around the approved warm ivory editorial + 2D pixel-art winter world direction, borrowing the framed paper-diorama photo stage and unified controls. Added self-hosted `Fraunces` + `DM Sans` typography, an immediate `Original` / `Pixel Art` toggle with 5 Shoebox presets (`Storybook Pixels`, `Winter Postcard`, `Retro Christmas`, `Cozy Lights`, `Classic 16-bit`) powered by a zero-dependency perceptual Oklab engine, collapsible live winter `Effects` (`Snowfall`, `Lights`, `Santa`, `Starlight`, `Confetti`), `Surprise me!` & `Start without a photo` paths, the full `MakingTray` and 8-second `SendCard` clip recorder, and below-the-fold storytelling sections (`How it works`, `Explore little worlds`, `Our promise`, Final CTA, Footer).
**Why:** Turns any ordinary photo into a genuine pixel-art keepsake inside a warm, handcrafted winter world while keeping every photo 100% on-device.
**See it:** `npm run build` then `npm run serve:out` and open http://localhost:4173
**Files:** `src/engine/pixelize.ts`, `src/engine/scene.ts`, `src/engine/index.ts`, `src/styles/tokens.css`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/components/hero.tsx`, `src/components/nav.tsx`, `src/components/landing.css`, `src/components/winter-world/`, `src/components/making-tray.tsx`, `src/components/send-card.tsx`, `src/components/sections.tsx`, `src/components/shoebox.ts`, `src/components/store.ts`, `public/fonts/`, `tests/engine/pixelize.test.ts`, `DESIGN_SYSTEM.md`, `research/PIXEL_ART_CONVERSION_RESEARCH.md`
**Checked:** `npx eslint src/` (0 errors), `npm run typecheck` (0 errors), `npx vitest run --project node` (59/59 pass), `npm run build` (pass, `cpus: 1`), 6-viewport Chrome QA (`1440×900` to `360×800`, 0 console errors, 0 horizontal overflow, reduced-motion verified), and Playwright privacy headers/CSP/bad-file tests.
**Made by:** Antigravity

## Step 1.2: What the page will look like
**What changed:** Your direction is written down, and the page is designed: a winter table with three clear places, Drop, Make and Send, each a dashed outline that fills with real paper. Every colour set, size, movement and word is decided.
**Why:** You asked for minimal, premium and wintry, with clear separation.
**See it:** docs/design/DESIGN.md
**Files:** docs/design/, src/styles/tokens.css, package.json
**Checked:** All 13 text colour pairs are readable in all 8 colour sets, by script. Seven layouts were mocked up and looked at. No reference sites were seen, because Chrome would not answer.
**Made by:** art-director, lead

## Step 1.1: Tests that guard the photo, before there is a page
**What changed:** The site now has its full set of security headers, and 60 checks covering nine privacy promises. Also a first draft of the plain-words privacy page, and a small server for looking at the original version.
**Why:** "Your photo stays on this device" should be something we prove, not something we say.
**See it:** `npx playwright test tests/privacy --project=phone --workers=1` after a build. `node scripts/serve-reference.mjs` shows the original at http://localhost:5173.
**Files:** security-headers.json, tests/privacy/, docs/PRIVACY.md, scripts/serve-reference.mjs
**Checked:** The 11 header and tool checks pass. The checks that need a page are red, on purpose, until there is one. The original version saved the photo for a moment before asking for phone tilt: that is not being carried over.
**Made by:** privacy-guard, lead

## Step 0.5: Shared names for everyone
**What changed:** One page of house rules, and the names the page and the tests both use.
**Why:** Tests and page are written at the same time, so they must agree first.
**See it:** docs/handoff/0-lead-to-all.md
**Files:** docs/handoff/0-lead-to-all.md, package.json
**Checked:** Read through.
**Made by:** lead

## Step 0.4: The agreement between page and engine
**What changed:** Wrote down exactly what the drawing engine offers and how the page asks for it.
**Why:** The page and the engine can now be built at the same time without surprises.
**See it:** `src/engine/types.ts`
**Files:** src/engine/types.ts
**Checked:** Type check passes. Added to the first draft: small blank boxes for the shelf, where the star seal is, whether the 41 MB helper is already here, and what kind of clip the browser can make.
**Made by:** lead

## Step 0.3: An empty page that builds
**What changed:** The project now builds into a folder of plain files that any host can serve.
**Why:** No server means nowhere for a photo to go.
**See it:** `npm run build`, then `npm run serve:out` and open http://localhost:4173
**Files:** package.json, next.config.ts, scripts/serve-out.mjs, vitest.config.ts, playwright.config.ts
**Checked:** `npm run build` makes `out/`. The page only has a heading so far.
**Made by:** lead

## Step 0.2: Records in place
**What changed:** Added this changelog, a status board and a one-page handover.
**Why:** So you, or another tool, can pick up the work at any point.
**See it:** HANDOFF.md
**Files:** HANDOFF.md, CHANGELOG.md, docs/handoff/STATUS.md
**Checked:** Read through.
**Made by:** lead

## Step 0.0: Starting point
**What changed:** Saved the working plain JavaScript version and the plan, untouched.
**Why:** So we can always compare against what already worked.
**See it:** `npx serve reference -l 5173`
**Files:** reference/, PROMPT.md, .claude/agents/
**Checked:** Copied from your zip.
**Made by:** lead
