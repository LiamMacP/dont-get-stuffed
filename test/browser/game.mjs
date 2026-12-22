import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, devices, webkit } from 'playwright';
import { preview } from 'vite';

export async function previewGame(t, outDir = 'docs') {
  const server = await preview({
    base: '/games/stuffed/',
    build: { outDir },
    preview: { host: '127.0.0.1', port: 0 },
    logLevel: 'error',
  });
  t.after(() => server.close());
  return server.resolvedUrls.local[0];
}

export async function openGame(t, site, { mobile = false, storageState, beforeLoad } = {}) {
  const browser = await (mobile ? webkit : chromium).launch();
  const errors = [];
  t.after(async () => {
    await browser.close();
    assert.deepEqual(errors, []);
  });
  const page = await browser.newPage({
    ...(mobile ? devices['iPhone 13'] : {}),
    storageState,
  });
  page.setDefaultTimeout(15_000);
  // Keep synthetic visits out of the official site's analytics.
  await page.route('https://static.cloudflareinsights.com/**', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: '' }),
  );
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('requestfailed', (request) => errors.push(request.url() + ' ' + request.failure()?.errorText));
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url() + ' ' + response.status());
  });

  await beforeLoad?.(page);
  const response = await page.goto(site);
  assert.equal(response.status(), 200);
  assert.equal(page.url(), site);
  if (site.startsWith('https://')) {
    assert.ok(
      (await response.body()).equals(readFileSync('docs/index.html')),
      'Browser received stale HTML',
    );
    await page.locator('#homeLinks #motivLink').waitFor();
  }
  return page;
}

export async function checkScore(page, classic = false) {
  const scores = page.getByRole('button', { name: 'Leaderboard', exact: true });
  if (classic) {
    await scores.tap();
    await page.locator('#classic').tap();
  } else await scores.click();
  assert.equal(await page.locator(classic ? '#classic' : '#kids').getAttribute('aria-pressed'), 'true');
  const entry = page.locator('.entry').filter({ hasText: 'Snowball' });
  await entry.waitFor();
  const score = await entry.innerText();
  assert.match(score, /SPROUT/);
  assert.match(score, /\b59 m\b/);
  assert.match(score, /\b119 pts\b/);
}

export async function playChase(page, { mobile = false } = {}) {
  const screen = (name, timeout) =>
    page.locator('#stage[data-screen="' + name + '"]').waitFor({ timeout });
  const press = (button) => (mobile ? button.tap() : button.click());
  await press(page.getByRole('button', { name: 'Play', exact: true }));
  await page.getByLabel('Your leaderboard name').fill('Snowball');
  await page.getByLabel('Course code').fill('SPROUT');
  if (mobile) {
    await page.locator('#classic').tap();
    for (const digit of '2512') await page.locator('#digit' + digit).tap();
    await page.locator('#classic[aria-pressed="true"]').waitFor();
  }
  await press(page.locator('#start'));
  await screen('practice');
  if (mobile) {
    await page.locator('#stage[data-move="jump"] #jump').tap();
    await page.locator('#stage[data-move="slide"] #slide').tap();
    await page.getByRole('button', { name: 'Start chase' }).tap();
  } else await page.getByRole('button', { name: 'Skip tutorial' }).click();
  await screen('play');
  if (mobile) await page.getByRole('button', { name: 'Pause' }).tap();
  else await page.keyboard.press('Escape');
  await screen('pause');
  await press(page.getByRole('button', { name: 'Resume' }));
  await screen('play');
  await screen('final', 45_000);
  assert.match(await page.locator('#sameCourse').innerText(), /SPROUT/);
  assert.match(await page.locator('.scoreRow').innerText(), /\b119\s+pts\b/);
  await page.reload();
  await checkScore(page, mobile);
}
