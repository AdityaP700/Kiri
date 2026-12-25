import { makeLayers } from './layers.js';
import { draw, size, LOOP } from './scene.js';
import { FOLDS, PAPERS, INSIDE, EDGES, HUES, READY, LAYERS, surprise } from './looks.js';

const $ = id => document.getElementById(id), view = $('view'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const year = new Date().getMonth() >= 6 ? new Date().getFullYear() + 1 : new Date().getFullYear();
const LINES = { newyear: `Happy New Year ${year}`, xmas: 'Merry Christmas', plain: 'Wish you were here' };
const SAMPLES = { newyear: ['boats', 'Sample photo: boats at Nagasaki, Getty Open Content.'], xmas: ['coffee', 'Sample photo: coffee, by Rachel Michetti (CC0).'], plain: ['house', 'Sample photo: a Dust Bowl home, Getty Open Content.'] };
const store = { get(k) { try { return localStorage.getItem('shoebox-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('shoebox-' + k, v); } catch {} } };

const line = $('line'), words = $('words');
const S = { ...LAYERS, ...READY.newyear, line: '', year, layers: null, aspect: 1 };
let box = 'newyear', source = null;   // source: the photo and depth map now in the box
let mine = false, openAt = 0, filming = false, ask = 0;
const eye = { x: 0, y: 0, tx: 0, ty: 0, at: -1e9 };

/* photo to layers */
const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const paint = () => new Promise(r => setTimeout(r, 30));
function crop(img, iw, ih) {
  const aspect = Math.max(.75, Math.min(1.34, iw / ih)), cw = Math.min(iw, ih * aspect), ch = cw / aspect;
  const w = Math.round(aspect >= 1 ? 1000 : 1000 * aspect), h = Math.round(w / aspect), c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  const rect = [(iw - cw) / 2, (ih - ch) / (iw < ih ? 2.6 : 2), cw, ch];   // tall photos keep more of the top, where faces are
  x.drawImage(img, ...rect, 0, 0, w, h);
  return { c, aspect, rect };
}
function show(photo, aspect, depth) {
  source = { photo, depth }; S.layers = makeLayers(photo, depth, S); S.aspect = aspect;
  [view.width, view.height] = size(aspect); openAt = performance.now() + 250;
}
const sampleCache = {};
async function sample() {
  const n = ++ask, [name, credit] = SAMPLES[box];
  const [img, dm] = await (sampleCache[name] ??= Promise.all([loadImage(name + '.jpg'), loadImage(name + '-depth.png')]));
  if (n !== ask) return;
  const { c, aspect, rect } = crop(img, img.width, img.height), k = dm.width / img.width;
  const t = document.createElement('canvas'); t.width = Math.round(rect[2] * k); t.height = Math.round(rect[3] * k);
  const x = t.getContext('2d'); x.drawImage(dm, rect[0] * k, rect[1] * k, rect[2] * k, rect[3] * k, 0, 0, t.width, t.height);
  const p = x.getImageData(0, 0, t.width, t.height).data, d = new Float32Array(p.length / 4);
  for (let i = 0; i < d.length; i++) d[i] = p[i * 4] / 255;
  show(c, aspect, { d, w: t.width, h: t.height }); $('credit').textContent = credit;
}

let worker, wait;
function depthOf(photo) {
  worker ??= new Worker(new URL('worker.js', import.meta.url), { type: 'module' });
  const k = 350 / Math.max(photo.width, photo.height), w = Math.round(photo.width * k / 14) * 14, h = Math.round(photo.height * k / 14) * 14;
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.drawImage(photo, 0, 0, w, h);
  const rgba = x.getImageData(0, 0, w, h).data;
  return new Promise((ok, no) => {
    worker.onerror = e => { worker = null; no(new Error(e.message || 'worker')); };
    const w0 = worker; w0.onmessage = ({ data: m }) => {
      if (m.step === 'fetch') busy(`Fetching the scissors, ${Math.round(m.part * 100)}%`, m.part * .8);
      else if (m.step === 'look') busy('Looking at what is near and far', .86);
      else if (m.error) { w0.terminate(); worker = null; no(new Error(m.error)); } else ok({ d: m.depth, w: m.w, h: m.h });
    };
    worker.postMessage({ rgba, w, h }, [rgba.buffer]);
  });
}
function busy(text, part) { $('busy').hidden = !text; $('hint').hidden = !!text; if (text) { $('say').textContent = text; $('bar').firstElementChild.style.width = part * 100 + '%'; } }
function tell(text) { busy(text, 0); $('bar').hidden = true; }

async function take(file) {
  if (!file || wait || filming) return;
  wait = true; $('film').disabled = true; $('bar').hidden = false; busy('Opening the photo', .02);
  try {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { throw Object.assign(new Error('type'), { say: 'This browser cannot open that file. Try a JPG or PNG photo.' }); }
    const { c, aspect } = crop(bmp, bmp.width, bmp.height); bmp.close();
    const depth = await depthOf(c);
    busy('Cutting out the paper', .95); await paint();
    ask++; mine = true; show(c, aspect, depth); mine = true; $('credit').textContent = ''; lastPhoto = c; busy('');
    document.querySelector('.pick').textContent = 'Try another photo'; $('hint').textContent = 'Your photo stays on this device and is never saved or sent.';
  } catch (e) { console.warn(e); tell(e.say || 'That did not work. Check your connection and try once more.'); }
  wait = false; $('film').disabled = false; $('file').value = '';
}
let lastPhoto = null;
$('file').onchange = e => take(e.target.files[0]);
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); take(e.dataTransfer.files[0]); });
addEventListener('paste', e => { const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f) take(f); });

/* the design: every choice in one small object, remembered between visits (never the photo) */
const KEYS = ['fold', 'paper', 'hue', 'inside', 'count', 'deep', 'edge', 'wonky'];
const design = () => Object.fromEntries(KEYS.map(k => [k, k === 'inside' ? [...S.inside] : S[k]]));
const past = [];
let recut = 0;
function change(next, { replay = false, keep = true } = {}) {
  if (filming) return;
  if (keep) { past.push(design()); if (past.length > 60) past.shift(); }
  const cut = next.count !== undefined && next.count !== S.count || next.edge !== undefined && next.edge !== S.edge;
  Object.assign(S, next); dress(); store.set('design', JSON.stringify(design())); $('undo').disabled = !past.length;
  if (replay) openAt = performance.now() + 150;
  if (cut && source) { clearTimeout(recut); recut = setTimeout(() => { S.layers = makeLayers(source.photo, source.depth, S); pane(); }, 30); }
}
function dress() {
  const h = HUES[S.hue]; for (const [k, v] of [['bg', h.ground], ['ink', h.ink], ['go', h.go], ['goink', h.goink], ['soft', h.soft]]) document.documentElement.style.setProperty('--' + k, v);
  pane();
}
$('undo').onclick = () => { if (past.length) change(past.pop(), { replay: true, keep: false }); };
$('surprise').onclick = () => change(surprise(S), { replay: true });
function setBox(b) {
  if (filming) return;
  const plainLine = !S.line || Object.values(LINES).includes(S.line); box = b; store.set('box', b);
  const { name, ...r } = READY[b]; change({ ...LAYERS, ...r, inside: [...r.inside] }, { replay: true });
  if (plainLine) { S.line = LINES[b]; line.value = S.line; }
  if (!mine) sample();
}

/* the panel */
const TABS = { start: 'Start', fold: 'Fold', colour: 'Colour', inside: 'Inside', layers: 'Layers' };
let tab = 'start';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const choice = (id, label, on, act) => { const b = el('button', { type: 'button', id, textContent: label, onclick: act }); b.setAttribute('aria-pressed', on); return b; };
const group = (title, kids, cls = 'set') => { const f = el('fieldset', {}, el('legend', { textContent: title }), el('div', { className: cls }, ...kids)); return f; };
const pickOne = (key, list, opt) => Object.entries(list).map(([k, label]) => choice(`${key}-${k}`, label, S[key] === k, () => change({ [key]: k }, opt)));
$('tabs').append(...Object.entries(TABS).map(([k, label]) => { const b = el('button', { type: 'button', id: 'tab-' + k, textContent: label, onclick: () => { tab = k; pane(); } }); b.setAttribute('role', 'tab'); return b; }));
$('tabs').onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const ks = Object.keys(TABS); tab = ks[(ks.indexOf(tab) + d + ks.length) % ks.length]; pane(); $('tab-' + tab).focus(); };
let big;
function foldPicture(k) {   // a half-open box, drawn by the same code as the real one
  big ??= el('canvas', { width: 1080, height: 1080 }); const c = el('canvas', { width: 220, height: 200 });
  const g = big.getContext('2d'); draw(g, { ...S, fold: k, inside: [], line: '', aspect: 1.08, layers: [blank] }, { open: k === 'lotus' ? .42 : .3, x: 0, y: 0, t: 0, ground: false });
  c.getContext('2d').drawImage(big, 60, 60, 960, 873, 0, 0, 220, 200); return c;
}
const blank = { image: el('canvas', { width: 2, height: 2 }), shadow: null };
{ const g = blank.image.getContext('2d'); g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 2, 2); }
function pane() {
  for (const k in TABS) { const b = $('tab-' + k), on = k === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; }
  const was = document.activeElement?.closest?.('#pane') && document.activeElement.id, P = $('pane');
  P.setAttribute('aria-labelledby', 'tab-' + tab);
  const parts = {
    start: () => [group('Ready-made boxes', Object.entries(READY).map(([k, r]) => choice('ready-' + k, r.name, box === k && ['fold', 'paper', 'hue'].every(x => S[x] === r[x]) && String(S.inside) === String(r.inside), () => setBox(k)))),
      el('p', { textContent: 'Start from one of these, or press Surprise me, then change anything in the other tabs.' }), words],
    fold: () => [group('How it opens', Object.entries(FOLDS).map(([k, label]) => { const b = choice('fold-' + k, '', S.fold === k, () => change({ fold: k }, { replay: true })); b.append(foldPicture(k), label); return b; }), 'folds'), group('Paper', pickOne('paper', PAPERS))],
    colour: () => [group('Colour', Object.entries(HUES).map(([k, h]) => { const b = choice('hue-' + k, '', S.hue === k, () => change({ hue: k })); b.append(el('i', {}, ...[h.ground, h.out, h.inn, h.wall].map(c => { const s = el('b'); s.style.background = c; return s; })), h.name); return b; }), 'hues')],
    inside: () => [group('Inside the box, pick as many as you like', [...Object.entries(INSIDE).map(([k, label]) => choice('in-' + k, label, S.inside.includes(k), () => change({ inside: S.inside.includes(k) ? S.inside.filter(x => x !== k) : [...S.inside, k] })))])],
    layers: () => {
      const deep = el('input', { type: 'range', id: 'deep', min: 18, max: 70, value: S.deep }); let first = true;
      deep.oninput = () => { if (first) { past.push(design()); $('undo').disabled = false; first = false; } S.deep = +deep.value; };
      deep.onchange = () => { store.set('design', JSON.stringify(design())); first = true; };
      const got = S.layers?.length, short = S.count && got && got < S.count;
      return [group('Sheets of paper', [0, 2, 3, 4, 5, 6].map(n => choice('count-' + n, n || 'Auto', S.count === n, () => change({ count: n })))), ...(short ? [el('p', { className: 'small', textContent: `This photo only splits into ${got}.` })] : []),
        el('div', {}, Object.assign(el('label', { className: 'lab', textContent: 'Depth of the box' }), { htmlFor: 'deep' }), deep),
        group('Paper edge', pickOne('edge', EDGES)), group('Standing', [choice('stand-0', 'Straight', !S.wonky, () => change({ wonky: false })), choice('stand-1', 'Wonky', S.wonky, () => change({ wonky: true }))])];
    }
  }[tab]();
  P.replaceChildren(...parts); if (was) $(was)?.focus({ preventScroll: true });
}
$('form').onsubmit = e => e.preventDefault();
line.oninput = e => { S.line = e.target.value; store.set('line', S.line); };
$('again').onclick = () => { if (!filming) openAt = performance.now() + 250; };

