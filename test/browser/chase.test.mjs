import assert from 'node:assert/strict';
import test from 'node:test';
import { openGame, playChase, previewGame } from './game.mjs';

test('a self-hosted game can pause, finish and reload a saved chase', { timeout: 90_000 }, async (t) => {
  const page = await openGame(t, await previewGame(t));
  await playChase(page);
});

async function startTimedChase(t) {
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
  await page.evaluate(() => globalThis.document.fonts.ready.then(() => true));
  await page.locator('#start').click();
  await page.clock.pauseAt(start + 60_000);
  await page.locator('#skip').click();
  await page.clock.runFor(2100);
  await page.locator('#stage[data-screen="play"]').waitFor();
  return { page, bufferWidth, titleWidth };
}

test('score changes leave the other labels alone and forks reuse the scenery', async (t) => {
  const { page } = await startTimedChase(t);
  const bitmap = (id) => page.locator(id).evaluate((canvas) => canvas.toDataURL());
  const labels = await bitmap('#hudLayer');
  const score = await bitmap('#scoreLayer');
  await page.clock.runFor(200);
  assert.ok(await page.locator('#scoreLayer').isVisible());
  assert.ok((await bitmap('#scoreLayer')) !== score);
  assert.ok((await bitmap('#hudLayer')) === labels);

  const layers = await page.locator('#horizon canvas').elementHandles();
  assert.ok(layers.length > 1);
  // Replay the first SPROUT bridge using the same inputs as the engine fixture.
  let elapsed = 280;
  for (const [tick, key] of [
    [280, 'ArrowDown'],
    [550, 'ArrowUp'],
    [780, 'ArrowUp'],
    [970, 'ArrowDown'],
    [1110, 'ArrowDown'],
    [1400, 'ArrowUp'],
  ]) {
    const at = Math.round((tick * 1000) / 120);
    await page.clock.runFor(at - elapsed);
    await page.keyboard.press(key);
    elapsed = at;
  }
  await page.clock.runFor(700);
  assert.match(await page.locator('#announce').textContent(), /Toy Town/);
  for (const layer of layers) assert.ok(await layer.evaluate((canvas) => canvas.isConnected));
});

test('a smooth countdown cannot hide stalls in the first second of play', async (t) => {
  const { page, bufferWidth, titleWidth } = await startTimedChase(t);
  for (let i = 0; i < 13; i++) await page.clock.fastForward(33);
  await page.clock.runFor(400);
  assert.ok((await bufferWidth()) < titleWidth);
});

test('the chase adapts to persistent stalls in stages and respects a manual override', async (t) => {
  const { page, bufferWidth, titleWidth } = await startTimedChase(t);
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
  assert.ok(await page.locator('#scoreLayer').isHidden());
});
