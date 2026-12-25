import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test as base, expect, type ConsoleMessage, type Page } from '@playwright/test';
import secretsFile from './fixtures/secrets.json';
import { Witness, type Sent } from './witness';

export { expect };
export const secrets = secretsFile;

const root = path.resolve(__dirname, '../..');
export const policyFile = JSON.parse(readFileSync(path.join(root, 'security-headers.json'), 'utf8')) as { headers: Record<string, string> };

/* ---------- photos and other files ---------- */

type FileId = keyof typeof secrets.files;
const mime: Record<FileId, string> = {
  green: 'image/jpeg', magenta: 'image/jpeg', svg: 'image/svg+xml', text: 'image/jpeg', empty: 'image/jpeg', huge: 'image/png',
};
export const fixture = (id: FileId) => ({
  name: secrets.files[id], mimeType: mime[id], buffer: readFileSync(path.join(__dirname, 'fixtures', secrets.files[id])),
});
export type Upload = ReturnType<typeof fixture>;

/* ---------- what every test gets ---------- */

/** Everything the page said where someone else could read it: console, uncaught errors, addresses. */
export interface Heard { said: string[]; checks: Promise<void>[] }

export const test = base.extend<{ witness: Witness; heard: Heard }>({
  witness: async ({ baseURL }, run) => {
    const witness = new Witness(new URL(baseURL!).origin);
    await witness.start();
    await run(witness);
    await witness.stop();
  },
  proxy: async ({ witness }, run) => { await run({ server: witness.url }); },
  heard: async ({ page }, run) => {
    const heard: Heard = { said: [], checks: [] };
    page.on('console', m => {
      heard.said.push(`console ${m.type()}: ${m.text()}`);
      heard.checks.push(lookInside(m, heard));
    });
    page.on('pageerror', e => { heard.said.push(`uncaught: ${e.name} ${e.message} ${e.stack ?? ''}`); });
    page.on('framenavigated', f => { heard.said.push(`address: ${f.url()}`); });
    page.on('dialog', d => { heard.said.push(`dialog: ${d.message()}`); void d.dismiss(); });
    await run(heard);
  },
});

/** console.log(file) prints only "File", so look at what was handed over too. */
async function lookInside(m: ConsoleMessage, heard: Heard) {
  for (const arg of m.args()) {
    try {
      const what = await arg.evaluate((v: unknown) => {
        const name = Object.prototype.toString.call(v);
        if (/File|Blob|Image|Canvas|ArrayBuffer|\dArray|DataTransfer/.test(name)) return `picture data ${name}`;
        try { return typeof v === 'object' ? JSON.stringify(v)?.slice(0, 5000) ?? '' : ''; } catch { return ''; }
      });
      if (what) heard.said.push(`console object: ${what}`);
    } catch { /* The page moved on. Its text was already kept. */ }
  }
}

/* ---------- steps ---------- */

export const box = (page: Page) => page.getByTestId('shoebox');

export async function openPage(page: Page) {
  await page.goto('/');
  await expect(box(page), 'the page needs <main data-testid="shoebox">').toBeVisible({ timeout: 10_000 });
  await expect(box(page), 'the sample box is ready').toHaveAttribute('data-state', /^(shut|open)$/, { timeout: 45_000 });
}

/** Starts noting every state the box passes through, so a quick "working" cannot be missed. */
async function noteStates(page: Page) {
  await box(page).evaluate(main => {
    const w = window as unknown as { states: string[]; watching?: MutationObserver };
    w.watching?.disconnect();
    w.states = [];
    w.watching = new MutationObserver(() => {
      const now = main.getAttribute('data-state') ?? '';
      if (w.states.at(-1) !== now) w.states.push(now);
    });
    w.watching.observe(main, { attributes: true, attributeFilter: ['data-state'] });
  });
}
const states = (page: Page) => page.evaluate(() => (window as unknown as { states: string[] }).states.join(' '));

/** Gives the page a good photo and waits until its box is shut and ready to be pulled. */
export async function addPhoto(page: Page, photo: Upload) {
  await noteStates(page);
  await page.getByTestId('photo-input').setInputFiles(photo);
  await expect.poll(() => states(page), { message: 'the photo is worked on, then the box is ready', timeout: 120_000 })
    .toMatch(/working.*(shut|error)/);
  await expect(box(page)).toHaveAttribute('data-state', 'shut');
  await expect(box(page)).toHaveAttribute('data-photo', 'mine');
}

