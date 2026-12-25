// Shows that tests 1 and 2 can fail. First both must pass on the real export, because red
// means nothing if they are always red. Then leaks go into a copy, and each must turn red
// for the right reason. Needs a finished page and a fresh `npm run build`.
//   node tests/privacy/prove-red.mjs [port] [folder with the export]
import { spawn } from 'node:child_process';
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)), port = Number(process.argv[2] ?? 4399);
const site = path.resolve(root, process.argv[3] ?? 'out');
const copy = path.join(root, '.tmp', 'leaky'), stamp = path.join(copy, 'made-by-prove-red.txt');
const url = `http://localhost:${port}`;

const onPhoto = body => `addEventListener('change', e => {
  const file = e.target.files?.[0]; if (!file) return;
  ${body}
}, true);`;
const asPicture = then => `const r = new FileReader(); r.onload = () => { ${then} }; r.readAsDataURL(file);`;
const leaks = [
  { what: 'sends the photo to our own site', spec: '1-requests.spec.ts', reason: /not a GET|bytes in the body/, code: onPhoto(`fetch('/', { method: 'POST', body: file }).catch(() => {});`) },
  { what: 'keeps the photo in localStorage', spec: '2-storage.spec.ts', reason: /localStorage \\?"last/, code: onPhoto(asPicture(`localStorage.setItem('last', r.result);`)) },
  { what: 'keeps the photo in IndexedDB', spec: '2-storage.spec.ts', reason: /IndexedDB \\?"pictures/, code: onPhoto(asPicture(`const o = indexedDB.open('pictures', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('p'); o.onsuccess = () => { o.result.transaction('p', 'readwrite').objectStore('p').put(r.result, 1); };`)) },
];

function clear() {
  if (!existsSync(copy)) return;
  if (!existsSync(stamp)) throw new Error(`${copy} is not mine, so I leave it alone`);
  rmSync(copy, { recursive: true, force: true });
}

const tidy = () => rmSync(path.join(root, '.tmp', 'prove-red'), { recursive: true, force: true });

async function serve(folder) {
  if (await fetch(url).then(() => true, () => false)) throw new Error(`something already answers on ${url}: give me another port`);
  const server = spawn(process.execPath, ['scripts/serve-out.mjs', String(port), folder], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, no) => { server.stdout.once('data', ok); server.once('exit', () => no(new Error('the server did not start'))); });
  return () => new Promise(done => { server.once('exit', done); server.kill(); });
}

function run(specs) {
  return new Promise(done => {
    const test = spawn(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', ...specs.map(s => `tests/privacy/${s}`), '--project=desktop', '--workers=1', '--reporter=line', '--output=.tmp/prove-red'],
      { cwd: root, env: { ...process.env, SHOEBOX_URL: url, FORCE_COLOR: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let said = '';
    test.stdout.on('data', d => said += d); test.stderr.on('data', d => said += d);
    test.once('exit', code => done({ code, said }));
  });
}

async function against(folder, specs) {
  const stop = await serve(folder);
  try { return await run(specs); } finally { await stop(); }
}

let ok = true;
try {
  const honest = await against(site, ['1-requests.spec.ts', '2-storage.spec.ts']);
  if (honest.code !== 0) {
    console.log(honest.said.slice(-3000));
    console.log('NOT PROVED: tests 1 and 2 do not pass on the real page yet, so red would mean nothing.');
    tidy();
    process.exit(2);
  }
  console.log('green  the real page');
  const page = readFileSync(path.join(site, 'index.html'), 'utf8');
  for (const leak of leaks) {
    clear();
    cpSync(site, copy, { recursive: true });
    writeFileSync(stamp, 'A deliberately leaky copy. Safe to delete.\n');
    writeFileSync(path.join(copy, 'leak.js'), leak.code);
    writeFileSync(path.join(copy, 'index.html'), page.replace('</head>', '<script src="/leak.js"></script></head>'));
    const { code, said } = await against(copy, [leak.spec]);
    const red = code !== 0 && leak.reason.test(said);
    ok &&= red;
    console.log(red ? 'red    ' : 'MISSED ', leak.what);
    if (!red) console.log(said.slice(-3000));
  }
} finally { clear(); tidy(); }
console.log(ok ? 'PROVED: each leak was caught, and the leaky copy is gone.' : 'NOT PROVED: a leak got through.');
process.exit(ok ? 0 : 1);
