// Shows that the tools the other tests lean on can see a leak. Needs no finished page.
import { attempts, expect, fixture, heardProblems, noteAttempts, photoTracesIn, readStorage, storageProblems, test, trafficProblems } from './helpers';

const ownScript = () => document.querySelector<HTMLScriptElement>('script[src]')!.src;

test('sending from the page, a worker, a beacon, a socket or an address is seen', async ({ page, witness }) => {
  await noteAttempts(page);
  await page.goto('/');
  expect(trafficProblems(witness.sent, witness.own), 'an ordinary visit is clean').toEqual([]);

  const [worker] = await Promise.all([page.waitForEvent('worker'), page.evaluate(src => { new Worker(src); }, await page.evaluate(ownScript))]);
  await worker.evaluate(() => fetch('/from-worker', { method: 'POST', body: 'picture' }));
  await worker.evaluate(() => fetch('/?p=' + 'aB3'.repeat(100)));
  await page.evaluate(() => {
    navigator.sendBeacon('/from-beacon', 'picture');
    new WebSocket(location.origin.replace('http', 'ws') + '/from-socket');
    new RTCPeerConnection().close();
  });
  const problems = () => trafficProblems(witness.sent, witness.own).join('\n');
  await expect.poll(problems).toMatch(/from-worker: not a GET/);
  await expect.poll(problems).toMatch(/from-worker: 7 bytes in the body/);
  await expect.poll(problems).toMatch(/something after the \?/);
  await expect.poll(problems).toMatch(/carries a long run of coded bytes/);
  await expect.poll(problems).toMatch(/from-beacon: 7 bytes/);
  await expect.poll(problems).toMatch(/opened a socket/);
  expect(await attempts(page)).toEqual(['sendBeacon', 'WebSocket', 'RTCPeerConnection']);
});

test('a beacon sent while leaving is seen', async ({ page, witness }) => {
  await page.goto('/');
  await page.evaluate(() => addEventListener('pagehide', () => navigator.sendBeacon('/goodbye', 'picture')));
  await page.goto('about:blank');
  await expect.poll(() => trafficProblems(witness.sent, witness.own).join('\n')).toMatch(/goodbye: 7 bytes/);
});

test('a picture kept anywhere is seen', async ({ page, witness, context }) => {
  await page.goto('/');
  expect(storageProblems(await readStorage(page), witness.own), 'a fresh visit keeps nothing').toEqual([]);
  await page.evaluate(async () => {
    localStorage.setItem('shoebox-design', JSON.stringify({ line: 'hi', photo: 'data:image/jpeg;base64,AAAA' }));
    localStorage.setItem('other', 'x');
    sessionStorage.setItem('shoebox-photo', 'x');
    document.cookie = 'photo=x';
    window.name = 'x';
    await new Promise<void>(done => { indexedDB.open('pictures').onsuccess = e => { (e.target as IDBOpenDBRequest).result.close(); done(); }; });
    await (await caches.open('shoebox-helper-1')).put('/index.html', new Response('a picture'));
    await (await navigator.storage.getDirectory()).getFileHandle('photo.jpg', { create: true });
  });
  const problems = storageProblems(await readStorage(page), witness.own).join('\n');
  for (const what of [/unknown "photo"/, /carries a data: picture/, /strange "fold"/, /localStorage "other"/, /sessionStorage "shoebox-photo"/,
    /a cookie/, /window\.name/, /IndexedDB "pictures"/, /not a helper file/, /are not the file we serve/, /private file "photo.jpg"/]) expect(problems).toMatch(what);
  expect(await context.cookies()).toHaveLength(1);
});

test('private words in the console of the page or a worker are seen', async ({ page, heard }) => {
  await page.goto('/');
  expect(await heardProblems(heard)).toEqual([]);
  const name = fixture('green').name;
  const [worker] = await Promise.all([page.waitForEvent('worker'), page.evaluate(src => { new Worker(src); }, await page.evaluate(ownScript))]);
  await worker.evaluate(n => console.log('worker has', n), name);
  await page.evaluate(n => {
    console.log(new File(['x'], 'any.jpg'));
    console.warn({ deep: { file: n } });
    setTimeout(() => { throw new Error('could not open ' + n); });
    history.replaceState(null, '', '#' + n);
  }, name);
  const problems = async () => (await heardProblems(heard)).join('\n');
  for (const what of [/worker has/, /picture data \[object File\]/, /console object: \{"deep"/, /uncaught: Error could not open/, /address: /]) await expect.poll(problems).toMatch(what);
});

test('the photo details are found in a file that has them', () => {
  for (const id of ['green', 'magenta'] as const) {
    const photo = fixture(id), found = photoTracesIn(photo.buffer, photo).join('\n');
    expect(found).toMatch(/SHOEBOX-SECRET/);
    expect(found).toMatch(/the location, as numbers/);
    expect(found).toMatch(/a piece of the original file/);
    expect(photoTracesIn(fixture('huge').buffer, photo)).toEqual([]);
  }
});

test('the browser opens both photos and refuses the enormous one', async ({ page }) => {
  await page.goto('/');
  const open = (data: string) => page.evaluate(async d => {
    const file = new Blob([Uint8Array.from(atob(d), c => c.charCodeAt(0))]);
    return createImageBitmap(file).then(b => { const s = `${b.width}x${b.height}`; b.close(); return s; }, () => 'refused');
  }, data);
  expect(await open(fixture('green').buffer.toString('base64'))).toMatch(/^\d+x\d+$/);
  expect(await open(fixture('magenta').buffer.toString('base64'))).toMatch(/^\d+x\d+$/);
  expect(await open(fixture('huge').buffer.toString('base64'))).toBe('refused');
});

test('offline reaches workers too', async ({ page, context, witness }) => {
  await page.goto('/');
  const [worker] = await Promise.all([page.waitForEvent('worker'), page.evaluate(src => { new Worker(src); }, await page.evaluate(ownScript))]);
  const reach = () => worker.evaluate(() => fetch('/', { cache: 'no-store' }).then(() => 'reached', () => 'cut off'));
  expect(await reach()).toBe('reached');
  await context.setOffline(true);
  expect(await reach()).toBe('cut off');
  await context.setOffline(false);
  witness.down = true;
  expect(await reach()).toBe('cut off');
});