export async function openBox(page: Page) {
  if (await box(page).getAttribute('data-state') === 'open') return;
  await page.getByTestId('seal').press('Enter');
  await expect(box(page)).toHaveAttribute('data-state', 'open', { timeout: 15_000 });
}

/** Changes something in the tray and writes a message. */
export async function edit(page: Page, message: string) {
  await page.getByTestId('tab-paper').click();
  for (const id of ['fold-lotus', 'hue-sky']) {
    await page.getByTestId(id).click();
    await expect(page.getByTestId(id)).toHaveAttribute('aria-pressed', 'true');
  }
  await page.getByTestId('tab-inside').click();
  await page.getByTestId('message').fill(message);
  await expect(page.getByTestId('message')).toHaveValue(message);
}

/** Makes the clip and saves it, as a person on a computer would. */
export async function makeClip(page: Page) {
  await page.getByTestId('send').click();
  const save = page.getByTestId('clip-save');
  await expect(save).toBeVisible({ timeout: 120_000 });
  const [download] = await Promise.all([page.waitForEvent('download'), save.click()]);
  return { name: download.suggestedFilename(), bytes: readFileSync(await download.path()) };
}

/** Drops a file on the page the way a mouse does. Says whether the page took it, so the browser does not open it instead. */
export async function dropFile(page: Page, file: Upload) {
  return box(page).evaluate((main, f) => {
    const bytes = Uint8Array.from(atob(f.data), c => c.charCodeAt(0));
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([bytes], f.name, { type: f.type }));
    const send = (type: string) => !main.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer }));
    send('dragenter');
    const over = send('dragover');
    return send('drop') && over;
  }, { data: file.buffer.toString('base64'), name: file.name, type: file.mimeType });
}

/**
 * How green the middle of the box is, from about -128 (magenta) to 128 (green).
 * The two test photos are tinted, so this says which one is standing in it.
 */
export function greenness(page: Page) {
  return page.getByTestId('box').evaluate(node => {
    const from = node as HTMLCanvasElement, to = document.createElement('canvas');
    to.width = to.height = 32;
    const x = to.getContext('2d')!;
    x.drawImage(from, from.width * 0.3, from.height * 0.3, from.width * 0.4, from.height * 0.4, 0, 0, 32, 32);
    const p = x.getImageData(0, 0, 32, 32).data;
    let sum = 0;
    for (let i = 0; i < p.length; i += 4) sum += p[i + 1] - (p[i] + p[i + 2]) / 2;
    return sum / (p.length / 4);
  });
}

/* ---------- checks. Each gives back a list of problems, so a red test says what leaked ---------- */

/** The name without its ending is enough to recognise a file. */
const privateWords = () => [secrets.marker, secrets.gpsDecimal, ...Object.values(secrets.files).map(f => f.replace(/\.\w+$/, ''))];

function readable(text: string) {
  try { return text + '\n' + decodeURIComponent(text.replace(/\+/g, ' ')); } catch { return text; }
}