/* looking around: mouse, finger, phone tilt */
const aim = (x, y) => { eye.tx = Math.max(-1, Math.min(1, x)); eye.ty = Math.max(-1, Math.min(1, y)); eye.at = performance.now(); };
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { const r = view.getBoundingClientRect(); aim((e.clientX - r.left - r.width / 2) / (r.width * .6), (e.clientY - r.top - r.height / 2) / (r.height * .6)); }
});
let from = null;
$('stage').addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { from = [e.clientX, e.clientY, eye.x, eye.y]; $('stage').setPointerCapture(e.pointerId); } });
$('stage').addEventListener('pointermove', e => { if (from && e.pointerType !== 'mouse') aim(from[2] + (e.clientX - from[0]) / 110, from[3] + (e.clientY - from[1]) / 160); });
for (const n of ['pointerup', 'pointercancel']) $('stage').addEventListener(n, () => from = null);

let base = null, felt = false;
function onTilt(e) {
  if (e.gamma == null) return;
  felt = true; base ??= [e.beta, e.gamma];
  base[0] += (e.beta - base[0]) * .004; base[1] += (e.gamma - base[1]) * .004;   // settles to however the phone is held
  aim((e.gamma - base[1]) / 22, (e.beta - base[0]) / 26);
}
async function startTilt() {
  if (wait || filming) return;
  try {
    if (inClaude) {
      const p = await claude.use('permissions');
      if (p) { if (lastPhoto) try { sessionStorage.setItem('shoebox-photo', lastPhoto.toDataURL('image/jpeg', .85)); } catch {} await p.request(['motion']); sessionStorage.removeItem('shoebox-photo'); }
    }
    if (typeof DeviceOrientationEvent.requestPermission === 'function' && await DeviceOrientationEvent.requestPermission() !== 'granted') throw 0;
  } catch { try { sessionStorage.removeItem('shoebox-photo'); } catch {} return tell('Tilt is not available here. Drag the box with your finger instead.'); }
  listen(true);
}
function listen(loud) {
  addEventListener('deviceorientation', onTilt);
  setTimeout(() => { if (felt) $('tilt').hidden = true; else if (loud) tell('Tilt is not available here. Drag the box with your finger instead.'); }, 1200);
}
const inClaude = !!window.claude?.use;
if (matchMedia('(pointer:coarse)').matches && window.DeviceOrientationEvent) {
  $('tilt').hidden = false; $('tilt').onclick = startTilt;
  if (typeof DeviceOrientationEvent.requestPermission !== 'function') listen(false);
}

