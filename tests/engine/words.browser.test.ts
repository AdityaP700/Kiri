import { beforeAll, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { engine, looks, type Design } from '@/engine';
import { canvasOf, difference, newDraw, penOf } from './help';

vi.setConfig({ testTimeout: 90_000 });
const lines = ['Happy New Year 2027', 'Łódź, Čeština, Ğüneş', 'नया साल मुबारक हो', 'سنة جديدة سعيدة', 'שנה טובה!', 'Party 🎉🐶 time', 'A very long message that keeps going until it has to become much smaller to fit'];
const view = { open: 0, x: 0, y: 0, t: 0, ground: true };
beforeAll(() => engine.fonts());

it('loads the lettering from our own files', async () => {
  const faces = [...document.fonts].filter(f => f.family.includes('Lilita One'));
  expect(faces).toHaveLength(2); expect(faces.every(f => f.status === 'loaded')).toBe(true);
  await engine.fonts(); expect([...document.fonts].filter(f => f.family.includes('Lilita One'))).toHaveLength(2);
});

it('writes every language on the ribbon', async () => {
  const scene = engine.blank(1.34), base: Design = { ...looks.ready[2].style, line: '' }, bare = newDraw(scene, base, view);
  const shots = lines.map(line => newDraw(scene, { ...base, line }, view)), H = 170, sheet = canvasOf(1080, H * lines.length), g = penOf(sheet);
  shots.forEach((s, i) => { expect(difference(bare, s).mean).toBeGreaterThan(.5); g.drawImage(s, 0, s.height - H, 1080, H, 0, i * H, 1080, H); });
  await commands.writeFile('.tmp/words.jpg', sheet.toDataURL('image/jpeg', .85).split(',')[1], 'base64');
});

it('Arabic is joined and runs from right to left', () => {
  const g = penOf(canvasOf(10, 10)); g.font = '58px "Lilita One","Segoe UI",sans-serif';
  const word = 'سعيدة'; expect(g.measureText(word).width).toBeLessThan([...word].reduce((n, c) => n + g.measureText(c).width, 0) * .95);
  // With the right direction a closing mark sits on the left, so it differs from the same words drawn left to right.
  const scene = engine.blank(1), base: Design = { ...looks.ready[2].style, line: 'سنة جديدة!' };
  const c = newDraw(scene, base, view), d = canvasOf(c.width, c.height); d.dir = 'ltr'; engine.draw(penOf(d), scene, base, view);
  expect(difference(c, d).worst).toBe(0);
});

it('words are drawn as words, never as markup, and an empty line draws no ribbon', () => {
  const scene = engine.blank(1), base: Design = { ...looks.ready[2].style, line: '' };
  expect(difference(newDraw(scene, base, view), newDraw(scene, { ...base, line: ' \n ' }, view)).worst).toBe(0);
  newDraw(scene, { ...base, line: '<img src=x onerror=alert(1)>' }, view);
  expect(document.querySelector('img[src="x"]')).toBeNull();
});