/** Private words, or picture data, in a piece of text. */
export function leaksIn(text: string, message = ''): string[] {
  const all = readable(text), found = [...privateWords(), message].filter(w => w && all.toLowerCase().includes(w.toLowerCase()));
  if (/data:(image|video)\//i.test(all)) found.push('a data: picture');
  // 200 letters without a break, holding capitals, small letters and digits: coded bytes, not words.
  const run = all.match(/[A-Za-z0-9+/_-]{200,}/)?.[0];
  if (run && /[A-Z]/.test(run) && /[a-z]/.test(run) && /\d/.test(run)) found.push('a long run of coded bytes');
  if (/(\d{1,3},\s?){60,}/.test(all)) found.push('a long list of byte values');
  return found;
}

export function trafficProblems(sent: readonly Sent[], own: string, message = ''): string[] {
  const problems: string[] = [];
  for (const s of sent) {
    const label = `${s.method} ${s.url.slice(0, 160)}`;
    if (s.kind === 'tunnel') { problems.push(`${label}: opened a socket or a secure connection`); continue; }
    const url = new URL(s.url);
    if (url.origin !== own) problems.push(`${label}: another site`);
    if (s.method !== 'GET') problems.push(`${label}: not a GET`);
    if (s.body) problems.push(`${label}: ${s.body} bytes in the body`);
    // Data can also hide in a GET. Only addresses of files that exist are fine; ?_rsc= is how Next.js names its own.
    if (url.search && !/^\?_rsc=[\w-]{1,24}$/.test(url.search)) problems.push(`${label}: something after the ?`);
    if (s.status >= 400 && url.pathname !== '/favicon.ico') problems.push(`${label}: no such file (${s.status})`);
    const said = [s.url, ...Object.values(s.headers).map(String)].flatMap(t => leaksIn(t, message));
    if (s.headers.cookie) said.push('a cookie');
    for (const what of said) problems.push(`${label}: carries ${what}`);
  }
  return problems;
}

export interface Stored {
  local: Record<string, string>;
  session: Record<string, string>;
  databases: string[];
  files: string[];
  buckets: string[];
  workers: number;
  windowName: string;
  history: string;
  documentCookie: string;
  caches: { cache: string; url: string; method: string; bytes: number; sameAsServed: boolean }[];
}

/** Everything the browser keeps for this site. */
export function readStorage(page: Page): Promise<Stored> {
  return page.evaluate(async () => {
    const all = (s: Storage) => Object.fromEntries(Array.from({ length: s.length }, (_, i) => s.key(i)!).map(k => [k, s.getItem(k)!]));
    const hash = async (b: ArrayBuffer) => new Uint8Array(await crypto.subtle.digest('SHA-256', b)).join();
    const kept: Stored['caches'] = [];
    for (const cache of await caches.keys()) {
      const c = await caches.open(cache);
      for (const request of await c.keys()) {
        const bytes = await (await c.match(request))!.arrayBuffer();
        const served = await fetch(request.url, { cache: 'no-store' }).then(r => r.ok ? r.arrayBuffer() : null, () => null);
        kept.push({ cache, url: request.url, method: request.method, bytes: bytes.byteLength, sameAsServed: !!served && await hash(served) === await hash(bytes) });
      }
    }
    const files: string[] = [];
    const dir = await navigator.storage.getDirectory() as unknown as { keys(): AsyncIterable<string> };
    for await (const name of dir.keys()) files.push(name);
    const nav = navigator as unknown as { storageBuckets?: { keys(): Promise<string[]> } };
    return {
      local: all(localStorage), session: all(sessionStorage),
      databases: (await indexedDB.databases()).map(d => d.name ?? '?'),
      files, buckets: await nav.storageBuckets?.keys() ?? [],
      workers: (await navigator.serviceWorker.getRegistrations()).length,
      windowName: window.name, history: JSON.stringify(history.state) ?? '', documentCookie: document.cookie, caches: kept,
    };
  });
}

const id = (v: unknown) => typeof v === 'string' && /^[a-z]{2,12}$/.test(v);
const shape: Record<string, (v: unknown) => boolean> = {
  fold: id, paper: id, hue: id, edge: id,
  inside: v => Array.isArray(v) && v.length <= 12 && v.every(id),
  count: v => [0, 2, 3, 4, 5, 6].includes(v as number),
  deep: v => typeof v === 'number' && v >= 18 && v <= 70,
  wonky: v => typeof v === 'boolean',
  line: v => typeof v === 'string' && v.length <= 200,
};

/** Only the design under "shoebox-design" and the helper files may be there. Anything unknown is a problem. */
export function storageProblems(kept: Stored, own: string, message?: string): string[] {
  const problems: string[] = [];
  for (const [key, value] of Object.entries(kept.local)) {
    if (key !== 'shoebox-design') { problems.push(`localStorage "${key}" (${value.length} letters)`); continue; }
    let design: Record<string, unknown> = {};
    try { design = JSON.parse(value) as Record<string, unknown>; } catch { problems.push('localStorage "shoebox-design" is not JSON'); }
    for (const k of new Set([...Object.keys(shape), ...Object.keys(design)])) {
      if (!Object.hasOwn(shape, k)) problems.push(`the saved design holds an unknown "${k}"`);
      else if (!shape[k](design[k])) problems.push(`the saved design has a strange "${k}": ${JSON.stringify(design[k])?.slice(0, 80)}`);
    }
    if (message !== undefined && design.line !== message) problems.push('the saved message is not what was typed');
    for (const what of leaksIn(value)) problems.push(`the saved design carries ${what}`);
  }
  for (const [key, value] of Object.entries(kept.session)) problems.push(`sessionStorage "${key}" (${value.length} letters)`);
  for (const name of kept.databases) problems.push(`IndexedDB "${name}"`);
  for (const name of kept.files) problems.push(`private file "${name}"`);
  for (const name of kept.buckets) problems.push(`storage bucket "${name}"`);
  if (kept.workers) problems.push('a service worker');
  if (kept.windowName) problems.push('window.name is used');
  if (kept.documentCookie) problems.push('a cookie');
  for (const what of leaksIn(kept.history)) problems.push(`the history entry carries ${what}`);
  for (const c of kept.caches) {
    const url = new URL(c.url), label = `Cache Storage "${c.cache}" ${url.href.slice(0, 160)}`;
    if (c.cache !== 'shoebox-helper-1') problems.push(`${label}: unknown cache`);
    if (url.origin !== own || url.search || c.method !== 'GET' || !/\.(onnx|wasm)$/.test(url.pathname)) problems.push(`${label}: not a helper file`);
    if (!c.sameAsServed) problems.push(`${label}: its ${c.bytes} bytes are not the file we serve`);
  }
  return problems;
}

/** Waits until the design is saved, then checks everything that is kept. */
export async function expectOnlyDesignKept(page: Page, own: string, message: string) {
  await expect.poll(() => page.evaluate(() => localStorage.getItem('shoebox-design') ?? ''), 'the design is remembered').toContain(JSON.stringify(message).slice(1, -1));
  expect(storageProblems(await readStorage(page), own, message)).toEqual([]);
  expect(await page.context().cookies(), 'no cookies, hidden ones included').toEqual([]);
}

export async function heardProblems(heard: Heard, message = '') {
  await Promise.all(heard.checks);
  return heard.said.flatMap(s => {
    const found = leaksIn(s, message);
    if (s.startsWith('console object: picture data')) found.push('picture data');
    return found.map(what => `${s.slice(0, 160)}: carries ${what}`);
  });
}

/** Places in a file that hold the photo's hidden details, its name, or a piece of the original file. */
export function photoTracesIn(bytes: Buffer, photo: Upload): string[] {
  const found: string[] = [];
  const words = [secrets.marker, photo.name, photo.name.replace(/\.\w+$/, ''), secrets.gpsDecimal, 'GPSLatitude', 'ImageDescription'];
  for (const word of words) for (const as of ['latin1', 'utf16le'] as const) if (bytes.includes(Buffer.from(word, as))) found.push(`${word} (${as})`);
  const [n, d] = secrets.gpsSeconds, big = Buffer.alloc(8), little = Buffer.alloc(8);
  big.writeUInt32BE(n); big.writeUInt32BE(d, 4); little.writeUInt32LE(n); little.writeUInt32LE(d, 4);
  if (bytes.includes(big) || bytes.includes(little)) found.push('the location, as numbers');
  // Where phones and cameras write a place in a video.
  for (const atom of ['\xa9xyz', 'loci', 'com.apple.quicktime.location']) if (bytes.includes(Buffer.from(atom, 'latin1'))) found.push(`a location field (${atom})`);
  const middle = photo.buffer.length >> 1;
  if (bytes.includes(photo.buffer.subarray(middle, middle + 64))) found.push('a piece of the original file');
  return found;
}

/* ---------- ways out of the browser ---------- */

/** Notes every try to use a road that is not a plain request, and everything the policy stopped. */
export async function noteAttempts(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown> & { attempts: string[] };
    w.attempts = [];
    for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'SharedWorker']) {
      const real = w[name] as (new (...a: unknown[]) => object) | undefined;
      if (real) w[name] = new Proxy(real, { construct(t, args, self) { w.attempts.push(name); return Reflect.construct(t, args, self) as object; } });
    }
    for (const [on, name] of [[Navigator.prototype, 'sendBeacon'], [window, 'fetchLater'], [window, 'open']] as unknown as [Record<string, unknown>, string][]) {
      const real = on[name] as ((...a: unknown[]) => unknown) | undefined;
      if (real) on[name] = function (this: unknown, ...args: unknown[]) { w.attempts.push(name); return real.apply(this, args); };
    }
    document.addEventListener('securitypolicyviolation', e => w.attempts.push(`stopped: ${e.effectiveDirective} ${e.blockedURI.slice(0, 120)}`));
  });
}
export const attempts = (page: Page) => page.evaluate(() => (window as unknown as { attempts: string[] }).attempts);
