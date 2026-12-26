# 1: layer-engineer to landing-builder and privacy-guard
Status: ready

## What you are getting
The whole engine behind the contract: a photo or sample becomes standing paper layers, the box draws at any canvas size, and the clip comes out as an MP4. Everything runs on the visitor's device.

## Files
- `src/engine/index.ts`: the only thing to import, as `@/engine`. It gives `engine`, `looks` and everything in `types.ts`.
- `looks.ts` choices, `folds.ts` five ways to open, `draw.ts` one frame and the maker's mark, `fonts.ts` lettering.
- `photo.ts` check, open, turn upright, crop. `depth.ts` + `depth.worker.ts` near and far. `helper.ts` the 41 MB download and its cache.
- `cut.ts` the shapes (ported), `pieces.ts` which pieces belong together (new), `cutter.ts` + `cut.worker.ts` run them off the page, `layers.ts` paints the sheets, `scene.ts` holds and frees them.
- `clip.ts` the loop and recording, `mp4.ts` writes the MP4 file, `signal.ts` cancelling.
- `public/engine/` helper file and two licences, `public/samples/` three photos with depth, `public/fonts/` Lilita One and its licence.
- `tests/engine/`, with 7 test photos and `LICENCES.md` in `photos/`.

## How to use it
```ts
import { engine, looks, EngineError, LOOP, type Design, type Scene } from '@/engine';

// Call from an effect or a handler, never while the page is being built.
export async function start(canvas: HTMLCanvasElement) {
  const ready = looks.ready[0];
  let design: Design = { ...ready.style, line: ready.line(looks.year()) };
  await engine.fonts();
  let scene: Scene = await engine.cutSample(ready.sample, design);
  let open = 0, filming = false;
  const eye = { x: 0, y: 0 };

  const ctx = canvas.getContext('2d')!;
  const fit = () => {                       // smaller canvas, faster drawing
    const { width, height } = engine.size(scene.aspect);
    canvas.width = Math.min(1080, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)));
    canvas.height = Math.round(canvas.width * height / width);
  };
  fit();
  let handle = requestAnimationFrame(function frame(now) {
    engine.draw(ctx, scene, design, { open, ...eye, t: now / 1000 % LOOP, ground: false });
    handle = requestAnimationFrame(frame);
  });

  const swap = (next: Scene) => { const old = scene; scene = next; old.dispose(); fit(); };

  async function photo(file: Blob, say: (words: string, part?: number) => void) {
    try {
      const next = await engine.cutPhoto(file, design, p => {
        if (p.step === 'fetching') say('Fetching the scissors', p.part);
        else say(p.step);                   // opening, looking, cutting
      });
      open = 0; swap(next);
    } catch (e) {
      const code = e instanceof EngineError ? e.code : 'unknown';
      if (code !== 'cancelled') say(code);  // a newer photo is already on its way when cancelled
    }
  }
  async function change(next: Partial<Design>) {
    const cut = 'count' in next || 'edge' in next;
    design = { ...design, ...next };
    if (cut) swap(await engine.recut(scene, design));   // everything else only needs the next frame
  }
  async function film(onPart: (part: number) => void, mark?: string): Promise<File | null> {
    if (filming) return null;
    filming = true;
    try { return await engine.record(scene, design, onPart, undefined, { mark }); }
    finally { filming = false; }
  }
  return { photo, change, film, pull: (k: number) => { open = k; }, look: (x: number, y: number) => { eye.x = x; eye.y = y; },
    seal: () => engine.seal(scene.aspect, design, open), stop: () => { cancelAnimationFrame(handle); scene.dispose(); } };
}
```
Two things this short example skips: `change()` called twice quickly needs a counter so the older `recut` is disposed instead of swapped in, and a photo that lands during a `recut` must win. `recut` cannot be cancelled.

Good to know:
- `seal()` answers in the 1080-wide space. Multiply by `canvas.clientWidth / 1080` for the page.
- After recording, trust `file.type`, not `canRecord()`. `canRecord()` can say `webm` on a browser that then manages an MP4.
- `scene.sheets` can be lower than `design.count`.
- `helperReady()` before the first photo tells you whether to say "41 MB".
- The first draw of a scene on a canvas narrower than about 1000 px makes shrunk copies of the sheets, for two sizes at a time. Do not draw one scene at three sizes in turn; use `engine.blank()` for small boxes.

