import { describe, expect, it, vi } from 'vitest';
import { engine, looks, type Design, type EdgeId, type SampleId } from '@/engine';
import { ours } from '@/engine/scene';
import { newDraw, penOf } from './help';

vi.setConfig({ testTimeout: 90_000 });
const design = (more: Partial<Design> = {}): Design => ({ ...looks.ready[0].style, line: '', ...more });

/** How many pixels are neither paper nor see-through. A crisp edge is one pixel wide, a glow is many. */
function softness(image: HTMLCanvasElement) {
  const { width, height } = image, { data } = penOf(image).getImageData(0, 0, width, height);
  const at = (x: number, y: number) => data[(y * width + x) * 4 + 3], solid = (x: number, y: number) => at(x, y) > 127;
  let soft = 0, edge = 0;
  for (let y = 1; y < height; y++) for (let x = 1; x < width; x++) {
    if (at(x, y) > 12 && at(x, y) < 243) soft++;
    if (solid(x, y) !== solid(x - 1, y) || solid(x, y) !== solid(x, y - 1)) edge++;
  }
  return soft / edge;
}

describe('the cut', () => {
  for (const id of ['boats', 'coffee', 'house'] as SampleId[]) for (const [count, edge] of [[0, 'thin'], [6, 'torn'], [2, 'none'], [4, 'thick']] as [Design['count'], EdgeId][])
    it(`${id}, ${count} sheets, ${edge} edge: crisp, and the picture is all there`, async () => {
      const scene = await engine.cutSample(id, design({ count, edge })), { layers } = ours(scene);
      expect(scene.sheets).toBeGreaterThanOrEqual(2); expect(scene.sheets).toBeLessThanOrEqual(count || 4);
      layers.slice(1).forEach(l => expect(softness(l.image)).toBeLessThan(2));
      const back = penOf(layers[0].image).getImageData(0, 0, layers[0].image.width, layers[0].image.height).data;
      for (let i = 3; i < back.length; i += 4) if (back[i] < 250) throw new Error('hole in the back sheet');
      scene.dispose();
    });
});

describe('a scene', () => {
  it('can be cut again, before or after the old one is gone, and frees its paper', async () => {
    const first = await engine.cutSample('boats', design({ count: 2 }));
    expect(first.sheets).toBe(2);
    const wait = engine.recut(first, design({ count: 5 }));
    first.dispose();
    const second = await wait;
    expect(second.sheets).toBeGreaterThan(2); expect(second.aspect).toBe(first.aspect);
    expect(ours(first).layers).toHaveLength(0); expect(first.sheets).toBe(0);
    const photo = ours(second).source?.photo;
    expect(photo?.width).toBeGreaterThan(0);
    const { layers } = ours(second);
    second.dispose(); second.dispose();
    expect(photo?.width).toBe(0); expect(layers[0].image.width).toBe(0);
    await expect(engine.recut(second, design())).rejects.toMatchObject({ name: 'EngineError', code: 'unknown' });
    newDraw(second, design(), engine.clip(4));
  });

  it('a blank sheet stays blank', async () => {
    const plain = engine.blank(.8), again = await engine.recut(plain, design({ count: 5 }));
    expect(again.sheets).toBe(1); expect(again.aspect).toBe(.8);
  });
});
