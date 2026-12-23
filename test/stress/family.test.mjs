import assert from 'node:assert/strict';
import { once } from 'node:events';
import process from 'node:process';
import test from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { URL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { chromium } from 'playwright';

// Run in each player's page. Include the transition into each screen.
function measureFrames() {
  const { document, performance, requestAnimationFrame } = globalThis;
  let last = performance.now();
  globalThis.gaps = {};
  globalThis.menuGaps = {};
  globalThis.phase = 'join';
  let button;
  document.addEventListener(
    'click',
    (event) => {
      if (globalThis.phase === 'menus') button = event.target.closest('button')?.id;
    },
    true,
  );
  function sample() {
    const now = performance.now();
    const screen = document.getElementById('stage').dataset.screen;
    const label =
      globalThis.phase || (screen === 'lobby' ? document.getElementById('board').dataset.phase : screen);
    (globalThis.gaps[label] ??= []).push(now - last);
    if (label === 'menus' && button) {
      const gaps = globalThis.menuGaps;
      gaps[button] = Math.max(gaps[button] ?? 0, now - last);
    }
    last = now;
    requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
}

function reportGaps(t, label, times) {
  times.sort((a, b) => a - b);
  const p95 = times[Math.ceil(times.length * 0.95) - 1];
  const slow = times.filter((ms) => ms >= 50).length;
  t.diagnostic(
    `${label} — p95 ${Math.round(p95)} ms, max ${Math.round(times.at(-1))} ms, ${slow}/${times.length} gaps ≥50 ms`,
  );
}

async function report(t, page, label) {
  const { gaps, menuGaps } = await page.evaluate(() => ({
    gaps: globalThis.gaps,
    menuGaps: globalThis.menuGaps,
  }));
  for (const [phase, times] of Object.entries(gaps)) reportGaps(t, label + ' ' + phase, times);
  const buttons = Object.entries(menuGaps).map(([id, ms]) => id + ' ' + Math.round(ms));
  if (buttons.length)
    t.diagnostic(label + ' largest frame gap after each menu click (ms) — ' + buttons.join(', '));
}

test(
  '12 players under load finish, recover one connection and return to the lobby',
  { timeout: 90000 },
  async (t) => {
    const server = new Worker(new URL('./host.mjs', import.meta.url));
    t.after(() => server.terminate());
    const [room] = await once(server, 'message');
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const errors = [];
    const slowAll = process.env.STRESS_ALL === '1';
    async function open(id) {
      const page = await browser.newPage(
        id ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true } : {},
      );
      page.setDefaultTimeout(15000);
      page.on('pageerror', (e) => errors.push(e.message));
      if (id) {
        await page.addInitScript((relay) => {
          globalThis.WebSocket = class extends globalThis.WebSocket {
            constructor(url) {
              super(url.endsWith('/race') ? relay : url);
            }
          };
        }, room.proxy + id);
      }
      if (id === 1 || slowAll) {
        const session = await page.context().newCDPSession(page);
        await session.send('Emulation.setCPUThrottlingRate', { rate: slowAll ? 4 : 6 });
      }
      await page.goto(id ? room.joinURL : room.hostURL);
      await page.locator('#start:enabled').waitFor();
      await page.locator('#name').fill('Bird ' + id);
      return page;
    }
    const players = await Promise.all(Array.from({ length: 12 }, (_, i) => open(i)));
    const [host, ...guests] = players;
    const [phone, ...others] = guests;
    const all = (action) => Promise.all(players.map(action));
    const phase = (name) =>
      all((p) =>
        p.evaluate((n) => {
          globalThis.phase = n;
        }, name),
      );
    const fullLobby = (p) => p.locator('#raceRows[data-count="12"]').waitFor();
    await all((p) => p.evaluate(measureFrames));
    await host.locator('#start').click();
    await phone.locator('#start').click();
    await phone.locator('.mine').waitFor();
    await Promise.all(others.map((p) => p.locator('#start').click()));
    await all(fullLobby);
    await phase('idle');
    await sleep(2000);
    await phase('ready');
    server.postMessage('ready');
    // The host is ready automatically. Include the slow phone in every burst.
    for (const ready of [true, false, true]) {
      await Promise.all(guests.map((p) => p.locator('#readyRace').click()));
      const status = ready ? 'Everyone’s ready!' : '1 of 12 ready';
      await all((p) => p.getByText(status, { exact: true }).waitFor());
      await host.locator(ready ? '#startRace:enabled' : '#startRace:disabled').waitFor();
      await sleep(450);
    }
    server.postMessage('menus');
    await phase('menus');
    const readyGaps = await all((p) => p.evaluate(() => globalThis.gaps.ready));
    reportGaps(t, 'Ready on all 12 screens', readyGaps.flat());
    await phone.locator('#readyRace').click();
    await host.locator('#startRace:disabled').waitFor();
    for (const id of [
      'editRunner',
      'dressUp',
      'nextHat',
      'openShop',
      'nextShelf',
      'tab-face',
      'tab-coat',
      'shopDone',
      'outfitDone',
      'start',
      'readyRace',
    ])
      await phone.locator('#' + id).click();
    await host.locator('#startRace:enabled').waitFor();
    await host.locator('#raceCode').fill('SPROUT');
    await phase('');
    server.postMessage('start');
    await host.locator('#startRace').click();
    await all((p) => p.locator('[data-screen=play]').waitFor());
    await sleep(1000);
    await all((p) => p.keyboard.press('ArrowUp'));
    await sleep(1200);
    await all((p) => p.keyboard.press('ArrowDown'));
    await sleep(1500);
    server.postMessage('disconnect');
    await all((p) => p.locator('.tvFinal li').nth(11).waitFor({ timeout: 25000 }));
    server.postMessage('report');
    const [race] = await once(server, 'message');
    t.diagnostic(
      `Lobby updates to guests before the race — ${race.rosters} messages, ${Math.round(race.rosterBytes / 1024)} KiB`,
    );
    t.diagnostic(`Worst guest move delay ${Math.round(race.worstInput)} ms`);
    t.diagnostic(
      `Longest host timer interval (10 ms target) — Ready ${Math.round(race.readyTimer)} ms, race ${Math.round(race.worstTimer)} ms`,
    );
    const results = await all((p) =>
      p
        .locator('.tvFinal li')
        .evaluateAll((rows) => rows.map((row) => row.textContent.replace(' (you)', ''))),
    );
    for (const board of results)
      assert.deepEqual(board, results[0], 'Every player should see the same standings');
    await sleep(400);
    await phase('rematch');
    await host.locator('#repeatRace').click();
    await all(fullLobby);
    await sleep(600);
    await report(t, host, slowAll ? '4× host' : 'host');
    await report(t, phone, slowAll ? '4× phone' : '6× phone');
    assert.deepEqual([...errors, ...race.errors], []);
    for (const moves of race.inputs.slice(1)) assert.deepEqual(moves, ['jump', 'slide', 'up']);
    assert.deepEqual(
      race.replays,
      [[2, 3]],
      'Only the disconnected guest should need a replay, with all three inputs',
    );
    assert.equal(race.finished.size, 11);
  },
);
