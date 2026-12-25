import { addPhoto, box, dropFile, edit, expect, fixture, heardProblems, openBox, openPage, test, trafficProblems } from './helpers';

test('8. nothing private goes into the console, an address or an error report', async ({ page, witness, heard }) => {
  test.setTimeout(300_000);
  const message = 'Only for Nani 7Q2ZK';
  await openPage(page);
  await addPhoto(page, fixture('green'));
  await openBox(page);
  await edit(page, message);
  // Errors are where names slip out, so cause two.
  for (const id of ['text', 'huge'] as const) {
    await dropFile(page, fixture(id));
    await expect(page.getByTestId('photo-problem')).toBeVisible({ timeout: 30_000 });
    await expect(box(page)).not.toHaveAttribute('data-state', 'working');
  }
  await page.reload();
  await expect(box(page)).toHaveAttribute('data-photo', 'sample');
  heard.said.push(`title: ${await page.title()}`, `address: ${page.url()}`);
  expect(await heardProblems(heard, message)).toEqual([]);
  expect(trafficProblems(witness.sent, witness.own, message)).toEqual([]);
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe('/');
});
