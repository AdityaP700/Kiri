import { expect, it, vi } from 'vitest';
import { cdp, commands } from 'vitest/browser';
import { engine, looks, type Design } from '@/engine';
import { canvasOf } from './help';

vi.setConfig({ testTimeout: 180_000 });
const all = Object.keys(looks.decorations) as Design['inside'];
const round = (x: number) => Math.round(x * 10) / 10;

/** Longest time the page could not react, watched from outside while `work` runs. */
async function blocked<T>(work: () => Promise<T>): Promise<{ result: T; took: number; block: number }> {
  let last = performance.now(), block = 0, on = true;
  const beat = () => { const now = performance.now(); block = Math.max(block, now - last); last = now; if (on) setTimeout(beat, 0); };
  beat();
  const start = performance.now(), result = await work(), took = performance.now() - start;
  await new Promise(ok => setTimeout(ok, 0)); on = false;
  return { result, took: round(took), block: round(block) };
}

/** Numbers for the handoff, written to .tmp/measure.json. They depend on the machine, so nothing is judged here. */
const design: Design = { ...looks.ready[0].style, line: 'Happy New Year' }, out: Record<string, unknown> = {};
const save = () => commands.writeFile('.tmp/measure.json', JSON.stringify(out, null, 1));

it('cutting', async () => {
  for (const name of ['pet', 'group', 'dark', 'pet']) {
    const file = await (await fetch(`/tests/engine/photos/${name}.jpg`)).blob(), steps: Record<string, number> = {}; let at = performance.now(), step = 'start';
    const mark = (next: string) => { if (next !== step) { steps[step] = round(performance.now() - at); at = performance.now(); step = next; } };
    const { result, took, block } = await blocked(() => engine.cutPhoto(file, design, p => mark(p.step))); mark('end');
    out[`cut ${name}${out[`cut ${name}`] ? ' again' : ''}`] = { took, block, steps, sheets: result.sheets }; result.dispose();
  }
  await save(); expect(out['cut pet again']).toBeDefined();
});

it('cutting a 24 megapixel photo', async () => {
  const big = canvasOf(6000, 4000), g = big.getContext('2d'); if (!g) throw new Error('no canvas');
  g.drawImage(await createImageBitmap(await (await fetch('/tests/engine/photos/landscape.jpg')).blob()), 0, 0, 6000, 4000);
  const huge = await new Promise<Blob | null>(ok => big.toBlob(ok, 'image/jpeg', .85)); big.width = 0; if (!huge) throw new Error('no blob');
  const large = await blocked(() => engine.cutPhoto(huge, design, () => {})); out['cut 24 megapixels'] = { took: large.took, block: large.block }; large.result.dispose();
  await save(); expect(large.took).toBeGreaterThan(0);
});

it('drawing and recording', async () => {
  await engine.fonts();

  const scene = await engine.cutSample('coffee', design), recut = await blocked(() => engine.recut(scene, { ...design, count: 6 }));
  out['recut to 6'] = { took: recut.took, block: recut.block };
  // Paced by the screen, as on the page. js: time our code holds the page. frame: time from one picture to the next.
  const pace = async (name: string, d: Design, width: number) => {
    const c = canvasOf(width, Math.round(engine.size(scene.aspect).height * width / 1080)), x = c.getContext('2d'); if (!x) throw new Error('no canvas');
    c.style.width = '360px'; document.body.append(c);
    const js: number[] = [], frames: number[] = []; let last = 0;
    await new Promise<void>(ok => {
      const step = (now: number) => {
        if (last) frames.push(now - last); last = now;
        const at = performance.now(); engine.draw(x, recut.result, d, { ...engine.clip(1.5 + js.length % 60 * .08), ground: false }); js.push(performance.now() - at);
        if (js.length < 100) requestAnimationFrame(step); else ok();
      };
      requestAnimationFrame(step);
    });
    c.remove(); const mid = (l: number[], k: number) => round(l.slice(10).sort((p, q) => p - q)[Math.floor((l.length - 10) * k)]);
    out[`draw ${name} at ${width}`] = { js: mid(js, .5), js95: mid(js, .95), frame: mid(frames, .5), frame95: mid(frames, .95) };
  };
  for (const [rate, note] of [[1, ''], [4, ', processor slowed 4 times']] as const) {
    await cdp().send('Emulation.setCPUThrottlingRate', { rate });
    for (const width of [1080, 720, 480]) { await pace(`usual${note}`, design, width); await pace(`all twelve${note}`, { ...design, inside: all }, width); }
  }
  await cdp().send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const film = await blocked(() => engine.record(scene, design, () => {})); out.record = { took: film.took, block: film.block };
  await save(); expect(film.took).toBeGreaterThan(0);
});
