# What changed

Newest first. Written for the person who owns Shoebox, not for programmers.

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