/* the loop */
const ease = x => x * x * (3 - 2 * x);
function frame(now) {
  requestAnimationFrame(frame);
  if (!S.layers || filming) return;
  if (now - eye.at > 2600 && !still) { eye.tx = .75 * Math.sin(now / 1500); eye.ty = .35 * Math.sin(now / 2100); }
  eye.x += (eye.tx - eye.x) * .09; eye.y += (eye.ty - eye.y) * .09;
  draw(view.getContext('2d'), S, { open: still ? 1 : Math.max(0, Math.min(1, (now - openAt) / 2100)), x: eye.x, y: eye.y, t: still ? 1.3 : now / 1000 % LOOP, ground: false });
}
requestAnimationFrame(frame);

/* the clip: opens, looks around, folds shut, so it loops without a jump */
export function clipFrame(t) {
  const open = t < 4 ? Math.max(0, Math.min(1, (t - .25) / 1.9)) : 1 - Math.max(0, Math.min(1, (t - 6.5) / 1.35));
  const look = Math.max(0, Math.min(1, (t - 1.4) / .8)) * Math.max(0, Math.min(1, (7.2 - t) / .8)), a = (t - 1.4) / 5.4 * Math.PI * 2;
  return { open, x: ease(look) * Math.sin(a) * .95, y: ease(look) * Math.sin(a * 2) * .35, t: t % LOOP, ground: true };
}
let clip = null;
$('film').onclick = async () => {
  if (filming || !S.layers) return;
  const type = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.4D0028', 'video/mp4;codecs=avc1.42E028', 'video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find(t => window.MediaRecorder?.isTypeSupported(t));
  if (!type || !view.captureStream) return tell('This browser cannot record clips. Chrome or Edge can.');
  filming = true; document.querySelectorAll('#form button,#form input').forEach(b => { b.dataset.off = +b.disabled; b.disabled = true; });
  const label = $('film').textContent, x = view.getContext('2d'); draw(x, S, clipFrame(0));
  const rec = new MediaRecorder(view.captureStream(30), { mimeType: type, videoBitsPerSecond: 6e6 }), bits = [];
  rec.ondataavailable = e => e.data.size && bits.push(e.data);
  const ended = new Promise(r => rec.onstop = r); let start, lost = false;
  rec.start();
  await new Promise(ok => {
    const quit = () => { if (document.hidden) { lost = true; ok(); } }; document.addEventListener('visibilitychange', quit, { once: true });
    requestAnimationFrame(function step(now) {
      start ??= now; const t = (now - start) / 1000;
      if (lost) return;
      if (t >= LOOP) { document.removeEventListener('visibilitychange', quit); return ok(); }
      draw(x, S, clipFrame(t)); $('film').textContent = `Filming, ${Math.ceil(LOOP - t)}`; requestAnimationFrame(step);
    });
  });
  rec.stop(); await ended;
  filming = false; document.querySelectorAll('#form button,#form input').forEach(b => b.disabled = b.dataset.off === '1'); $('film').textContent = label; openAt = -1e9;
  if (lost) return tell('The page was hidden while filming, so the clip stopped. Try once more.');
  const mp4 = type.includes('mp4'); clip = new File(bits, 'shoebox.' + (mp4 ? 'mp4' : 'webm'), { type: type.split(';')[0] });
  URL.revokeObjectURL($('clip').src); $('clip').src = URL.createObjectURL(clip);
  $('clipnote').textContent = mp4 ? 'Ready for WhatsApp, X and Instagram.' : 'This browser made a WebM file, which WhatsApp may refuse. Chrome or Edge makes an MP4.';
  $('send').hidden = inClaude || !navigator.canShare?.({ files: [clip] });
  $('save').classList.toggle('go', $('send').hidden); $('done').showModal();
};
$('send').onclick = () => navigator.share({ files: [clip] }).catch(e => { if (e.name !== 'AbortError') $('clipnote').textContent = 'Sharing did not open. Save the clip instead.'; });
const saver = inClaude ? claude.use('downloads') : null;
$('save').onclick = async () => {
  if (!inClaude) { const a = document.createElement('a'); a.href = $('clip').src; a.download = clip.name; return a.click(); }
  const d = await saver;
  if (!d) return void ($('clipnote').textContent = 'Saving is not available in this view. Open the page in a browser.');
  try { await d.save({ filename: clip.name, data: clip }); $('clipnote').textContent = 'Saved.'; }
  catch (e) { $('clipnote').textContent = e?.code === 'declined' ? 'Not saved.' : e?.code === 'host_unavailable' ? 'This app cannot save files. Open the page in a browser to save it.' : 'It could not be saved here. Try again.'; }
};
$('close').onclick = () => $('done').close(); $('done').onclose = () => $('clip').pause();

