import assert from 'node:assert/strict';
import { on, once } from 'node:events';
import test from 'node:test';
import { URL } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../dist/Family Race/host.cjs';
import { Chase } from '../../src/engine/chase.ts';
import { playUntil } from '../play-course.mjs';

// The gift at tick 2289 costs the penultimate heart. Bells at 2403 are
// inside recovery, so the last heart should last until the gift at 2565.
const code = '0000-0227';
const inputs = [
  [0, 'slide'],
  [582, 'jump'],
  [683, 'slide'],
  [1819, 'jump'],
];

function soloResult() {
  const run = Chase.newRun(Chase.course(code), 0);
  for (const [tick, action] of inputs) {
    while (run.ticks < tick && !run.ended) Chase.tick(run, () => {});
    Chase.press(run, action);
  }
  while (!run.ended && run.time < 25) Chase.tick(run, () => {});
  assert.equal(run.ticks, 2565);
  return Chase.result(run);
}

test(
  'the packaged host scores two close hits exactly like solo Endless',
  { timeout: 5000 },
  async (t) => {
    let now = 0;
    t.mock.method(globalThis.performance, 'now', () => now);
    t.mock.timers.enable({ apis: ['setInterval'] });
    const room = await serve({ ip: '127.0.0.1', port: 0 });
    t.after(() => room.close());

    async function connect(path) {
      const url = new URL(path, room.joinURL);
      const socket = new globalThis.WebSocket(url, { headers: { origin: url.origin } });
      await once(socket, 'open');
      const send = (message) => socket.send(JSON.stringify(message));
      const messages = on(socket, 'message');
      async function receive(type, matches = () => true) {
        for (;;) {
          const [event] = (await messages.next()).value;
          const message = JSON.parse(event.data);
          assert.notEqual(message.type, 'error', message.message);
          if (message.type === type && matches(message)) return message;
        }
      }
      send({ type: 'hello' });
      await receive('welcome');
      return { send, receive };
    }
    const host = await connect('/host-socket');
    const guest = await connect('/race');
    host.send({ type: 'join', dashboard: true });
    await host.receive('welcome');
    guest.send({ type: 'join', name: 'Gobbles', look: 0 });
    await guest.receive('welcome');
    guest.send({ type: 'ready', value: true });
    await guest.receive('board', ({ board }) => board.players[0]?.ready);
    host.send({ type: 'start', code });
    const { board } = await host.receive('board', ({ board }) => board.phase === 'racing');

    // Send real inputs at their race times. A pong confirms each input was
    // processed before moving the clock on. The host advances at most 5s per update.
    for (const [tick, action] of inputs) {
      now = board.startAt + tick * Chase.STEP * 1000;
      guest.send({ type: 'input', round: board.round, tick, action });
      guest.send({ type: 'ping' });
      await guest.receive('pong');
      t.mock.timers.tick(300);
    }
    const finish = guest.receive('finish');
    now = board.startAt + 25000;
    t.mock.timers.tick(300);
    assert.deepEqual((await finish).result, soloResult());
  },
);

test('rejoining a race preserves recovery and both minute rewards', async (t) => {
  const room = await serve({ ip: '127.0.0.1', port: 0 });
  t.after(() => room.close());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const errors = [];
  async function rejoin(course, elapsed, hp, log) {
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', (error) => errors.push(error.message));
    const start = Date.now();
    await page.clock.install({ time: start });
    await page.clock.pauseAt(start + 10000);
    // A reconnect supplies only the original inputs and race clock. The
    // packaged browser has to rebuild the current state by replaying them.
    await page.routeWebSocket('**/race', (socket) => {
      socket.onMessage((data) => {
        const { type, echo } = JSON.parse(data);
        if (type !== 'hello') return;
        const player = { id: 1, look: 0, name: 'Gobbles', rank: 1, hp, score: 0, online: true };
        const board = {
          phase: 'racing',
          round: 1,
          code: course,
          startAt: echo - elapsed,
          players: [player],
        };
        socket.send(
          JSON.stringify({ type: 'welcome', me: 1, echo, now: echo, board, log, joinURL: room.joinURL }),
        );
      });
    });
    await page.goto(room.joinURL);
    await page.locator('#stage[data-screen="play"]').waitFor();
    return page;
  }

  const runner = await rejoin(code, 19200, 1, inputs);
  await runner.clock.runFor(1000);
  assert.equal(
    await runner.locator('#stage').getAttribute('data-screen'),
    'play',
    'Caught at the bells',
  );
  await runner.clock.runFor(1300);
  assert.equal(await runner.locator('#stage').getAttribute('data-screen'), 'end');

  // Convert the solo helper's 60 Hz taps into 120 Hz race inputs.
  const path = playUntil(Chase.newRun(Chase.course('PINE'), 0), 60);
  const log = path.inputs.flatMap(([frame, action]) =>
    action === 'slide'
      ? [
          [2 * frame, action],
          [2 * frame, 'up'],
        ]
      : [[2 * frame, action]],
  );
  for (const hp of [3, 2]) {
    // Skipping the first slide loses one heart.
    const page = await rejoin('PINE', 59900, hp, hp === 3 ? log : log.slice(2));
    const message = page.locator('#announce');
    await page.clock.runFor(600);
    assert.match(await message.textContent(), hp === 3 ? /Jump for the star/ : /Jump for the carrot/);
    await page.keyboard.press('ArrowUp');
    await page.clock.runFor(500);
    assert.match(await message.textContent(), hp === 3 ? /5 bonus biscuits! 50 points/ : /3 hearts/);
  }
  assert.deepEqual(errors, []);
});
