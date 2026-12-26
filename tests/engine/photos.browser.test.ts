import { expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { engine, looks, type Design } from '@/engine';
import { ours } from '@/engine/scene';
import { flats } from './flats';
import { canvasOf, newDraw, penOf } from './help';

vi.setConfig({ testTimeout: 180_000 });
const design: Design = { ...looks.ready[3].style, inside: [], paper: 'plain', deep: 70, line: '' };

/** Three views and the sheets, side by side in .tmp/, to be looked at by a person. */
async function lay(name: string, file: Blob, count: Design['count'] = 0) {
  const scene = await engine.cutPhoto(file, { ...design, count }, () => {});
  const W = 560, views = [[-1, -1], [0, 0], [1, 1]].map(([x, y]) => newDraw(scene, design, { open: 1, x, y, t: 0, ground: true }, W)), H = views[0].height;
  const { layers } = ours(scene), sheet = canvasOf(W * 3, H + 420), g = penOf(sheet);
  g.fillStyle = '#e0f'; g.fillRect(0, 0, sheet.width, sheet.height);
  views.forEach((v, i) => g.drawImage(v, i * W, 0));
  layers.forEach((l, i) => { const h = 410, w = h * scene.aspect; g.drawImage(l.image, i * (w + 8), H + 8, w, h); });
  await commands.writeFile(`.tmp/photo3-${name}.jpg`, sheet.toDataURL('image/jpeg', .85).split(',')[1], 'base64');
  return scene;
}

it.each<[string, number, number]>([['face', 2, 4], ['hair', 2, 4], ['group', 2, 4], ['pet', 2, 4], ['landscape', 2, 4], ['dark', 2, 4], ['fence', 2, 2], ['couple', 2, 2], ['walkers', 2, 3], ['flat', 1, 1]])('%s: %i to %i sheets', async (name, least, most) => {
  const scene = await lay(name, await (await fetch(`/tests/engine/photos/${name}.jpg`)).blob());
  expect(scene.sheets).toBeGreaterThanOrEqual(least); expect(scene.sheets).toBeLessThanOrEqual(most);
  scene.dispose();
});

it.each(Object.keys(flats))('flat picture "%s" is never cut, and nothing is cropped off', async name => {
  const drawn = flats[name](), file = await new Promise<Blob>((ok, no) => drawn.toBlob(b => b ? ok(b) : no(new Error('no blob'))));
  const scene = await lay(`flat-${name}`, file, 5);
  expect(scene.sheets).toBe(1);
  const { source, layers } = ours(scene), shown = source?.whole ?? source?.photo;
  expect((shown?.width ?? 0) / (shown?.height ?? 1)).toBeCloseTo(drawn.width / drawn.height, 1);
  scene.dispose();
  expect(shown?.width).toBe(0); expect(layers[0].image.width).toBe(0);
});
