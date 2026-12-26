import { describe, expect, it, vi } from 'vitest';
import { EngineError, type Progress, type Scene } from '@/engine';
import { createShoebox, isHeic } from './shoebox';
import { layoutOf, mark, stateOf } from './store';

const paper = (name = '') => ({ aspect: 1, sheets: 3, name, dispose: vi.fn() }) as Scene & { name: string; dispose: ReturnType<typeof vi.fn> };
type Cut = { on: (p: Progress) => void; done: (s: Scene) => void; fail: (e: unknown) => void };

function setup() {
  const cuts: Cut[] = [], sample = paper('sample'), seen: string[] = [];
  const box = createShoebox({
    finish: 0, thumb: async () => null,
    engine: {
      size: aspect => ({ width: 1080, height: 868 / aspect + 284 }), blank: () => paper('blank'),
      helperReady: async () => false, cutSample: async () => sample, recut: async () => paper('recut'),
      cutPhoto: (_f, _d, on, signal) => new Promise((done, fail) => {
        signal?.addEventListener('abort', () => fail(new EngineError('cancelled')));
        cuts.push({ on, done, fail });
      }),
    },
  });
  box.store.subscribe(() => { const now = stateOf(box.store.get()); if (seen.at(-1) !== now) seen.push(now); });
  return { box, cuts, sample, seen };
}
const photo = () => new Blob(['x'], { type: 'image/jpeg' });
const breath = () => new Promise(done => setTimeout(done, 5));

describe('a photo', () => {
  it('goes from working to a shut box they have not opened yet', async () => {
    const { box, cuts, sample, seen } = setup();
    await box.start();
    expect(stateOf(box.store.get())).toBe('shut');
    const given = box.give(photo());
    cuts[0].on({ step: 'fetching', part: .5 });
    expect(box.store.get().job?.at).toBeCloseTo(.36);
    cuts[0].on({ step: 'looking' });
    cuts[0].done(paper());
    await given;
    expect(seen).toEqual(['working', 'shut', 'working', 'shut']);   // the first is the sample being cut
    expect(box.store.get()).toMatchObject({ photo: 'mine', opened: false, news: 'It is ready. Pull it open.' });
    expect(layoutOf(box.store.get())).toBe('b');
    expect(sample.dispose).toHaveBeenCalledOnce();
  });
  it('is replaced by a newer one, whichever finishes first', async () => {
    const { box, cuts } = setup();
    const one = box.give(photo()), two = box.give(photo()), old = paper(), fresh = paper();
    cuts[1].done(fresh); cuts[0].done(old);
    await Promise.all([one, two]);
    expect(box.scene()).toBe(fresh);
    expect(stateOf(box.store.get())).toBe('shut');
  });
  it('wins over a sample that is still being cut', async () => {
    const { box, cuts, sample } = setup();
    const started = box.start(), given = box.give(photo()), mine = paper();
    cuts[0].done(mine);
    await Promise.all([started, given]);
    expect(box.scene()).toBe(mine);
    expect(sample.dispose).toHaveBeenCalled();
  });
  it('can be stopped, and the sample comes back', async () => {
    const { box } = setup();
    await box.start();
    const given = box.give(photo());
    box.stop();
    await given;
    expect(stateOf(box.store.get())).toBe('shut');
    expect(layoutOf(box.store.get())).toBe('a');
    expect(box.store.get().problem).toBeNull();
  });
  it('that fails says why, keeps the box, and can be tried again', async () => {
    const { box, cuts, sample } = setup();
    await box.start();
    const given = box.give(photo());
    cuts[0].fail(new EngineError('helper-download'));
    await given;
    expect(stateOf(box.store.get())).toBe('error');
    expect(box.store.get()).toMatchObject({ photo: 'sample', problem: 'helper-download' });
    expect(box.scene()).toBe(sample);
    box.retry();
    await breath();
    expect(cuts).toHaveLength(2);
    expect(stateOf(box.store.get())).toBe('working');
  });
  it('that broke in an unknown way is our fault', async () => {
    const { box, cuts } = setup();
    const given = box.give(photo());
    cuts[0].fail(new TypeError('x'));
    await given;
    expect(box.store.get().problem).toBe('unknown');
  });
});

describe('the design', () => {
  it('only cuts again when the paper itself changes', async () => {
    const { box, sample } = setup();
    await box.start();
    await box.change({ hue: 'sky' });
    expect(box.store.get().design.hue).toBe('sky');
    expect(box.scene()).toBe(sample);
    await box.change({ edge: 'torn' });
    expect((box.scene() as ReturnType<typeof paper>).name).toBe('recut');
  });
});

describe('small things', () => {
  it('never moves the scissors back', async () => {
    const { box, cuts } = setup();
    void box.give(photo());
    cuts[0].on({ step: 'fetching', part: 1 });
    cuts[0].on({ step: 'fetching', part: .2 });
    expect(box.store.get().job?.at).toBeCloseTo(.7);
  });
  it('has a mark for every step, in order', () => {
    for (const helper of [true, false]) {
      const at = (['opening', 'looking', 'cutting'] as const).map(step => mark({ step }, helper));
      expect([...at].sort((a, b) => a - b)).toEqual(at);
    }
  });
  it('knows an iPhone photo by its type or its first bytes', async () => {
    const bytes = new Blob([new Uint8Array([0, 0, 0, 24]), 'ftypheic', 'more']);
    expect(await isHeic(bytes)).toBe(true);
    expect(await isHeic(new Blob(['x'], { type: 'image/heic' }))).toBe(true);
    expect(await isHeic(new Blob(['plain words here']))).toBe(false);
  });
  it('remembers that they opened their own box', async () => {
    const { box, cuts } = setup();
    box.store.send({ do: 'box', box: 'open' });
    expect(box.store.get().opened).toBe(false);
    const given = box.give(photo());
    cuts[0].done(paper());
    await given;
    box.store.send({ do: 'box', box: 'open' });
    expect(box.store.get().opened).toBe(true);
  });
});
