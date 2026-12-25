import { addPhoto, expect, fixture, greenness, openBox, openPage, test } from './helpers';

test('4. after the first box, another photo works with the internet off', async ({ page, context, witness }) => {
  test.setTimeout(300_000);
  await openPage(page);
  await addPhoto(page, fixture('green'));
  await openBox(page);
  await expect.poll(() => greenness(page), 'the green photo stands in the box').toBeGreaterThan(15);

  await context.setOffline(true);
  witness.down = true;
  expect(await page.evaluate(() => fetch('/', { cache: 'no-store' }).then(() => 'reached', () => 'cut off'))).toBe('cut off');

  await addPhoto(page, fixture('magenta'));
  await openBox(page);
  await expect.poll(() => greenness(page), 'the other photo stands in the box').toBeLessThan(-15);
});
