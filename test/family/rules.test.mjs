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

async function connect(room, path, options = {}) {
  const url = new URL(path, room.joinURL);
  const socket = new globalThis.WebSocket(url, { headers: { origin: url.origin } });
  await once(socket, 'open');
  const send = (message) => socket.send(JSON.stringify(message));
  const messages = on(socket, 'message');
  async function read() {
    const [event] = (await messages.next()).value;
    const message = JSON.parse(event.data);
    assert.notEqual(message.type, 'error', message.message);
    return message;
  }
  async function receive(type, matches = () => true) {
    for (;;) {
      const message = await read();
      if (message.type === type && matches(message)) return message;
    }
  }
  send({ type: 'hello', ...options });
  await receive('welcome');
  return { send, receive, read };
}

test('the lobby broadcasts only the latest ready state in a burst', { timeout: 5000 }, async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const room = await serve({ ip: '127.0.0.1', port: 0 });
  t.after(() => room.close());
  const tv = await connect(room, '/display');
  const compact = await connect(room, '/display', { readyList: true });
  const guest = await connect(room, '/race');
  guest.send({ type: 'join', name: 'Ivy', look: 0 });
  const { me } = await guest.receive('welcome');
  t.mock.timers.tick(50);
  await tv.receive('board');
  assert.equal((await compact.read()).type, 'board');

  // A pong confirms the host has handled all three commands before we
  // let the pending lobby update run. Only the final state should reach the TV.
  for (const value of [true, false, true]) guest.send({ type: 'ready', value });
  guest.send({ type: 'ping' });
  await guest.receive('pong');
  t.mock.timers.tick(50);
  tv.send({ type: 'ping' });
  assert.equal((await tv.receive('board')).board.players[0].ready, true);
  assert.equal((await tv.read()).type, 'pong');
  assert.deepEqual(await compact.read(), { type: 'readyList', round: 0, ids: [me] });

  guest.send({ type: 'ready', value: false });
  guest.send({ type: 'edit', name: 'Holly', look: 3 });
  await guest.receive('welcome');
  t.mock.timers.tick(50);
  const mixed = await compact.read();
  assert.equal(mixed.type, 'board');
  assert.equal(mixed.board.players[0].name, 'Holly');
  assert.equal(mixed.board.players[0].ready, false);
  guest.send({ type: 'ready', value: true });
  guest.send({ type: 'ready', value: false });
  guest.send({ type: 'ping' });
  await guest.receive('pong');
  t.mock.timers.tick(50);
  assert.deepEqual(await compact.read(), { type: 'readyList', round: 0, ids: [] });
});

