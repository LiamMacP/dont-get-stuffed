import assert from 'node:assert/strict';
import test from 'node:test';
import { Chase } from '../src/engine/chase.ts';
import { createRoom } from '../src/family/host/room.ts';
import { replay } from '../src/family/replay.ts';
import { playUntil } from './play-course.mjs';

test('the host matches solo through a reconnect and a doubled minute star', () => {
  let time = 0;
  const room = createRoom(() => time);
  const host = room.join({ name: 'Holly', look: 0 }, true);
  const guest = room.join({ name: 'Ivy', look: 1 }, false);
  room.command(guest, { type: 'ready', value: true });
  room.command(host, { type: 'start', code: 'PINE' });
  const { startAt, round } = room.view();
  const solo = Chase.newRun(Chase.course('PINE', false), guest.look);
  const { inputs } = playUntil(solo, 60.5);
  assert.equal(Chase.timedPower(solo), 'double');
  assert.ok(solo.shield);
  const cookies = solo.cookies;
  inputs.push([solo.ticks / 2, 'jump']);
  Chase.press(solo, 'jump');
  playUntil(solo, 61.2);
  assert.equal(solo.cookies, cookies + 10);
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

test('a slow connection gets bounded input grace without skewing the standings', () => {
  let time = 0;
  const room = createRoom(() => time);
  const host = room.join({ name: 'Holly', look: 0 }, true);
  const guest = room.join({ name: 'Ivy', look: 1 }, false);
  room.command(guest, { type: 'ready', value: true });
  room.command(host, { type: 'start', code: 'PINE' });
  const { startAt, round } = room.view();
  guest.roundTrip = 220;
  time = startAt + 1500;
  room.advance();
  const jump = { type: 'input', round, tick: 120, action: 'jump' };
  room.command(guest, jump);
  assert.equal(host.race.run.ticks, guest.race.run.ticks);
  guest.roundTrip = 50;
  time += 100;
  const before = guest.race.run.ticks;
  room.advance();
  assert.ok(guest.race.run.ticks - before <= 13, 'A faster ping must not rush the replay');
  guest.roundTrip = 2500;
  time += 1000;
  room.advance();
  assert.ok(guest.race.run.ticks >= 235, 'One stalled device must not freeze the room');
  assert.throws(() => room.command(guest, { ...jump, tick: 1 }), /outside the race clock/);
  assert.equal(host.race.run.ticks, guest.race.run.ticks);

  for (let i = 0; i < 4; i++) {
    time += 5000;
    room.advance();
  }
  guest.roundTrip = 25;
  room.command(host, { type: 'next', replay: true });
  room.command(guest, { type: 'ready', value: true });
  room.command(host, { type: 'start' });
  time = room.view().startAt + 1500;
  room.advance();
  assert.ok(guest.race.run.ticks >= 140, 'The next round should use the normal delay again');
});

test('the host recovers delayed moves on their original ticks through forks and rewards', () => {
  let time = 0;
  const room = createRoom(() => time);
  const host = room.join({ name: 'Fast', look: 0 }, true);
  const guest = room.join({ name: 'Slow', look: 0 }, false);
  room.command(guest, { type: 'ready', value: true });
  room.command(host, { type: 'start', code: 'PINE' });
  const { startAt, round } = room.view();
  const course = Chase.course('PINE');
  const log = [];
  for (const [frame, action] of playUntil(Chase.newRun(course, 0), 121).inputs) {
    log.push([frame * 2, action]);
    if (action === 'slide') log.push([frame * 2, 'up']);
  }
  const expected = replay(Chase.newRun(course, 0), log);
  let sent = 0,
    delayed = 0;
  function send(seat, [tick, action]) {
    room.command(seat, { type: 'input', round, tick, action });
  }
  // Simulate ordered bursts of moves arriving up to 2.4 seconds late.
  for (let ms = 0; ms <= 121400; ms += 100) {
    time = startAt + ms;
    while (sent < log.length && log[sent][0] * Chase.STEP * 1000 <= ms) send(host, log[sent++]);
    room.advance();
    while (delayed < sent && log[delayed][0] * Chase.STEP * 1000 + 2400 <= ms)
      send(guest, log[delayed++]);
    if (sent === delayed) {
      room.advance();
      assert.deepEqual(Chase.result(guest.race.run), Chase.result(host.race.run));
    }
  }
  while (delayed < sent) send(guest, log[delayed++]);
  room.advance();
  expected.advance(host.race.run.ticks);
  assert.ok(host.race.run.time >= 121);
  assert.deepEqual(guest.race.log, log);
  assert.deepEqual(Chase.result(guest.race.run), Chase.result(expected.run));
  assert.deepEqual(guest.race.run.feats, expected.run.feats);
  assert.deepEqual(guest.race.run.track, expected.run.track);
  assert.throws(() => send(guest, [1, 'jump']), /outside the race clock/);
  assert.throws(() => send(guest, [host.race.run.ticks + 200, 'jump']), /outside the race clock/);
});
