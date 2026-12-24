import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import { serve } from '../../dist/Family Race/host.cjs';

const players = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1,
  rank: i + 1,
  name: ['Jolly Goose', 'Big Cluck', 'Gravy Dave'][i] ?? 'Turkey ' + (i + 1),
  score: 2840 - i * 100,
  biscuits: 86 - i,
  look: [461, 687, 228][i] ?? i,
  online: true,
  hp: 0,
}));

async function results(t, host) {
  const room = await serve({ ip: '127.0.0.1', port: 0 });
  t.after(() => room.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: 'reduce', hasTouch: true });
  page.setDefaultTimeout(6000);
  const board = { phase: 'results', round: 1, code: 'SPROUT', startAt: 0, players };
  let send;
  await page.routeWebSocket(host ? '**/host-socket' : '**/race', (socket) => {
    send = (message) => socket.send(JSON.stringify(message));
    socket.onMessage((data) => {
      const message = JSON.parse(data);
      if (message.type === 'hello')
        send({ type: 'welcome', board, joinURL: room.joinURL, me: host ? 13 : 4, dashboard: host });
      if (message.type === 'next' && !message.replay)
        send({ type: 'board', board: { ...board, phase: 'waiting', code: '' } });
    });
  });
  await page.goto(host ? room.hostURL : room.joinURL);
  await page.locator('.tvFinal').waitFor();
  await page.evaluate(() => globalThis.document.fonts.ready.then(() => true));
  return { page, show: (rows) => send({ type: 'board', board: { ...board, players: rows } }) };
}

test('the host can see the whole podium, scores and course buttons for 1–12 finishers', async (t) => {
  const { page, show } = await results(t, true);
  const rows = page.locator('.tvFinal li');
  for (let count = 1; count <= players.length; count++) {
    const finishers = players.slice(0, count);
    show(finishers);
    await rows.nth(count - 1).waitFor();
    await rows.nth(count).waitFor({ state: 'detached' });
    assert.equal(await page.locator('.tvFeature li').count(), Math.min(3, count));
    assert.deepEqual(
      await rows.locator('.finishName').allTextContents(),
      finishers.map((p) => p.name),
    );
    assert.deepEqual(
      await rows.locator('.finishPoints').allTextContents(),
      finishers.map((p) => p.score.toLocaleString('en-GB') + ' pts'),
    );
    assert.deepEqual(
      await rows.locator('.tvState').allTextContents(),
      finishers.map((p) => String(p.biscuits)),
    );
  }
  for (const [width, height] of [
    [1280, 720],
    [686, 725],
    [390, 844],
    [320, 480],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height });
    const [first, second, third] = await page
      .locator('.finishPortrait canvas:not(.winnerStars)')
      .evaluateAll((birds) => birds.map((bird) => bird.getBoundingClientRect().toJSON()));
    assert.ok(first.height > Math.min(width, height) * 0.2 && first.height > second.height);
    assert.ok(second.left < first.left && first.right < third.right);
    assert.ok(Math.abs(first.left + first.right - width) < 1);
    const score = await page.locator('.tvTable').boundingBox();
    const step = await page.locator('.finishStep').first().boundingBox();
    const controls = await page.locator('.raceActions').boundingBox();
    assert.ok(step.y + step.height < score.y && score.y + score.height < controls.y);
    assert.ok(
      controls.y + controls.height <= height && controls.x >= 0 && controls.x + controls.width <= width,
    );
    const portraits = await page
      .locator('.tvFinal li canvas:not(.winnerStars)')
      .evaluateAll(async (birds) => {
        const frame = () => new Promise((resolve) => globalThis.requestAnimationFrame(resolve));
        for (let i = 0; i < 8; i++) await frame();
        return birds.map((bird) => {
          const fit = Math.min(bird.clientWidth / 260, bird.clientHeight / 248);
          const target = Math.min(bird.closest('.tvFeature') ? 3 : 1, fit * globalThis.devicePixelRatio);
          const pixels = bird.getContext('2d').getImageData(0, 0, bird.width, bird.height);
          return [target, bird.width / 260, pixels.data.some(Boolean)];
        });
      });
    for (const [target, actual, painted] of portraits) {
      assert.ok(
        actual >= target - 0.01 && actual <= target + 0.26,
        'Fit each podium and table portrait',
      );
      assert.ok(painted);
    }
  }
  await page.locator('#freshRace').click();
  await page.locator('.startingLine').waitFor();
  assert.equal(await page.locator('#raceCode').inputValue(), '');
});

test('shared places stay together and a player can still open their Star pass', async (t) => {
  const { page, show } = await results(t, false);
  await page.setViewportSize({ width: 320, height: 568 });
  assert.equal(await page.locator('.tvTable .finishName').first().textContent(), 'Turkey 4 (you)');
  assert.equal(await page.locator('#repeatRace, #freshRace').count(), 0);
  show([{ ...players[0], name: 'Wide TurkeyW', score: 1234567 }, ...players.slice(1)]);
  await page.getByText('Wide TurkeyW wins!', { exact: true }).waitFor();
  const title = await page.locator('.finishTitle > span').boundingBox();
  const sound = await page.locator('#sound').boundingBox();
  assert.ok(title.y >= sound.y + sound.height);
  assert.equal(await page.locator('.tvFirst .finishPoints').textContent(), '1,234,567 pts');
  const tie = (rank, count) =>
    players.map((p, i) =>
      i >= rank - 1 && i < rank - 1 + count ? { ...p, rank, score: players[rank - 1].score } : p,
    );
  show(tie(3, 2));
  await page.locator('.tvTable [data-rank="3"]').first().waitFor();
  assert.equal(await page.locator('.tvFeature li').count(), 2);
  show(tie(1, 2));
  await page.getByText('Joint winners!', { exact: true }).waitFor();
  assert.equal(await page.locator('.tvFeature .tvFirst').count(), 2);
  show(tie(1, 3));
  await page.locator('.tvFeature').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('.tvTable .tvFirst').count(), 3);
  assert.equal(await page.locator('.tvTable li').count(), 12);
  await page.locator('#starLink').click();
  await page.locator('#passBalance').waitFor();
});
