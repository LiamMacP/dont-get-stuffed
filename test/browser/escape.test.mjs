import assert from 'node:assert/strict';
import test from 'node:test';
import { Chase } from '../../src/engine/chase.ts';
import { playUntil } from '../play-course.mjs';
import { openGame, previewGame } from './game.mjs';

test('Escape banks one 5 km finish and keeps the goal on replay', { timeout: 90_000 }, async (t) => {
  const run = Chase.newRun(Chase.course('SPROUT'), 0, false, 'escape');
  const { inputs } = playUntil(run, 24776 / 120);
  const page = await openGame(t, await previewGame(t), {
    beforeLoad: (tab) =>
      tab.addInitScript(() => {
        globalThis.requestAnimationFrame = (callback) => {
          globalThis.advance = callback;
          return 1;
        };
      }),
  });
  // A slow connection must not hold up the gate or leave the still results blank.
  const fieldRequest = Promise.withResolvers();
  await page.route('**/field-*.webp', (route) => fieldRequest.promise.then(() => route.continue()));
  await page.locator('#play').evaluate((button) => button.click());
  assert.equal(await page.locator('#endless').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#escape').textContent(), 'Escape');

  // Drive the built game exclusively through the two action buttons at 60 Hz.
  const result = await page.evaluate(async (moves) => {
    const get = (id) => globalThis.document.getElementById(id);
    const screen = () => get('stage').dataset.screen;
    get('escape').click();
    get('courseCode').value = 'SPROUT';
    await get('village').decode();
    get('start').click();
    get('skip').click();
    const field = get('field');
    if (field.hasAttribute('src')) throw new Error('Loaded the finish artwork during the countdown');
    let requested = false;
    let frame = 0;
    const start = globalThis.performance.now();
    const next = () => globalThis.advance(start + (++frame * 1000) / 60);
    while (screen() === 'count' && frame < 160) next();
    for (let step = 0; step < 60 * 211 && screen() !== 'final'; step++) {
      if (step === moves[0]?.[0]) get(moves.shift()[1]).click();
      next();
      if (!requested && field.hasAttribute('src')) {
        if (get('touch').hidden || screen() !== 'play') throw new Error('Field requested too late');
        requested = true;
      }
    }
    if (!requested) throw new Error('Missing finish artwork');
    return get('board').querySelector('h1')?.textContent;
  }, inputs);
  assert.equal(result, 'Escaped!');
  assert.match(await page.locator('#scene').getAttribute('aria-label'), /field/);
  const scenePixel = () =>
    page
      .locator('#scene')
      .evaluate((canvas) =>
        Array.from(canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data),
      );
  const fallback = await scenePixel();
  fieldRequest.resolve();
  await page.locator('#field').evaluate((image) => image.decode());
  assert.notDeepEqual(await scenePixel(), fallback);
  const saved = () => page.evaluate(() => JSON.parse(globalThis.localStorage.getItem('dgs-endless-v1')));
  const first = await saved();
  assert.equal(first.balance, run.cookies);
  assert.equal(first.escapeKids[0].score, run.score);
  assert.equal(first.escapeKids[0].escaped, true);
  assert.equal(first.medals[0].stats.runs, 1);

  // Browsing a different table must not switch the next chase to Endless.
  await page.evaluate(() => {
    const get = (id) => globalThis.document.getElementById(id);
    get('rank').click();
    get('endless').click();
    get('boardAction').click();
    get('sameCourse').click();
    const start = globalThis.performance.now();
    for (let i = 1; i <= 60 * 25 && get('stage').dataset.screen !== 'final'; i++)
      globalThis.advance(start + (i * 1000) / 60);
  });
  assert.equal(await page.locator('#board h1').textContent(), 'Snack time!');
  const replay = await saved();
  assert.deepEqual(replay.kids, []);
  assert.deepEqual(replay.escapeKids, first.escapeKids);
  assert.equal(replay.medals[0].stats.runs, 2);
});
