import type { Page } from '@playwright/test';
import type { Witness } from './witness';
import { addPhoto, attempts, edit, expect, fixture, makeClip, noteAttempts, openBox, openPage, trafficProblems } from './helpers';

const message = 'Love you 7Q2ZK always';

/** Page load, photo, opening, editing, clip, leaving. Then everything that was sent is judged. */
export async function wholeVisitSendsNothing(page: Page, witness: Witness) {
  const inPage: string[] = [];
  page.on('request', r => {
    const url = r.url(), kept = url.startsWith(`blob:${witness.own}/`) || url.startsWith('data:');
    // blob: and data: never leave the page, unless the page itself is sent to one.
    if (kept && r.isNavigationRequest()) inPage.push(`went to ${url.slice(0, 80)}`);
    if (!kept && !url.startsWith(`${witness.own}/`)) inPage.push(`another site: ${url.slice(0, 160)}`);
    if (r.method() !== 'GET' || r.postDataBuffer()) inPage.push(`${r.method()} ${url.slice(0, 160)}`);
  });
  await noteAttempts(page);
  await openPage(page);
  await addPhoto(page, fixture('green'));
  await openBox(page);
  await edit(page, message);
  await makeClip(page);
  expect(await attempts(page), 'no sockets, beacons, calls or stopped tries').toEqual([]);
  // Leaving is when pages like to send a last beacon.
  await page.goto('about:blank');
  await page.close({ runBeforeUnload: true });
  expect(trafficProblems(witness.sent, witness.own, message)).toEqual([]);
  expect(inPage).toEqual([]);
  // The witness must really have been in the middle, workers included.
  const paths = witness.sent.map(s => new URL(s.url).pathname);
  expect(paths, 'the page itself').toContain('/');
  expect(paths.some(p => p.endsWith('.onnx')), 'the helper, which a worker fetches').toBe(true);
}
