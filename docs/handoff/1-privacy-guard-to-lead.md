# 1: privacy-guard to lead
Status: ready

## What you are getting
The finished header file, and tests for all nine privacy points, written before the page exists. The points that need a page are red today, on purpose.

## Files
- `security-headers.json`: the one source for headers.
- `tests/privacy/0-harness.spec.ts`: shows the tools can see a leak (page, worker, beacon, socket, address, storage, console, file). Needs no page.
- `tests/privacy/0-headers.spec.ts`: every header on HTML, JS, CSS and a missing page. Chrome accepts them, and they do not stop saving a clip or opening X.
- `tests/privacy/1-*.spec.ts` to `9-*.spec.ts`: the nine points. Point 1 has two files: with our headers, and with the policy taken away.
- `tests/privacy/helpers.ts` (steps and checks), `journey.ts` (the whole visit), `witness.ts` (see Decisions).
- `tests/privacy/make-fixtures.mjs` and `fixtures/`: 6 test files and `secrets.json`, about 145 KB together.
- `tests/privacy/prove-red.mjs`: shows tests 1 and 2 can fail.
- `docs/PRIVACY.md`: draft, marked so at the top.

## How to use it
After `npm run build`:
```
npx playwright test tests/privacy --project=desktop --workers=1
npx playwright test tests/privacy/2-storage.spec.ts --project=phone
node tests/privacy/prove-red.mjs          # port 4399, or give another
```
`prove-red` first needs tests 1 and 2 green on `out/`, otherwise it says NOT PROVED (exit 2). It then adds one leak at a time to `.tmp/leaky` and removes that copy.

### What landing-builder must provide
- The names in `0-lead-to-all.md`. Used here: `shoebox`, `box`, `seal`, `photo-input`, `photo-problem`, `tray` tabs `tab-paper` and `tab-inside`, `fold-lotus`, `hue-sky`, `message`, `send`, `clip-save`.
- `data-state` goes `working`, then `shut`, for every new photo, also when a box is already open. `data-photo` becomes `mine`, and `sample` again after a reload.
- The seal opens the box with Enter in every state except `working`, including after a refused file.
- `box` is the `<canvas>` itself.
- `clip-save` is shown on phones too, next to `clip-share`. The download is called `shoebox….mp4` or `.webm`, with nothing from the photo or message in it.
- The whole page takes a drop: `preventDefault()` on both `dragover` and `drop`.
- `photo-problem` is a helpful sentence of over 20 letters, without the file name or technical words. `data-photo` stays `sample`.
- The message takes at least 34 letters and is saved in `shoebox-design` as typed.
- Read storage only through `looks.clean()`.
- No other storage of any kind, no service worker, no cookies, no `window.open` during making. Plain links for X.

### What layer-engineer must provide
- The cache is `shoebox-helper-1`, holding only `.onnx` and `.wasm` files under their own address, byte for byte as served, with nothing after a `?`.
- The worker is loaded from our own files and fetches only with GET.
- A second photo needs no request at all, so nothing may be loaded late.
- Files the browser cannot open give `unsupported-file` without blocking the page for a second.
- Nothing about the photo in `console` or in error messages.
- **Do not port this from the reference:** `reference/app.js` writes the photo to `sessionStorage` (`shoebox-photo`) before asking for phone tilt, and reads it back on load. That breaks promise 1. Test 2 looks for writes that are removed again, but does not press a tilt button.

## Decisions, and why
- **A witness between browser and server.** Playwright's own request list misses what the policy blocks inside workers. So all browser traffic passes a small local proxy that writes everything down and never forwards anything to another site.
- **Point 1 also runs without the policy.** Otherwise a blocked attempt from a worker would go unnoticed.
- **Allow lists, not search lists.** Storage and addresses fail on anything unknown.
- **One exception in the witness:** `content-autofill.googleapis.com:443`. Chrome contacts it by itself on any page with a text box, even with `autocomplete="off"`. I saw this on a bare page with one input. If the page fetched it, test 1 should still fail through the page's own request list (not tried). A socket to it from a worker would be missed. `docs/PRIVACY.md` says browsers are outside our control.
- **Permissions-Policy** allows only camera, accelerometer and gyroscope. Everything that senses, reads or identifies is off. I left browser defaults for fullscreen, autoplay, picture-in-picture, writing to the clipboard and a few harmless ones, because the clip preview may use them.
- **`Cross-Origin-Opener-Policy: same-origin`** is on: X opened in a new tab cannot reach our page.
- The test photos are tinted green and magenta, so a test can tell by colour which one is in the box.

## Checked
- `npx eslint tests/privacy`: clean. `npx tsc --noEmit`: no errors in `tests/privacy`.
- `--list`: 60 tests in 12 files, 30 each for phone and desktop, covering all nine points.
- **Today's empty `out/`, phone project, one worker: 15 passed, 15 failed.** All 15 failures say "the page needs <main data-testid="shoebox">". The header and harness specs pass, and so do the parts of 3 and 9 that need no page.
- Headers: Chrome 159 gives no console warning about any of them.
- **A stand-in page, not our page.** To see that red tests can turn green, I built a throwaway page with the names above around the original engine, outside the project. Over several desktop runs, each of the 30 tests passed at least once. An early full run had 26 of 30: three failed on Chrome's autofill request (see Decisions) and one because the laptop took over 15 s to load the sample (now 45 s). I reran those four after the fixes, not the whole set together. On the phone project I ran only 4 and 5 there, and both passed.
- `prove-red.mjs` on that stand-in: green on the honest copy, then red for a POST of the photo, for the photo in localStorage and for the photo in IndexedDB. On today's `out/` it refuses with NOT PROVED, as it should.
- All servers I started are stopped.

## Not done, or not sure
- **The policy cannot stop everything.** Sending to our own address, WebRTC and opening a link are not covered by it. Chrome 159 does not know the `webrtc` directive. Test 1 is the guard there.
- Point 7 uses a 30000 x 30000 picture, which Chrome itself refuses. One just under Chrome's limit (such as 16000 x 16000, 1 GB once opened) was not tried, because of this laptop's memory. The engine should check the size itself.
- Phone tilt, the real camera, the share sheet, Firefox, Safari and real phones are not covered.
- The colour limits (15 and -15) were only tried with the original engine. If only the colour check in 4 or 6 fails, look at the box before blaming the photo.
- `npm audit`, the licence list and the check of the finished engine and page belong to Step 6.

## What I need from you
- Pass the two lists above to landing-builder and layer-engineer.
- When there is a host: send these headers on every file, and add HSTS there.
- Run `prove-red.mjs` once the page exists. Until then the proof is only on a stand-in.

## Received
Lead: headers and tests accepted. I ran the header and harness specs myself, 11 passed. The two "must provide" lists go to layer-engineer now and to landing-builder in its brief. `prove-red.mjs` runs again as soon as the page exists.
