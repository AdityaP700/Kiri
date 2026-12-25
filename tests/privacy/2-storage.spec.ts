import { addPhoto, edit, expect, expectOnlyDesignKept, fixture, openBox, openPage, readStorage, storageProblems, test } from './helpers';

test('2. only the design, the message and the helper files are kept', async ({ page, witness }) => {
  test.setTimeout(300_000);
  // Something written and removed again was still written.
  await page.addInitScript(() => {
    const w = window as unknown as { writes: string[] }, set = Storage.prototype.setItem, open = IDBFactory.prototype.open;
    w.writes = [];
    Storage.prototype.setItem = function (key, value) {
      w.writes.push(`${this === sessionStorage ? 'session' : 'local'} ${key} ${/data:|blob:/.test(value) || value.length > 2000 ? 'picture?' : 'small'}`);
      set.call(this, key, value);
    };
    IDBFactory.prototype.open = function (...a) { w.writes.push(`database ${a[0]}`); return open.apply(this, a); };
  });
  const message = 'Happy New Year Nani';
  await openPage(page);
  await addPhoto(page, fixture('green'));
  expect(storageProblems(await readStorage(page), witness.own), 'just after cutting').toEqual([]);
  await openBox(page);
  await edit(page, message);
  await expectOnlyDesignKept(page, witness.own, message);
  const kept = await readStorage(page);
  expect(kept.caches.some(c => c.url.endsWith('.onnx')), 'the helper is kept, so the check above looked at something').toBe(true);
  const writes = await page.evaluate(() => (window as unknown as { writes: string[] }).writes);
  expect(writes.filter(w => w !== 'local shoebox-design small')).toEqual([]);
});
