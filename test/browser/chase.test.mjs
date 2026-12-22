import assert from 'node:assert/strict';
import test from 'node:test';
import { openGame, playChase, previewGame } from './game.mjs';

test('audio prepares without playback and starts once on a gesture unless muted', async (t) => {
  const page = await openGame(t, await previewGame(t), {
    beforeLoad: (tab) =>
      tab.addInitScript(() => {
        const counts = (globalThis.audioCounts = { loads: 0, plays: 0, contexts: 0 });
        globalThis.Audio = class extends globalThis.Audio {
          load() {
            counts.loads++;
            super.load();
          }
          play() {
            counts.plays++;
            return super.play();
          }
        };
        globalThis.AudioContext = class extends globalThis.AudioContext {
          constructor(...args) {
            super(...args);
            counts.contexts++;
          }
        };
      }),
  });
  const counts = () => page.evaluate(() => globalThis.audioCounts);
  assert.deepEqual(await counts(), { loads: 1, plays: 0, contexts: 0 });
  await page.locator('#play').click();
  await page.locator('#dressUp').click();
  assert.deepEqual(await counts(), { loads: 1, plays: 0, contexts: 1 });
  await page.evaluate(async () => {
    await globalThis.document.getElementById('village').decode();
    await globalThis.document.fonts.ready;
    globalThis.localStorage.setItem('dgs-mute', '1');
  });
  await page.reload();
  await page.locator('#play').click();
  assert.deepEqual(await counts(), { loads: 0, plays: 0, contexts: 0 });
});

test('the shop animates the selected outfit and keeps the other previews visible', async (t) => {
  const page = await openGame(t, await previewGame(t));
  await page.locator('#shop').click();
  await page.locator('#tab-face').click();
  await page.locator('#offer1').click();
  const previews = await page.locator('.offer canvas').evaluateAll(async (birds) => {
    const counts = birds.map(() => 0);
    const visible = birds.map((bird, i) => {
      const ctx = bird.getContext('2d');
      const clear = ctx.clearRect;
      ctx.clearRect = function (...args) {
        counts[i]++;
        return clear.apply(this, args);
      };
      return ctx.getImageData(0, 0, bird.width, bird.height).data.some((value) => value);
    });
    for (let i = 0; i < 12; i++)
      await new Promise((resolve) => globalThis.requestAnimationFrame(resolve));
    return { visible, counts };
  });
  assert.deepEqual(previews.visible, [true, true, true]);
  assert.deepEqual(previews.counts.map(Boolean), [false, true, false]);
});

test('the help menu only animates the moving illustrations', async (t) => {
  const page = await openGame(t, await previewGame(t));
  await page.locator('#help').click();
  const counts = await page.locator('#board canvas[data-prop]').evaluateAll(async (canvases) => {
    const counts = {};
    for (const canvas of canvases) {
      const ctx = canvas.getContext('2d');
      const clear = ctx.clearRect;
      const key = canvas.dataset.prop;
      counts[key] = 0;
      ctx.clearRect = function (...args) {
        counts[key]++;
        return clear.apply(this, args);
      };
    }
    for (let i = 0; i < 12; i++)
      await new Promise((resolve) => globalThis.requestAnimationFrame(resolve));
    return counts;
  });
  assert.equal(counts.gift, 0);
  assert.equal(counts.power, 0);
  assert.ok(counts.line && counts.cookie && counts.minute);
});

test('a self-hosted game can pause, finish and reload a saved chase', { timeout: 90_000 }, async (t) => {
  const page = await openGame(t, await previewGame(t));
  await playChase(page);
});

test('a 120 Hz display draws 60 chase frames per second without slowing the countdown', async (t) => {
  const page = await openGame(t, await previewGame(t), {
    beforeLoad: (tab) =>
      tab.addInitScript(() => {
        globalThis.requestAnimationFrame = (callback) => {
          globalThis.advanceFrame = callback;
          return 1;
        };
      }),
  });
  const result = await page.evaluate(async () => {
    const get = (id) => globalThis.document.getElementById(id);
    get('play').click();
    get('courseCode').value = 'SPROUT';
    await get('village').decode();
    get('start').click();
    get('skip').click();
    const scene = get('scene').getContext('2d');
    const clear = scene.clearRect.bind(scene);
    let paints = 0;
    scene.clearRect = (...args) => {
      paints++;
      clear(...args);
    };
    const start = globalThis.performance.now();
    const step = (i) => globalThis.advanceFrame(start + (i * 1000) / 120);
    for (let i = 1; i <= 250; i++) step(i);
    const screen = get('stage').dataset.screen;
    paints = 0;
    for (let i = 251; i <= 370; i++) step(i);
    return { screen, paints };
  });
  assert.deepEqual(result, { screen: 'play', paints: 60 });
});

async function startTimedChase(t) {
  // Control frame intervals before starting the countdown so the result
  // doesn't depend on the speed or refresh rate of the machine running CI.
  const start = Date.now();
  const page = await openGame(t, await previewGame(t), {
    beforeLoad: (tab) => tab.clock.install({ time: start }),
  });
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
  const ground = page.locator('#horizon canvas').last();
  const groundPosition = () => ground.evaluate((canvas) => canvas.getBoundingClientRect().left);
  return { page, bufferWidth, titleWidth, groundPosition };
}

test('resizing the stage repaints the chase before the next animation frame', async (t) => {
  const { page, bufferWidth } = await startTimedChase(t);
  const initial = await bufferWidth();
  // The animation clock is paused. Only the resize can restore the cleared canvas.
  await page.locator('#stage').evaluate(
    (stage) =>
      new Promise((resolve) => {
        const observer = new globalThis.ResizeObserver(() => {
          observer.disconnect();
          resolve();
        });
        observer.observe(stage);
        stage.style.width = '80vw';
      }),
  );
  assert.ok((await bufferWidth()) < initial);
  const painted = await page.locator('#scene').evaluate((canvas) => {
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    return pixels.data.some((value) => value !== 0);
  });
  assert.ok(painted, 'The resized chase canvas was blank');
});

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

test('two long freezes lower resolution while scenery keeps moving', async (t) => {
  const { page, bufferWidth, groundPosition } = await startTimedChase(t);
  const initial = await bufferWidth();
  await page.clock.fastForward(88);
  assert.equal(await bufferWidth(), initial);
  await page.clock.fastForward(100);
  assert.ok((await bufferWidth()) < initial);
  const before = await groundPosition();
  await page.clock.runFor(100);
  assert.notEqual(await groundPosition(), before);
});

test('the chase adapts to persistent stalls in stages and respects a manual override', async (t) => {
  const { page, bufferWidth, titleWidth, groundPosition } = await startTimedChase(t);
  const initial = await bufferWidth();
  await page.clock.fastForward(80);
  await page.clock.runFor(800);
  assert.equal(await bufferWidth(), initial);

  const before = await groundPosition();
  for (let i = 0; i < 20; i++) {
    await page.clock.fastForward(33);
    await page.clock.fastForward(16);
  }
  assert.ok((await bufferWidth()) < initial, 'Expected a smaller buffer after repeated stalls');
  assert.notEqual(await groundPosition(), before, 'The ground should still scroll at lower resolution');

  const slowFrames = async () => {
    for (let i = 0; i < 90; i++) await page.clock.fastForward(33);
  };
  await slowFrames();
  const fixed = await groundPosition();
  await page.clock.runFor(100);
  assert.equal(await groundPosition(), fixed);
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
