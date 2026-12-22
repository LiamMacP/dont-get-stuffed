import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { serve } from '../../dist/Family Race/host.cjs';

test(
  'the packaged host can race, finish and reopen the QR lobby with two TV displays',
  { timeout: 50000 },
  async (t) => {
    const room = await serve({ ip: '127.0.0.1', port: 0 });
    t.after(() => room.close());
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const errors = [];
    async function open(path) {
      const page = await browser.newPage({ reducedMotion: 'reduce' });
      page.setDefaultTimeout(15000);
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      await page.goto(room.joinURL + path);
      return page;
    }
    const host = await open('host');
    await host.locator('#hostOnly').click();
    const tv = await open('live');
    const second = await open('dashboard');
    for (const display of [tv, second]) {
      await display.locator('.invitation img').waitFor();
      assert.equal(await display.locator('#board button').count(), 0);
    }
    for (const name of ['Wing Crosby', 'Gravy Dave']) {
      const page = await open('');
      await page.locator('#start:enabled').waitFor();
      await page.locator('#name').fill(name);
      await page.locator('#start').click();
      await page.locator('#readyRace').click();
    }
    await host.locator('#raceCode').fill('SPROUT');
    await host.locator('#startRace').click();
    await tv.locator('.tvScores h1').filter({ hasText: 'Starting in' }).waitFor();
    for (const display of [tv, second]) {
      await display.locator('.tvGap').waitFor();
      assert.equal(await display.locator('.tvScores li').count(), 2);
      assert.equal(await display.locator('.tvGap b').textContent(), 'Tied!');
      assert.equal(await display.locator('.tvScores header span').last().textContent(), 'SPROUT');
      assert.equal(await display.locator('#board button').count(), 0);
    }
    // The two idle players are caught together. Both should win, and the
    // host alone should be able to set up another race.
    await host.locator('#repeatRace').waitFor();
    for (const display of [tv, second]) {
      await display.locator('.tvFinal').waitFor();
      assert.equal(await display.locator('#board h1').textContent(), 'Joint winners!');
      assert.equal(await display.locator('.tvFeature .tvFirst').count(), 2);
      assert.equal(await display.locator('.tvState [href="#i-biscuit"]').count(), 2);
      assert.equal(await display.locator('#board button').count(), 0);
    }
    await host.locator('#repeatRace').click();
    for (const display of [tv, second]) {
      await display.locator('.invitation img').waitFor();
      assert.equal(await display.locator('#raceRows li').count(), 2);
    }
    assert.deepEqual(errors, []);
  },
);

test('a full TV board follows compact updates, shared places and the podium', async (t) => {
  const room = await serve({ ip: '127.0.0.1', port: 0 });
  t.after(() => room.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 768, height: 1024 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(6000);
  const players = Array.from({ length: 12 }, (_, i) => ({
    id: i + 1,
    rank: i + 1,
    name: ['Wing Crosby', 'Gravy Dave', 'Cran Barry'][i] ?? 'Turkey ' + (i + 1),
    score: 2510 - 30 * i,
    hp: i < 4 ? 3 : 0,
    look: i * 53,
    online: i !== 3,
    biscuits: 150 - i,
  }));
  const board = { phase: 'racing', round: 3, code: 'SPROUT', startAt: 0, players };
  let send;
  await page.routeWebSocket('**/display', (socket) => {
    send = (message) => socket.send(JSON.stringify(message));
    socket.onMessage((data) => {
      if (JSON.parse(data).type === 'hello') send({ type: 'welcome', joinURL: room.joinURL, board });
    });
  });
  await page.goto(room.joinURL + 'dashboard');
  await page.locator('.tvGap').waitFor();
  assert.equal(await page.locator('.tvGap b').textContent(), '30 pts');
  assert.equal(await page.locator('.tvScores li').count(), 12);
  assert.equal(await page.locator('.tvState').filter({ hasText: 'Offline' }).count(), 1);
  assert.equal(await page.locator('.tvState').filter({ hasText: 'Caught' }).count(), 8);
  await page.evaluate(() => globalThis.document.fonts.ready.then(() => true));
  const code = await page.locator('.tvScores header span').last().boundingBox();
  const full = await page.locator('#fullscreen').boundingBox();
  assert.ok(
    !full || code.x + code.width <= full.x || code.y >= full.y + full.height,
    'Course code overlaps fullscreen',
  );

  const update = () =>
    send({
      type: 'standings',
      round: 3,
      rows: players.map((p) => [p.id, p.hp, p.score, p.rank, p.biscuits]),
    });
  players[1].score = players[0].score;
  players[1].rank = 1;
  update();
  await page.getByText('Joint leaders', { exact: true }).waitFor();
  players[1].score += 10;
  players.sort((a, b) => b.score - a.score);
  players[1].rank = 2;
  update();
  await page.getByText('Gravy Dave leads!', { exact: true }).waitFor();
  assert.equal(await page.locator('.tvGap b').textContent(), '10 pts');
  assert.equal(await page.locator('.tvFeature .tvName').first().innerText(), '1.\u00a0Gravy Dave');
  send({ type: 'board', board: { ...board, phase: 'results' } });
  await page.locator('.tvFinal').waitFor();
  assert.equal(await page.locator('.tvFeature li').count(), 3);
  assert.equal(await page.locator('.tvTable li').count(), 9);
  assert.equal(
    await page.locator('.tvFeature .tvState').first().getAttribute('aria-label'),
    '149 biscuits',
  );
});
