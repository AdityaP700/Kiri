# What changed

Newest first. Written for the person who owns Shoebox, not for programmers.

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
