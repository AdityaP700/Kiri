import type { Worker } from '@playwright/test';
import { addPhoto, expect, fixture, openPage, policyFile, test } from './helpers';
import type { Witness } from './witness';

const outside = 'http://outside.test';
const reached = (witness: Witness) => new Set(witness.sent.filter(s => s.url.includes('outside.test')).map(s =>
  s.kind === 'tunnel' ? 'socket' : new URL(s.url).pathname.slice(1)));

/** Tries every road out of a page. Runs in the page. */
const pageTries = (to: string) => {
  const w = window as unknown as { stopped: string[] };
  w.stopped = [];
  document.addEventListener('securitypolicyviolation', e => w.stopped.push(e.effectiveDirective + ' ' + e.blockedURI));
  const add = (tag: string, props: object) => document.body.append(Object.assign(document.createElement(tag), props));
  void fetch(to + '/fetch', { method: 'POST', body: 'picture', mode: 'no-cors' }).catch(() => {});
  const x = new XMLHttpRequest(); x.open('POST', to + '/xhr'); x.send('picture');
  navigator.sendBeacon(to + '/beacon', 'picture');
  try { new WebSocket(to.replace('http', 'ws') + '/socket'); } catch { /* also a no */ }
  new EventSource(to + '/events');
  new Image().src = to + '/image?picture';
  add('script', { src: to + '/script' });
  add('link', { rel: 'stylesheet', href: to + '/style' });
  add('iframe', { src: to + '/frame' });
  add('video', { src: to + '/video' });
  add('object', { data: to + '/object' });
  const frame = 'sink' + Math.random();
  add('iframe', { name: frame });
  const form = Object.assign(document.createElement('form'), { method: 'post', action: to + '/form', target: frame });
  document.body.append(form); form.submit();
};
const pageRoads = ['fetch', 'xhr', 'beacon', 'socket', 'events', 'image', 'script', 'style', 'frame', 'video', 'object', 'form'];

/** The same from inside a worker. Gives back what the policy stopped. */
const workerTries = async (to: string) => {
  const stopped: string[] = [];
  self.addEventListener('securitypolicyviolation', e => stopped.push((e as SecurityPolicyViolationEvent).effectiveDirective + ' ' + (e as SecurityPolicyViolationEvent).blockedURI));
  const seen: Record<string, string> = {};
  seen.fetch = await fetch(to + '/fetch', { method: 'POST', body: 'picture', mode: 'no-cors' }).then(() => 'sent', () => 'stopped');
  seen.xhr = await new Promise<string>(done => { const x = new XMLHttpRequest(); x.onload = () => done('sent'); x.onerror = () => done('stopped'); x.open('POST', to + '/xhr'); x.send('picture'); });
  await new Promise<void>(done => { try { const s = new WebSocket(to.replace('http', 'ws') + '/socket'); s.onerror = () => done(); } catch { done(); } });
  await new Promise<void>(done => { const e = new EventSource(to + '/events'); e.onerror = () => { e.close(); done(); }; });
  await new Promise(done => setTimeout(done)); // Lets the last report arrive.
  return { seen, stopped };
};
const workerRoads = ['fetch', 'xhr', 'socket', 'events'];

async function expectWorkerBlocked(worker: Worker, witness: Witness) {
  const { seen, stopped } = await worker.evaluate(workerTries, outside);
  expect(seen).toEqual({ fetch: 'stopped', xhr: 'stopped' });
  expect(stopped.filter(s => s.startsWith('connect-src')), 'each road was stopped by the policy, not by chance').toHaveLength(workerRoads.length);
  expect([...reached(witness)]).toEqual([]);
}

test.describe('3. sending to another address', () => {
  test('is blocked from the page', async ({ page, witness }) => {
    await page.goto('/');
    await page.evaluate(pageTries, outside);
    const stopped = () => page.evaluate(() => [...new Set((window as unknown as { stopped: string[] }).stopped)].sort());
    // Every road reports itself; <object> and <iframe> only name the site. The policy speaks before anything is sent, so when all are in, nothing is still on its way.
    await expect.poll(stopped).toEqual([
      ...['beacon', 'events', 'fetch', 'xhr'].map(p => `connect-src ${outside}/${p}`), 'connect-src ws://outside.test/socket',
      `form-action ${outside}/form`, `frame-src ${outside}`, `img-src ${outside}/image?picture`, `media-src ${outside}/video`,
      `object-src ${outside}`, `script-src-elem ${outside}/script`, `style-src-elem ${outside}/style`,
    ]);
    expect([...reached(witness)]).toEqual([]);
  });

  test('is blocked from a worker loaded from our own files', async ({ page, witness }) => {
    await page.goto('/');
    const [worker] = await Promise.all([page.waitForEvent('worker'), page.evaluate(() => { new Worker(document.querySelector<HTMLScriptElement>('script[src]')!.src); })]);
    expect(worker.url()).toContain(witness.own);
    await expectWorkerBlocked(worker, witness);
  });

  test('works without the header, so the header is what blocks it', async ({ page, witness }) => {
    witness.dropPolicy = true;
    await page.goto('/');
    await page.evaluate(pageTries, outside);
    await expect.poll(() => [...reached(witness)].sort()).toEqual([...pageRoads].sort());
    witness.sent.length = 0;
    const [worker] = await Promise.all([page.waitForEvent('worker'), page.evaluate(() => { new Worker(document.querySelector<HTMLScriptElement>('script[src]')!.src); })]);
    await worker.evaluate(workerTries, outside);
    expect([...reached(witness)].sort()).toEqual([...workerRoads].sort());
  });

  test('is blocked from the real worker that sees the photo', async ({ page, witness }) => {
    test.setTimeout(180_000);
    await openPage(page);
    // Caught the moment it starts, because the engine may close it once the photo is cut.
    const probed = page.waitForEvent('worker', { timeout: 60_000 }).then(async worker => {
      await expectWorkerBlocked(worker, witness);
      return worker.url();
    });
    const [url] = await Promise.all([probed, addPhoto(page, fixture('green'))]);
    if (!url.startsWith('blob:')) {
      const res = await fetch(url);
      expect(res.headers.get('content-security-policy')).toBe(policyFile.headers['Content-Security-Policy']);
    }
  });
});
