# 0: lead to all
Status: ready

## What you are getting
The house rules and the shared names that let the page, the engine and the tests be written at the same time.

## Files
- `PROMPT.md`: the full plan. Your own definition is `.claude/agents/<you>.md`.
- `src/engine/types.ts`: the contract. Only the lead edits it.
- `vitest.config.ts`: `*.test.ts` runs in Node, `*.browser.test.ts` runs in real headless Chrome through Vite (so it may import TypeScript and `/reference/*.js` side by side).
- `playwright.config.ts`: `tests/privacy/**/*.spec.ts` and `tests/e2e/**/*.spec.ts` run against the exported site, as projects `phone` and `desktop`.
- `scripts/serve-out.mjs`: serves `out/` with the headers in `security-headers.json` (shape: `{ "headers": { "Name": "value" } }`).

## How to use it
Engine: `import { engine, looks } from '@/engine'` (`src/engine/index.ts`), typed as `Engine` and `Looks`.

One test file at a time, never the whole suite while others work:
`npx vitest run --project browser tests/engine/draw.browser.test.ts`

**Names in the page.** Tests find things only through these, so builders must provide them:

| Where | Name |
| --- | --- |
| `<main>` | `data-testid="shoebox"`, `data-state="shut | pulling | open | working | error"`, `data-photo="sample | mine"` |
| The box canvas | `data-testid="box"` |
| Star seal, a real button | `data-testid="seal"`, name "Pull to open" (or "Close the box" when open) |
| Photo file input | `data-testid="photo-input"` |
| Camera file input | `data-testid="camera-input"` |
| Cutting progress | `data-testid="scissors"`, `role="progressbar"` |
| Kind error message | `data-testid="photo-problem"`, `role="alert"` |
| Screen reader news | `data-testid="news"`, `role="status"` |
| Making tray | `data-testid="tray"`, tabs `data-testid="tab-boxes | tab-paper | tab-inside | tab-layers"` with `role="tab"` |
| A choice | `data-testid="fold-lotus"`, `paper-dots`, `hue-sky`, `inside-snow`, `edge-torn`, `count-3`, `box-<ready id>`, `deep`, `wonky` with `aria-pressed` |
| Message | `data-testid="message"` |
| Undo, Surprise me | `data-testid="undo"`, `data-testid="surprise"` |
| Send it, then the result | `data-testid="send"`, `data-testid="clip-progress"`, `data-testid="clip-save"` (a link with `download`), `data-testid="clip-share"` |
| Sections | `data-testid="shelf"`, `"how"`, `"corkboard"`, `"countdown"`, `"privacy"`, `"last-fold"` |

**Storage.** `localStorage` holds exactly one key, `shoebox-design`: the JSON of a `Design`. Cache Storage holds one cache, `shoebox-helper-1`, with only the helper files. Nothing else anywhere.

## Decisions, and why
- One canvas-drawn box, DOM for everything else: the drawing already works and is fast.
- `Lilita One` stays the lettering on the box because the reference is drawn with it. It is hosted with us at `/fonts/lilita-one.woff2` (from `@fontsource/lilita-one`, OFL).
- The engine draws scaled to whatever canvas width it is given, so slow phones can draw smaller.
- The maker's mark comes from one setting and is hidden until there is a real address.

## Checked
`npm run build`, `npx tsc --noEmit`, `npm run lint` and `npx vitest run` pass on the empty project.

## Not done, or not sure
This laptop is short of memory (often under 1 GB free) and other projects run on it. Run one heavy command at a time, keep scripts to about a minute, always give commands `</dev/null` or a file so none waits for typing, and never stop a process you did not start.

## What I need from you
- Write only where your definition allows. Ask for anything else in your handoff.
- No git, no package installs, no `next build`, no `next dev`: ask the lead. Do not start other agents.
- End with a handoff file in this shape and a reply of at most 10 lines.
