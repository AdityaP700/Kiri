# Shoebox: where things stand

Shoebox turns a photograph into a pixel-art pop-up paper keepsake inside an interactive winter world. One static landing page, zero server, zero external network requests.

## Run it
- `npm install`, then `npm run dev` and open http://localhost:3000
- Production static export: `npm run build`, then `npm run serve:out` (http://localhost:4173, with full `security-headers.json` CSP headers)
- Checks: `npm run typecheck`, `npx eslint src/`, `npx vitest run --project node`, and `npm run test:browser` after a build
- Original reference: `npx serve reference -l 5173` (untouched)

## Works now
- **Landing page:** Direction 1 (*Winter Keepsake Editorial*) with framed paper-diorama stage, self-hosted `Fraunces` + `DM Sans`, living 2D pixel-art winter panorama (all decorative loops 8s, auto-paused off-screen/hidden, full `prefers-reduced-motion` support).
- **On-device pixel-art photo conversion (`src/engine/pixelize.ts`):** Zero-dependency Oklab perceptual pipeline with immediate `Original` / `Pixel Art` toggle + 5 presets (`Storybook Pixels` default, `Winter Postcard`, `Retro Christmas`, `Cozy Lights`, `Classic 16-bit`), non-destructively reading from the original in-memory photo.
- **Full creation & clip flow:** Drag-and-drop / file picker / camera upload, `Surprise me!` (bundled samples), `Start without a photo`, collapsible live `Effects` (`Snowfall`, `Lights`, `Santa`, `Starlight`, `Confetti`), `MakingTray` (`Boxes`, `Paper`, `Inside`, `Layers`, `Message`, `Undo`, `Surprise me`), and 8-second local MP4/WebM `SendCard`.
- **Below-the-fold sections:** `How it works` (`DROP → MAKE → SEND`), `Explore little worlds` (wired to real `looks.ready` presets), `Our promise` (accurate local-first privacy), Final CTA, and minimal footer.

## Known notes
- `next.config.ts` sets `experimental: { cpus: 1 }` so static export succeeds reliably on memory-constrained machines.
- `tests/engine/tmp.browser.test.ts:12` has a pre-existing `no-explicit-any` lint error (outside `src/`).
- `tests/privacy/0-harness.spec.ts` flags Next.js 16's generated `?icon...` query string on `/icon.svg`; all security headers, CSP outbound blocking (page + worker), and all 5 bad-file rejection tests pass.

## Must not be broken
- Photos never leave the device and are never stored. Only `shoebox-design` goes in `localStorage`.
- Every decorative loop and clip is 8 seconds.
- `reference/` is never deleted and never imported at runtime.
- Never push, publish, or deploy without user approval.
