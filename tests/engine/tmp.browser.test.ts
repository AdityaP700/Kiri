import { it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { engine, looks, type Design } from '@/engine';
import { cutScene, ours, Source } from '@/engine/scene';
import { canvasOf, penOf, newDraw } from './help';
vi.setConfig({ testTimeout: 180_000 });
const TAG = 'after';
const save = (n: string, c: HTMLCanvasElement) => commands.writeFile(`.tmp/${TAG}/${n}.jpg`, c.toDataURL('image/jpeg', .92).split(',')[1], 'base64');
it('render', async () => {
  const done: [string, HTMLCanvasElement][] = [], idx = await (await fetch('/.tmp/d/idx.json')).json(), log: string[] = [];
  const design: Design = { ...looks.ready.find(r => r.id === 'xmas')!.style, inside: [], paper: 'plain', fold: 'envelope', line: '' };
  for (const [n, m] of Object.entries<any>(idx)) {
    const f = new Float32Array(await (await fetch(`/.tmp/d/${n}.f32`)).arrayBuffer()), p = new Uint8ClampedArray(await (await fetch(`/.tmp/d/${n}.rgba`)).arrayBuffer());
    const c = canvasOf(m.w, m.h); penOf(c).putImageData(new ImageData(p, m.w, m.h), 0, 0);
    const at = performance.now(), sc = await cutScene(new Source(c, { d: f, w: m.dw, h: m.dh }), m.w / m.h, design); log.push(`${n} sheets ${sc.sheets} ${Math.round(performance.now() - at)}ms`);
    const a = newDraw(sc, design, { open: 1, x: 0, y: 0, t: 0, ground: true }), b = newDraw(sc, design, { open: 1, x: -.8, y: -.4, t: 0, ground: true });
    const L = ours(sc).layers, H = a.height, s = canvasOf(1500, Math.round(H * 750 / 1080) + 330), g = penOf(s);
    g.fillStyle = '#e0f'; g.fillRect(0, 0, s.width, s.height); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, 750, H * 750 / 1080); g.drawImage(b, 750, 0, 750, H * 750 / 1080);
    L.forEach((l, i) => g.drawImage(l.image, i * 370, s.height - 322, 320 * sc.aspect * .85, 320 * .85));
    await save(n, s); await save(n + '-full', a); sc.dispose(); done.push([n, s]);
  }
  for (const id of ['house', 'boats', 'coffee'] as const) for (const count of [0, 5] as const) { const at = performance.now(), sc = await engine.cutSample(id, { ...design, count }); log.push(id + count + ' sheets ' + sc.sheets + ' ' + Math.round(performance.now() - at) + 'ms'); const s = canvasOf(1500, 1000), g = penOf(s); [0, -.8].forEach((x, i) => { const c = newDraw(sc, { ...design, count }, { open: 1, x, y: x / 2, t: 0, ground: true }); g.drawImage(c, i * 750, 0, 750, c.height * 750 / 1080); }); done.push([id + count, s]); }
  const strip = async (name: string, cols: number, W: number, H: number, names: string[]) => { const c = canvasOf(cols * W, Math.ceil(names.length / cols) * H), g = penOf(c); g.imageSmoothingQuality = 'high'; names.forEach((n, i) => { const s = done.find(d => d[0] === n)?.[1]; if (s) { const k = Math.min(W / s.width, H / s.height); g.drawImage(s, i % cols * W, Math.floor(i / cols) * H, s.width * k, s.height * k); } }); await commands.writeFile('.tmp/' + name + '.jpg', c.toDataURL('image/jpeg', .88).split(',')[1], 'base64'); };
  await strip('s1', 2, 800, 700, ['p-fence', 'p-couple', 'p-walkers', 'p-hair']); await strip('s2', 3, 600, 520, ['p-face', 'p-group', 'p-pet', 'p-landscape', 'p-dark', 'p-flat']); await strip('s3', 3, 600, 520, Object.keys(idx).filter(k => k[0] === 'f')); await strip('s4', 2, 800, 560, ['house0', 'house5', 'boats0', 'boats5', 'coffee0', 'coffee5']);
  await commands.writeFile('.tmp/log.txt', log.join('\n'));
});
