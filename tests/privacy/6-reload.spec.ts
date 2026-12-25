import { addPhoto, box, edit, expect, fixture, greenness, openBox, openPage, test } from './helpers';

test('6. after a reload the photo is gone and the choices remain', async ({ page }) => {
  test.setTimeout(300_000);
  const message = 'Still here after reload';
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('shoebox-design') ?? '{}') as Record<string, unknown>);
  await openPage(page);
  await addPhoto(page, fixture('green'));
  await openBox(page);
  await edit(page, message);
  await expect.poll(saved).toMatchObject({ fold: 'lotus', hue: 'sky', line: message });
  const before = await saved();

  await page.reload();
  await expect(box(page)).toHaveAttribute('data-photo', 'sample');
  await openBox(page);
  await expect.poll(() => greenness(page), 'no green photo in the box').toBeLessThan(15);
  await expect(page.locator('img[src^="blob:"], img[src^="data:image/jpeg"], video[src^="blob:"]')).toHaveCount(0);
  expect(await saved()).toEqual(before);

  // The person sees their choices again too, with the next photo.
  await addPhoto(page, fixture('magenta'));
  await page.getByTestId('tab-paper').click();
  await expect(page.getByTestId('fold-lotus')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('hue-sky')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('tab-inside').click();
  await expect(page.getByTestId('message')).toHaveValue(message);
});