test(
  'the packaged host scores two close hits exactly like solo Endless',
  { timeout: 5000 },
  async (t) => {
    let now = 0;
    t.mock.method(globalThis.performance, 'now', () => now);
    t.mock.timers.enable({ apis: ['setInterval'] });
    const room = await serve({ ip: '127.0.0.1', port: 0 });
    t.after(() => room.close());

    const host = await connect(room, '/host-socket');
    const guest = await connect(room, '/race');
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

test(
  'racers can skip unchanged tickers while spectators keep live scores',
  { timeout: 5000 },
  async (t) => {
    let now = 0;
    t.mock.method(globalThis.performance, 'now', () => now);
    t.mock.timers.enable({ apis: ['setInterval'] });
    const room = await serve({ ip: '127.0.0.1', port: 0 });
    t.after(() => room.close());
    const host = await connect(room, '/host-socket', { standings: true });
    const guest = await connect(room, '/race', { standings: true, ticker: true });
    const picker = await connect(room, '/race', { standings: true, ticker: true });
    host.send({ type: 'join', name: 'Holly', look: 0 });
    await host.receive('welcome');
    guest.send({ type: 'join', name: 'Ivy', look: 1 });
    const { me } = await guest.receive('welcome');
    guest.send({ type: 'ready', value: true });
    await guest.receive('board', ({ board }) => board.players[1]?.ready);
    host.send({ type: 'start', code: 'PINE' });
    const { board } = await guest.receive('board', ({ board }) => board.phase === 'racing');

    function advance(ms) {
      now = board.startAt + ms;
      t.mock.timers.tick(200);
    }
    // Both gained points, but remain tied. The original standings subscription
    // still gets every update. A pong fences off messages already in flight.
    advance(900);
    guest.send({ type: 'ping' });
    assert.equal((await guest.read()).type, 'pong');
    assert.ok((await host.receive('standings')).rows[0][2] > 0);
    picker.send({ type: 'ping' });
    assert.equal((await picker.read()).type, 'pong', 'No live board needed while choosing an outfit');

    // Ivy misses the biscuits. The ticker changes before either loses a heart.
    guest.send({ type: 'input', round: board.round, tick: 96, action: 'jump' });
    guest.send({ type: 'ping' });
    await guest.receive('pong');
    advance(1400);
    const change = await guest.receive('standings');
    assert.equal(change.rows[1][0], me);
    assert.equal(change.rows[1][3], 2);
    // The gap alone can change while places and hearts stay the same.
    advance(1800);
    const wider = await guest.receive('standings');
    const gap = ({ rows }) => rows[0][2] - rows[1][2];
    assert.ok(gap(wider) > gap(change));

    // Holly slides under the first obstacle, Ivy loses a heart.
    now = board.startAt + 2450;
    host.send({ type: 'input', round: board.round, tick: 294, action: 'slide' });
    host.send({ type: 'ping' });
    await host.receive('pong');
    advance(3500);
    assert.equal((await guest.receive('standings')).rows[1][1], 2);
    advance(7500);
    await guest.receive('finish');
    advance(7700);
    const watching = await guest.read();
    assert.equal(watching.type, 'standings');
    assert.equal(watching.rows.find(([id]) => id === me)[1], 0);
  },
);

test(
  'a short disconnect recovers a slide in flight and its offline release exactly once',
  { timeout: 15000 },
  async (t) => {
    const room = await serve({ ip: '127.0.0.1', port: 0 });
    t.after(() => room.close());
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    const received = [];
    const finished = Promise.withResolvers();
    let dropped, startAt;
    await page.routeWebSocket('**/race', (socket) => {
      socket.onMessage((raw) => {
        const { type, tick, action, echo } = JSON.parse(raw);
        if (type === 'hello') {
          startAt ??= echo - 300;
          const player = { id: 1, look: 0, name: 'Ivy', rank: 1, hp: 3, score: 0, online: true };
          const board = { phase: 'racing', round: 1, code: 'SPROUT', startAt, players: [player] };
          socket.send(
            JSON.stringify({
              type: 'welcome',
              echo,
              now: echo,
              me: 1,
              key: 'ivy',
              board,
              log: received,
              joinURL: room.joinURL,
            }),
          );
        } else if (type === 'input') {
          if (action === 'slide' && !dropped) {
            dropped = tick;
            socket.close({ code: 4000, reason: 'Interrupted' });
          } else {
            received.push([tick, action]);
            if (action === 'jump' && dropped) finished.resolve();
          }
        }
      });
    });
    await page.goto(room.joinURL);
    await page.locator('[data-screen=play]').waitFor();
    // The runner keeps playing locally. Restoring this same seat should
    // preserve the current screen, including any move still being held.
    await page.locator('#stage').evaluate((stage) => {
      globalThis.screenChanges = [];
      new globalThis.MutationObserver(() => globalThis.screenChanges.push(stage.dataset.screen)).observe(
        stage,
        { attributes: true, attributeFilter: ['data-screen'] },
      );
    });
    await page.keyboard.press('ArrowUp');
    await page.keyboard.down('ArrowDown');
    await page.getByText(/Reconnecting/).waitFor();
    await page.keyboard.up('ArrowDown');
    await page.locator('#linkStatus').waitFor({ state: 'hidden' });
    await page.keyboard.press('ArrowUp');
    await finished.promise;
    assert.deepEqual(
      received.map(([, move]) => move),
      ['jump', 'slide', 'up', 'jump'],
    );
    assert.equal(received[1][0], dropped);
    assert.deepEqual(await page.evaluate(() => globalThis.screenChanges), []);
  },
);

test('rejoining a race preserves recovery, double biscuits and both minute rewards', async (t) => {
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
  const bridge = await rejoin(
    'PINE',
    51000,
    3,
    log.filter(([tick]) => tick < 51 / Chase.STEP),
  );
  await bridge.clock.runFor(200);
  assert.equal(await bridge.locator('.routeFork span:last-child use[href="#i-double"]').count(), 1);
  assert.match(await bridge.locator('#announce').textContent(), /stay low for .*double biscuits/);
  await bridge.clock.runFor(2200);
  assert.equal(await bridge.locator('#trailNews').textContent(), 'Double biscuits · 8s');

  for (const hp of [3, 2]) {
    // Skipping the first slide loses one heart.
    const page = await rejoin('PINE', 59900, hp, hp === 3 ? log : log.slice(2));
    const message = page.locator('#announce');
    await page.clock.runFor(600);
    assert.match(
      await message.textContent(),
      hp === 3 ? /Jump for the star to collect 10 biscuits/ : /Jump for the carrot/,
    );
    await page.keyboard.press('ArrowUp');
    await page.clock.runFor(500);
    assert.match(await message.textContent(), hp === 3 ? /10 bonus biscuits! 100 points/ : /3 hearts/);
  }
  assert.deepEqual(errors, []);
});