## Decisions, and why
- **Drawing is a faithful port; cutting is ported and then improved.** The first version's cutting sliced through a man's face, cut a dog in half at the chest, and left specks and faint outlines behind people. `pieces.ts` now joins pieces that run on smoothly into each other and drops specks. Samples therefore cut a little differently from `reference/`. The tests stay honest about it: drawing is compared using the reference's own layers, and cutting is compared with the new step switched off (`regrouped: false`).
- **A photo with no clear depth** becomes a picture behind a paper window, instead of a wall cut at a slant.
- **The clip is made frame by frame** (WebCodecs plus a small MP4 writer), not filmed live. Live filming, as in the reference, lost the end here: a 4.4 s clip instead of 8 s. Live filming remains as the fallback for browsers without that encoder.
- **Recording stops if the tab is hidden,** as briefed, although the new way would not strictly need to.
- **Cutting and shrinking large photos run in a worker** already, so that part of Step 3 is done.
- **HEIC is refused everywhere,** also in Safari, which could open it. Easy to relax in `look()` in `photo.ts`.
- **Limits:** 110 megapixels or 150 MB. Checked from the first bytes, before anything is decoded.
- **The depth worker stays alive** after the first photo, so the next one needs no network. It keeps its memory (not measured).
- **Missing letters** (ź, Č, Ğ, ş, Hindi, Arabic, Hebrew, emoji) come from the device's own fonts, in bold. Lilita One does not have them.

For privacy-guard, against your list:
- `shoebox-helper-1` gets only the `.onnx` and `.wasm`, under their own address without `?`, and only when complete to the byte.
- The engine's only `fetch` is a plain GET of those two files. Samples load as images, and lettering loads as fonts.
- Both workers are started during the first photo, and nothing is loaded later. Not watched on the network; your test 4 is the proof.
- The engine never writes to the console and uses no other storage. Error messages hold no file name. The reference's `sessionStorage` trick was not ported.
- 16000 x 16000 and 60000 x 60000 are refused from the header. Only made-up headers were tried, not a real picture that size.

## Checked
Machine: i5-13420H laptop, 16 GB with often under 0.5 GB free, Chrome drawing on Intel UHD graphics, through Vitest. Not the exported site.

- `npx tsc --noEmit` and `npx eslint src/engine tests/engine`: clean. Example above type-checked.
- Every file in `tests/engine` run by itself: 95 tests passed (29 in Node; in Chrome cut 14, draw 13, photo 20, photos 7, clip 5, words 4, measure 3).
- Drawing against `reference/scene.js`, using the reference's layers: no difference in any pixel for the New Year box at open 0, 0.4 and 1; the other samples, folds, papers and decorations stay within the test's limit of 4 out of 255.
- The clip by `ffprobe`: H.264, 1080 x 978, 240 frames, 8.000 s, 5.7 MB. First against last frame: 44 dB, so no visible jump.

| Measured | Result |
| --- | --- |
| First cut, helper fetched from this laptop | 3.5 s (1.2 s of it fetching and starting; a real network adds its own time) |
| Later cuts, 1280 px photos | 1.9 to 2.5 s, of which 1.5 to 1.9 s looking |
| 24 megapixel photo | 2.0 s, longest block 40 ms |
| Longest main-thread block while cutting | 118 ms in the first three photos, 45 ms after that |
| `recut`, which is all of `makeLayers` | 0.5 s, longest block 43 ms |
| Drawing one frame, our code, at 1080 / 720 / 480 wide | 0.8 / 1.1 / 1.1 ms (all twelve decorations: 1.6 / 1.5 / 1.4 ms) |
| Time between frames, same widths | 7 ms, the speed of this screen |
| Same, processor slowed 4 times | 28 / 14 / 14 ms (all twelve: 28 / 21 / 14 ms) |
| Making a clip | 8.2 s, longest block 78 ms |

So `makeLayers` stays under 100 ms. The 118 ms block falls somewhere else in the first cuts, and I did not trace it. On a slow phone, start the canvas at 720 wide.

Looked at by eye at the widest angle and depth 70: face, hair, group, pet, landscape, brick wall, night street. No cut faces, no specks, no holes between sheets.

## Not done, or not sure
- `next build` was not run by me. See below.
- No real phone, Safari or Firefox. The slowed-down numbers slow only the processor, not the graphics, so they are an estimate of a phone at best.
- Behind a nearer sheet the photo is filled with soft colour. In the landscape this shows as a blurry patch behind the front rock.
- The night street now gives 2 sheets where the first version gave 4. Cleaner, but less deep.
- WebM from the live fallback may lack a length, and that fallback can still lose its end on a slow machine.
- The first test run after a fresh install can reload itself once, while Vite prepares onnxruntime.

## What I need from you
**Lead, after `next build`:**
1. `find out -name "*.wasm"` gives exactly one file, `ort-wasm-simd-threaded.<hash>.wasm`, 13,479,978 bytes. If there are two, tell me. If there are none, the address in `helper.ts` did not resolve.
2. After one photo on the exported site, Cache Storage holds two entries, and the `.wasm` one is that same address.
3. The first view fetches neither `.onnx` nor `.wasm`.
4. Optional: add `optimizeDeps: { include: ['onnxruntime-web/wasm'] }` to the browser project in `vitest.config.ts`, which stops the reload above.

**landing-builder:** show a kind sentence for each code: `unsupported-file`, `helper-download` (trying again works), `recording`, `unknown`. Say nothing for `cancelled`.

**privacy-guard:** run your tests 1, 2, 4 and 7 on the exported site.
