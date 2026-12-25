# Shoebox: where things stand

Shoebox turns a photo into a pop-up paper scene in an origami box that you pull open by hand. One landing page, static files, no server.

## Run it
- `npm install`, then `npm run dev` and open http://localhost:3000
- Real build: `npm run build`, then `npm run serve:out` (http://localhost:4173, with the security headers)
- Checks: `npm run typecheck`, `npm run lint`, `npm test`, and `npm run test:browser` after a build
- The original version: `npx serve reference -l 5173`

## Works now
An empty page that builds, and the contract between page and engine.

## Next
Step 1: design references, engine in TypeScript, privacy tests. See `docs/handoff/STATUS.md`.

## Must not be broken
- Photos never leave the device and are never stored. Only the design and the message go in localStorage.
- No invented numbers, quotes or people.
- Every loop is 8 seconds.
- `reference/` is never deleted and never imported at runtime.
- Never push, publish or deploy without the user asking.

## Read in this order
1. `PROMPT.md`, the full plan
2. `docs/handoff/STATUS.md`, the board
3. `src/engine/types.ts`, the contract
4. `CHANGELOG.md`
