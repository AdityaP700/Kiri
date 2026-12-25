import { expect, policyFile, test } from './helpers';

const headers = policyFile.headers;
const wanted = Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v] as const);

test('the header file still holds everything we promised', () => {
  const policy = Object.fromEntries(headers['Content-Security-Policy'].split(';').map(p => p.trim().split(/\s+/)).map(([k, ...v]) => [k, v.join(' ')]));
  expect(policy).toEqual({
    'default-src': "'self'",
    'script-src': "'self' 'unsafe-inline' 'wasm-unsafe-eval'",
    'style-src': "'self' 'unsafe-inline'",
    'img-src': "'self' blob: data:",
    'media-src': "'self' blob:",
    'connect-src': "'self'",
    'worker-src': "'self' blob:",
    'object-src': "'none'",
    'base-uri': "'none'",
    'form-action': "'none'",
    'frame-ancestors': "'none'",
  });
  expect(headers['X-Content-Type-Options']).toBe('nosniff');
  expect(headers['Referrer-Policy']).toBe('no-referrer');
  expect(headers['X-Frame-Options']).toBe('DENY');
  const features = Object.fromEntries(headers['Permissions-Policy'].split(', ').map(f => f.split('=')));
  expect(Object.keys(features).filter(f => features[f] !== '()').sort()).toEqual(['accelerometer', 'camera', 'gyroscope']);
  for (const f of ['microphone', 'geolocation', 'payment', 'usb', 'display-capture', 'clipboard-read']) expect(features[f], f).toBe('()');
});

test('every header is on the page, a script, a style and a missing page', async ({ witness }) => {
  // Straight from Node: Playwright's own requests would go round the witness.
  const get = (at: string) => fetch(new URL(at, witness.own));
  const page = await get('/');
  expect(page.status).toBe(200);
  const html = await page.text();
  const script = html.match(/src="(\/[^"]+\.js)"/)?.[1], style = html.match(/href="(\/[^"]+\.css)"/)?.[1];
  expect(script, 'a script in the page').toBeTruthy();
  const missing = await get('/no-such-page');
  expect(missing.status).toBe(404);
  const js = await get(script!);
  expect(js.headers.get('content-type')).toContain('javascript');
  const all = [page, missing, js, ...(style ? [await get(style)] : [])];
  for (const res of all) for (const [name, value] of wanted) expect(res.headers.get(name), `${name} on ${res.url}`).toBe(value);
});

test('Chrome understands every header, and they do not get in our way', async ({ page, context, heard }) => {
  await page.goto('/');
  await expect(page.locator('body')).toBeVisible();
  expect(heard.said.filter(s => /unrecogni[sz]ed|policy|invalid|error with/i.test(s))).toEqual([]);

  // Saving a clip made in the page.
  const [download] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['clip'], { type: 'video/mp4' }));
    a.download = 'shoebox.mp4';
    a.click();
  })]);
  expect(download.suggestedFilename()).toBe('shoebox.mp4');

  // X in a new tab. The witness answers for it, so nothing leaves this computer.
  await page.evaluate(() => {
    const a = document.createElement('a');
    a.href = 'http://outside.test/intent';
    a.target = '_blank';
    a.textContent = 'Post on X';
    a.id = 'post';
    document.body.append(a);
  });
  const [tab] = await Promise.all([context.waitForEvent('page'), page.locator('#post').click()]);
  await tab.waitForURL('http://outside.test/intent');
  expect(await tab.evaluate(() => [document.referrer, String(window.opener)]), 'X learns nothing about our page').toEqual(['', 'null']);

  // The camera and tilt are ours to ask for, the microphone is not.
  const may = await page.evaluate(() => {
    const policy = (document as unknown as { featurePolicy: { allowsFeature(f: string): boolean } }).featurePolicy;
    return ['camera', 'accelerometer', 'gyroscope', 'microphone', 'geolocation'].map(f => policy.allowsFeature(f));
  });
  expect(may).toEqual([true, true, true, false, false]);
});

test('no other site can put our page in a frame', async ({ page, witness }) => {
  await page.route('http://outside.test/**', r => r.fulfill({ contentType: 'text/html', body: `<iframe src="${witness.own}/"></iframe>` }));
  const refused = page.waitForEvent('console', m => /frame/i.test(m.text()) && /refused|violates|denied/i.test(m.text()));
  await page.goto('http://outside.test/');
  await refused;
});
