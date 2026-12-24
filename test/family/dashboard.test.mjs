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
    const soloArt = [];
    async function open(path) {
      const page = await browser.newPage({ reducedMotion: 'reduce' });
      page.setDefaultTimeout(15000);
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('request', (r) => {
        if (/\/(cover|portrait|roast|carrot|field)-/.test(r.url())) soloArt.push(r.url());
      });
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      await page.goto(room.joinURL + path);
      return page;
    }
    const host = await open('host');
    await host.locator('#hostOnly').click();
    await host.getByText('Waiting for players', { exact: true }).waitFor();
    await host.locator('#raceCode').fill('SPROUT');
    assert.ok(await host.locator('#startRace').isDisabled());
    const tv = await open('live');
    const second = await open('dashboard');
    for (const display of [tv, second]) {
      await display.locator('.invitation img').waitFor();
      assert.equal(await display.locator('#board button').count(), 0);
    }
    const players = [];
    for (const name of ['Wing Crosby', 'Gravy Dave']) {
      const page = await open('');
      players.push(page);
      await page.locator('#start:enabled').waitFor();
      await page.locator('#name').fill(name);
      await page.locator('#start').click();
      await page.locator('#raceRows .mine').getByText('Choosing').waitFor();
      await page.locator('#readyRace').click();
      await page.locator('#raceRows .mine').getByText('Ready').waitFor();
    }
    await tv.getByText('Everyone’s ready!', { exact: true }).waitFor();
    assert.equal(await host.locator('#raceCode').inputValue(), 'SPROUT');
    // Record the recovery arc on the actual play surface, including when
    // reduced motion keeps the ring full for the whole second.
    const scene = players[0].locator('#scene');
    await scene.evaluate((canvas) => {
      const context = canvas.getContext('2d');
      const stage = canvas.closest('#stage');
      const clear = context.clearRect;
      let paints = 0;
      context.clearRect = function (...args) {
        if (stage.dataset.screen === 'count') paints++;
        return clear.apply(this, args);
      };
      const observer = new globalThis.MutationObserver(() => {
        if (stage.dataset.screen !== 'count') return;
        observer.disconnect();
        canvas.dataset.beforeFrame = String(paints);
        globalThis.requestAnimationFrame(() => {
          canvas.dataset.firstFrame = String(paints);
          context.clearRect = clear;
        });
      });
      observer.observe(stage, { attributes: true, attributeFilter: ['data-screen'] });
      const ellipse = context.ellipse;
      context.ellipse = function (...args) {
        if (args[2] === 122 && args[5] === -Math.PI / 2) canvas.dataset.recovery = 'visible';
        return ellipse.apply(this, args);
      };
    });
    await host.locator('#startRace').click();
    await tv.locator('.tvScores h1').filter({ hasText: 'Starting in' }).waitFor();
    await players[0].locator('#scene[data-first-frame]').waitFor();
    assert.equal(await scene.getAttribute('data-before-frame'), '0', 'Race message painted the scene');
    assert.equal(await scene.getAttribute('data-first-frame'), '1', 'Missing or duplicate first paint');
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
    assert.deepEqual(soloArt, [], 'The lobby and race should only load multiplayer artwork');
    assert.equal(await scene.getAttribute('data-recovery'), 'visible', 'Missing recovery ring');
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
      assert.equal(await display.locator('.lineSummary #raceInfo').innerText(), 'Round 2');
    }
    assert.deepEqual(errors, []);
  },
);

