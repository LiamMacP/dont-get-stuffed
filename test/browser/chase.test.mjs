import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { preview } from 'vite';

test('a self-hosted game can pause, finish and reload a saved chase', { timeout: 60_000 }, async (t) => {
  // Serve the same files Pages publishes, mounted below the origin root.
  const site = await preview({
    base: '/games/stuffed/',
    preview: { host: '127.0.0.1', port: 0 },
    logLevel: 'error',
  });
  t.after(() => site.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(8_000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (!response.ok() && response.status() !== 304)
      errors.push(response.status() + ' ' + response.url());
  });
  const screen = (name, timeout) =>
    page.locator('#stage[data-screen="' + name + '"]').waitFor({ timeout });
  await page.goto(site.resolvedUrls.local[0]);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByLabel('Your leaderboard name').fill('Snowball');
  await page.getByLabel('Course code').fill('SPROUT');
  await page.locator('#start').click();
  await screen('practice');
  await page.getByRole('button', { name: 'Skip tutorial' }).click();
  await screen('play');
  await page.keyboard.press('Escape');
  await screen('pause');
  await page.getByRole('button', { name: 'Resume' }).click();
  await screen('play');
  await screen('final', 25_000);
  assert.match(await page.locator('#sameCourse').innerText(), /SPROUT/);
  await page.reload();
  await page.getByRole('button', { name: 'Leaderboard', exact: true }).click();
  const entry = page.locator('.entry').filter({ hasText: 'Snowball' });
  await entry.waitFor();
  assert.match(await entry.innerText(), /119 pts/);
  assert.deepEqual(errors, []);
});
