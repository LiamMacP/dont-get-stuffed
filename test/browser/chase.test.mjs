import assert from 'node:assert/strict';
import test from 'node:test';
import { openGame, playChase, previewGame } from './game.mjs';

test('a self-hosted game can pause, finish and reload a saved chase', { timeout: 90_000 }, async (t) => {
  const page = await openGame(t, await previewGame(t));
  await playChase(page);
});

test('the chase adapts to persistent stalls in stages and respects a manual override', async (t) => {
  const page = await openGame(t, await previewGame(t));
  // Control frame intervals before starting the countdown so the result
  // doesn't depend on the speed or refresh rate of the machine running CI.
  const start = Date.now();
  await page.clock.install({ time: start });
  await page.reload();
  const bufferWidth = () => page.locator('#scene').evaluate((canvas) => canvas.width);
  const titleWidth = await bufferWidth();
  await page.locator('#play').click();
  await page.getByLabel('Course code').fill('SPROUT');
  await page.locator('#village').evaluate((image) => image.decode());
  await page.locator('#start').click();
  await page.clock.pauseAt(start + 60_000);
  await page.locator('#skip').click();
  await page.clock.runFor(2100);
  await page.locator('#stage[data-screen="play"]').waitFor();

  const ground = page.locator('#horizon canvas').last();
  const position = () => ground.evaluate((canvas) => canvas.getBoundingClientRect().left);
  const initial = await bufferWidth();
  await page.clock.fastForward(80);
  await page.clock.runFor(800);
  assert.equal(await bufferWidth(), initial);

  const before = await position();
  for (let i = 0; i < 20; i++) {
    await page.clock.fastForward(33);
    await page.clock.fastForward(16);
  }
  assert.ok((await bufferWidth()) < initial, 'Expected a smaller buffer after repeated stalls');
  assert.notEqual(await position(), before, 'The ground should still scroll at lower resolution');

  const slowFrames = async () => {
    for (let i = 0; i < 90; i++) await page.clock.fastForward(33);
  };
  await slowFrames();
  const fixed = await position();
  await page.clock.runFor(100);
  assert.equal(await position(), fixed);
  await page.locator('#pause').click();
  assert.ok(await page.locator('#steady').isChecked());
  assert.equal(await page.evaluate(() => globalThis.localStorage.getItem('dgs-steady')), null);

  await page.locator('#steady').uncheck();
  await page.locator('#resume').click();
  await slowFrames();
  await page.locator('#pause').click();
  assert.equal(await page.locator('#steady').isChecked(), false);
  await page.locator('#quit').click();
  assert.equal(await bufferWidth(), titleWidth, 'The title should return to full resolution');
  assert.ok(await page.locator('#horizon').isHidden());
});