test('the starting line keeps outfits and host controls in sync on phones', async (t) => {
  const room = await serve({ ip: '127.0.0.1', port: 0 });
  t.after(() => room.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const mobile = { viewport: { width: 375, height: 667 }, hasTouch: true };
  const host = await browser.newPage(mobile);
  const guest = await browser.newPage(mobile);
  host.setDefaultTimeout(5000);
  guest.setDefaultTimeout(5000);
  await host.goto(room.hostURL);
  // The poster is still available when a player actually visits the title.
  await host.locator('#back').click();
  await host.locator('#keyArt').evaluate((img) => img.decode());
  await host.locator('#play').click();
  await host.locator('#start:enabled').waitFor();
  await host.locator('#name').fill('Sprout');
  await host.locator('#start').click();
  await host.locator('#raceRows .mine').getByText('Host').waitFor();
  const code = await host.locator('#raceCode').boundingBox();
  const start = await host.locator('#startRace').boundingBox();
  assert.ok(code.x + code.width < start.x && start.x + start.width <= mobile.viewport.width);
  assert.equal(await host.locator('#tvLink').getAttribute('href'), room.joinURL + 'live');

  await guest.goto(room.joinURL);
  await guest.locator('#start:enabled').waitFor();
  await guest.locator('#name').fill('Wing Crosby');
  // The scenery is wider than the phone. Scrolling a control into view
  // should move only the menu, never the entire play surface.
  await guest.locator('#horizon canvas').first().waitFor();
  await guest.locator('#rollName').evaluate((button) => {
    button.scrollIntoView({ block: 'nearest', inline: 'center' });
  });
  assert.equal(await guest.locator('#stage').evaluate((stage) => stage.scrollLeft), 0);
  // Sample the real mouse click after the join handler, before either
  // the next frame or a fast host reply can replace the button.
  await guest.locator('#start').evaluate((button) => {
    button.addEventListener('click', () => {
      const { filter, scale, translate } = globalThis.getComputedStyle(button);
      globalThis.joinPress = { disabled: button.disabled, filter, scale, translate };
    });
  });
  await guest.locator('#start').click();
  assert.deepEqual(await guest.evaluate(() => globalThis.joinPress), {
    disabled: true,
    filter: 'none',
    scale: 'none',
    translate: 'none',
  });
  await host.getByText('1 of 2 ready', { exact: true }).waitFor();
  await guest.waitForFunction(() =>
    ['scoreLayer', 'hudLayer'].every((id) => {
      const layer = globalThis.document.getElementById(id);
      return layer.hidden && layer.width > 1;
    }),
  );
  const wing = host.locator('#raceRows li').filter({ hasText: 'Wing Crosby' });
  const firstLook = await wing.locator('canvas').getAttribute('data-bird');
  await guest.locator('#editRunner').click();
  await guest.locator('#dressUp').click();
  await guest.locator('#nextHat').click();
  await guest.locator('#outfitDone').click();
  await guest.locator('#start').click();
  const newLook = await guest.locator('#raceRows .mine canvas').getAttribute('data-bird');
  assert.notEqual(newLook, firstLook);
  await wing.locator('canvas[data-bird="' + newLook + '"]').waitFor();
  await guest.locator('#readyRace').click();
  await host.locator('#startRace:enabled').waitFor();
  await guest.locator('#readyRace[aria-pressed="true"]').click();
  await host.locator('#startRace:disabled').waitFor();
  await host.locator('#hostOnly').click();
  await host.getByText('Join as a player').waitFor();
  await host.getByRole('button', { name: 'Remove Wing Crosby' }).click();
  await host.getByText('Waiting for players', { exact: true }).waitFor();
  await guest.locator('#picker').waitFor();
});

test(
  'a twelfth player reuses portraits through edits and a burst of roster changes',
  { timeout: 15000 },
  async (t) => {
    const room = await serve({ ip: '127.0.0.1', port: 0 });
    t.after(() => room.close());
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      hasTouch: true,
    });
    page.setDefaultTimeout(5000);
    await page.addInitScript(() => {
      const idle = [];
      globalThis.requestIdleCallback = (fn) => idle.push(fn);
      globalThis.finishPreparation = () => {
        while (idle.length) idle.shift()();
      };
      // A cached first frame copies a still. A freshly drawn portrait
      // clears its canvas first. Ignore all subsequent animation frames.
      const first = (globalThis.firstPaints = new Map());
      const proto = globalThis.CanvasRenderingContext2D.prototype;
      for (const method of ['clearRect', 'drawImage']) {
        const draw = proto[method];
        proto[method] = function (...args) {
          if (this.canvas.closest('#raceRows') && !first.has(this.canvas))
            first.set(this.canvas, method);
          return draw.apply(this, args);
        };
      }
    });
    const players = Array.from({ length: 11 }, (_, i) => ({
      id: i + 1,
      name: 'Bird ' + i,
      look: i * 53,
      host: !i,
      ready: !i,
      online: true,
    }));
    const board = { phase: 'waiting', round: 0, code: '', startAt: 0, players };
    const joined = Promise.withResolvers();
    let welcome, send;
    await page.routeWebSocket('**/race', (socket) => {
      send = (message) => socket.send(JSON.stringify(message));
      welcome = (seat) => send({ type: 'welcome', joinURL: room.joinURL, board, ...seat });
      socket.onMessage((data) => {
        const message = JSON.parse(data);
        if (message.type === 'hello') welcome();
        if (message.type === 'join') joined.resolve(message);
      });
    });
    await page.goto(room.joinURL);
    await page.locator('#start:enabled').waitFor();
    await page.locator('#name').fill('Wing McWings');
    await page.evaluate(() => globalThis.finishPreparation());
    await page.locator('#start').tap();
    const { look, name } = await joined.promise;
    await page.evaluate(() => globalThis.finishPreparation());
    players[3].look = look === 601 ? 602 : 601;
    players.push({ id: 12, name, look, ready: false, online: true });
    welcome({ me: 12, saved: true, key: 'guest' });
    await page.waitForFunction(() => globalThis.firstPaints.size === 12);
    const fresh = await page.evaluate(() =>
      [...globalThis.firstPaints]
        .filter(([, method]) => method === 'clearRect')
        .map(([canvas]) => Number(canvas.dataset.bird)),
    );
    assert.deepEqual(fresh, [players[3].look]);
    assert.equal(await page.locator('#raceRows .mine canvas').getAttribute('data-bird'), String(look));
    const mine = page.locator('#raceRows .mine');
    const label = mine.locator('.playerName');
    assert.equal(await label.textContent(), 'Wing McWings (you)');
    assert.ok((await label.boundingBox()).width <= (await mine.boundingBox()).width);
    // Hold the next display refresh while seats disappear and refill.
    // A ready update confirms the last roster reached the game.
    await page.evaluate(() => {
      const frames = [];
      const original = globalThis.requestAnimationFrame;
      globalThis.requestAnimationFrame = (fn) => frames.push(fn);
      globalThis.resumeFrames = () => {
        globalThis.requestAnimationFrame = original;
        frames.forEach((fn) => original(fn));
      };
      globalThis.beforeBurst = globalThis.document.querySelector('#raceRows li:nth-child(11)');
    });
    send({ type: 'board', board: { ...board, players: [...players.slice(0, 9), players[11]] } });
    send({ type: 'board', board });
    send({ type: 'readyList', round: 0, ids: [1, 11] });
    await page.locator('#raceRows li:nth-child(11).onDeck').waitFor({ state: 'attached' });
    assert.ok(
      await page.evaluate(() => {
        globalThis.resumeFrames();
        return globalThis.beforeBurst.isConnected;
      }),
      'A transient roster should not remove and repaint an unchanged player',
    );
  },
);

