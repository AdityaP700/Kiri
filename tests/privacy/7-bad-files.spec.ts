import { box, dropFile, expect, fixture, openBox, openPage, test, type Upload } from './helpers';

const bad: [string, Upload][] = [
  ['an SVG with a script', fixture('svg')],
  ['an SVG that says it is a JPEG', { ...fixture('svg'), name: 'really-a-card.jpg', mimeType: 'image/jpeg' }],
  ['a text file renamed to .jpg', fixture('text')],
  ['an empty file', fixture('empty')],
  ['an enormous image', fixture('huge')],
];

for (const [what, file] of bad) test(`7. ${what} is refused kindly`, async ({ page }) => {
  await openPage(page);
  // Counts the longest time the page could not react.
  await page.evaluate(() => {
    const w = window as unknown as { longest: number };
    let last = performance.now();
    w.longest = 0;
    setInterval(() => { const now = performance.now(); w.longest = Math.max(w.longest, now - last); last = now; }, 20);
  });
  expect(await dropFile(page, file), 'the page takes the drop, so the browser does not open the file').toBe(true);

  const problem = page.getByTestId('photo-problem');
  await expect(problem).toBeVisible({ timeout: 30_000 });
  await expect(problem).toHaveAttribute('role', 'alert');
  const words = (await problem.innerText()).trim();
  expect(words.length, 'a sentence that helps').toBeGreaterThan(20);
  expect(words).not.toMatch(/exception|undefined|null|NaN|unsupported-file|failed to|decode|\bcode\b|invalid|\[object/i);
  expect(words.toLowerCase()).not.toContain(file.name.toLowerCase());

  await expect(box(page)).toHaveAttribute('data-photo', 'sample');
  expect(await page.evaluate(() => (window as unknown as { longest: number }).longest), 'longest freeze in ms').toBeLessThan(1000);
  expect(await page.evaluate(() => 'svgScriptRan' in window), 'the script inside the file ran').toBe(false);
  await openBox(page); // And everything still works.
});