/* start */
S.line = store.get('line') || ''; line.value = S.line;
Promise.allSettled([document.fonts.load('80px "Lilita One"', 'Happy 2027')]);
box = READY[store.get('box')] ? store.get('box') : 'newyear';
{ // bring back the last design, ignoring anything this version does not know
  let d = null; try { d = JSON.parse(store.get('design')); } catch {}
  const ok = d && FOLDS[d.fold] && PAPERS[d.paper] && HUES[d.hue] && EDGES[d.edge] && Array.isArray(d.inside);
  const { name, ...r } = READY[box];
  Object.assign(S, LAYERS, r, ok ? { ...d, inside: d.inside.filter(k => INSIDE[k]), count: [0, 2, 3, 4, 5, 6].includes(d.count) ? d.count : 0, deep: Math.max(18, Math.min(70, +d.deep || 44)), wonky: !!d.wonky } : {});
}
S.inside = [...S.inside]; if (!S.line) S.line = LINES[box]; line.value = S.line; dress(); sample();
try { const kept = sessionStorage.getItem('shoebox-photo'); if (kept) { sessionStorage.removeItem('shoebox-photo'); const b = atob(kept.split(',')[1]), u = Uint8Array.from(b, c => c.charCodeAt(0)); take(new Blob([u], { type: 'image/jpeg' })); } } catch {}
window.shoebox = { S, draw, clipFrame, view, change, get source() { return source; } };