test('a full TV board follows the starting line, compact updates and shared places', async (t) => {
  const room = await serve({ ip: '127.0.0.1', port: 0 });
  t.after(() => room.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 768, height: 1024 },
  });
  // Include the first ResizeObserver delivery, before idle animation starts.
  await page.addInitScript(() => {
    const { CanvasRenderingContext2D, requestAnimationFrame } = globalThis;
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    const drawn = new Set();
    let paints = 0;
    globalThis.openingPeak = 0;
    function frame() {
      paints = 0;
      if (drawn.size < 12) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.closest('.startingLine #raceRows')) {
        drawn.add(this.canvas);
        globalThis.openingPeak = Math.max(globalThis.openingPeak, ++paints);
        if (drawn.size === 12) {
          CanvasRenderingContext2D.prototype.clearRect = clear;
          globalThis.linePainted = true;
        }
      }
      return clear.apply(this, args);
    };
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
  const lobby = {
    ...board,
    phase: 'waiting',
    round: 2,
    players: players.map((player) => ({ ...player, ready: true })),
  };
  let send;
  await page.routeWebSocket('**/display', (socket) => {
    send = (message) => socket.send(JSON.stringify(message));
    socket.onMessage((data) => {
      if (JSON.parse(data).type === 'hello')
        send({ type: 'welcome', joinURL: room.joinURL, board: lobby });
    });
  });
  await page.goto(room.joinURL + 'dashboard');
  await page.getByText('11 of 12 ready', { exact: true }).waitFor();
  await page.waitForFunction(() => globalThis.linePainted);
  assert.ok(
    (await page.evaluate(() => globalThis.openingPeak)) <= 2,
    'Draw at most two uncached portraits per frame when the full lobby opens',
  );
  assert.equal(await page.locator('#raceRows .raceState').filter({ hasText: 'Offline' }).count(), 1);
  assert.ok(await page.locator('.invitation img').isHidden());
  assert.equal(await page.locator('#board button').count(), 0);
  lobby.players[3].online = true;
  send({ type: 'board', board: lobby });
  await page.getByText('Everyone’s ready!', { exact: true }).waitFor();
  // Observe steady animation separately from the first paint and resizes.
  await page.evaluate(() => globalThis.document.fonts.ready.then(() => true));
  const animation = await page.locator('#raceRows canvas').evaluateAll(async (birds) => {
    const filtered = birds.filter((bird) => globalThis.getComputedStyle(bird).filter !== 'none');
    const frame = () => new Promise((resolve) => globalThis.requestAnimationFrame(resolve));
    await frame();
    const drawn = new Set();
    let paints = 0,
      peak = 0;
    for (const bird of birds) {
      const context = bird.getContext('2d');
      const clear = context.clearRect;
      context.clearRect = function (...args) {
        drawn.add(bird);
        paints++;
        return clear.apply(this, args);
      };
    }
    for (let i = 0; i < 40 && drawn.size < birds.length; i++) {
      await frame();
      peak = Math.max(peak, paints);
      paints = 0;
    }
    return { count: drawn.size, peak, filtered: filtered.length };
  });
  assert.equal(animation.count, 12);
  assert.ok(animation.peak <= 4, 'Paint the full lobby over several frames');
  assert.equal(animation.filtered, 0, 'Avoid filtering every animated portrait in a full lobby');
  for (const [width, height, rows] of [
    [1280, 720, 2],
    [390, 844, 4],
    [768, 1024, 4],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => {
      const canvas = globalThis.document.querySelector('#raceRows canvas');
      const scale = Math.min(canvas.clientWidth / 260, canvas.clientHeight / 248);
      const target = Math.min(2, scale * globalThis.devicePixelRatio);
      return Math.abs(canvas.width / 260 - target) < 0.26;
    });
    const birds = await page
      .locator('#raceRows canvas')
      .evaluateAll((list) => list.map((bird) => bird.getBoundingClientRect().toJSON()));
    assert.equal(birds.length, 12);
    assert.equal(new Set(birds.map((bird) => bird.y)).size, rows);
    assert.ok(birds.every((bird) => bird.height > 50 && bird.y >= 0 && bird.bottom <= height));
  }
  for (const [count, width, height] of [
    [6, 390, 844],
    [5, 390, 844],
    [5, 686, 725],
  ]) {
    await page.setViewportSize({ width, height });
    send({ type: 'board', board: { ...lobby, players: lobby.players.slice(0, count) } });
    await page.locator('#raceRows[data-count="' + count + '"]').waitFor();
    const birds = await page
      .locator('#raceRows canvas')
      .evaluateAll((list) => list.map((el) => el.getBoundingClientRect().toJSON()));
    assert.equal(birds.length, count);
    assert.ok(birds.slice(0, 3).every((bird) => bird.y === birds[0].y));
    assert.ok(birds.slice(3).every((bird) => bird.y === birds[3].y && bird.y > birds[0].bottom));
    assert.ok(Math.abs(birds[3].left + birds.at(-1).right - width) < 1);
  }
  send({ type: 'board', board });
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
