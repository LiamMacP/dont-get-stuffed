import assert from 'node:assert/strict';
import test from 'node:test';
import { Chase } from '../src/engine/chase.ts';
import { createRoom } from '../src/family/host/room.ts';
import { playUntil } from './play-course.mjs';

test('the host follows the solo course through forks, a reconnect and the minute star', () => {
  let time = 0;
  const room = createRoom(() => time);
  const host = room.join({ name: 'Holly', look: 0 }, true);
  const guest = room.join({ name: 'Ivy', look: 1 }, false);
  room.command(guest, { type: 'ready', value: true });
  room.command(host, { type: 'start', code: 'PINE' });
  const { startAt, round } = room.view();
  const solo = Chase.newRun(Chase.course('PINE', false), guest.look);
  const { inputs } = playUntil(solo, 60.5);
  const cookies = solo.cookies;
  inputs.push([solo.ticks / 2, 'jump']);
  Chase.press(solo, 'jump');
  playUntil(solo, 61.2);
  assert.equal(solo.cookies, cookies + Chase.BONUS_BISCUITS);
  for (const [frame, action] of inputs) {
    const tick = frame * 2;
    time = startAt + tick * Chase.STEP * 1000;
    room.advance();
    const move = { type: 'input', round, tick, action };
    room.command(guest, move);
    if (action === 'slide') room.command(guest, { ...move, action: 'up' });
  }
  room.disconnect(guest);
  time = startAt + solo.time * 1000 + 321;
  room.advance();
  const resumed = room.resume(guest.key, false);
  assert.deepEqual(Chase.result(resumed.race.run), Chase.result(solo));
  assert.deepEqual(resumed.race.run.feats, solo.feats);
  const [first, second] = room.view().players;
  assert.equal(first.id, guest.id);
  assert.equal(first.score, solo.score);
  assert.equal(first.hp, solo.hp);
  assert.equal(first.biscuits, solo.cookies);
  assert.equal(second.hp, 0);
});

test('only the host starts races and late arrivals wait for the next round', () => {
  let time = 0;
  const room = createRoom(() => time);
  const host = room.join({ dashboard: true }, true);
  const guest = room.join({ name: 'Ivy', look: 1 }, false);
  const start = { type: 'start', code: 'SPROUT' };
  assert.throws(() => room.command(guest, start), /Only the host/);
  assert.throws(() => room.command(host, start), /ready/);
  room.command(guest, { type: 'ready', value: true });
  room.command(host, start);
  const late = room.join({ name: 'Pip', look: 0 }, false);
  assert.equal(room.view().waiting, 1);
  assert.throws(() => room.command(late, { type: 'input', round: 1, tick: 0, action: 'jump' }));
  for (time = 5000; time <= 20000; time += 5000) room.advance();
  assert.equal(room.view().phase, 'results');
  room.command(host, { type: 'next', replay: true });
  const next = room.view();
  assert.equal(next.code, 'SPROUT');
  assert.equal(next.players.length, 2);
  assert.ok(next.players.every((p) => !p.ready && p.hp === Chase.HP && p.score === 0));
});
