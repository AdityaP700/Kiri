import type { Page } from '@playwright/test';
import { addPhoto, box, expect, fixture, openPage, test } from './helpers';

// Under 34 letters, the longest message the reference takes.
const hostile = '<img src=x id=z9 onerror=z9=1>';

async function expectOnlyText(page: Page) {
  await expect(page.locator('#z9, img[src="x"]')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { z9?: unknown }).z9 === 1)).toBe(false);
}

test('9. the test message does run when a page is careless', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(html => { document.body.innerHTML = html; }, hostile);
  await expect(page.locator('#z9')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => (window as unknown as { z9?: unknown }).z9 === 1)).toBe(true);
});

test('9. a message full of markup stays text', async ({ page, witness }) => {
  test.setTimeout(180_000);
  await openPage(page);
  await addPhoto(page, fixture('green'));
  await page.getByTestId('tab-inside').click();
  await page.getByTestId('message').fill(hostile);
  await expect(page.getByTestId('message')).toHaveValue(hostile);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('shoebox-design') ?? '')).toContain('onerror');
  await expectOnlyText(page);
  await page.reload();
  await expect(box(page)).toHaveAttribute('data-photo', 'sample');
  await expectOnlyText(page);
  expect(witness.sent.map(s => new URL(s.url).pathname)).not.toContain('/x');
});

test('9. a saved design full of markup is cleaned', async ({ page, heard }) => {
  await page.addInitScript(html => localStorage.setItem('shoebox-design', JSON.stringify({
    fold: html, paper: 'constructor', hue: '__proto__', inside: [html, 'toString'], count: html, deep: html, edge: html, wonky: html, line: html,
  })), hostile);
  await openPage(page);
  await expect(page.getByTestId('box')).toBeVisible();
  await expectOnlyText(page);
  expect(heard.said.filter(s => s.startsWith('uncaught'))).toEqual([]);
});
