import assert from 'node:assert/strict';
import test from 'node:test';
import { playUntil } from './play-course.mjs';
import { Chase } from '../src/engine/chase.ts';
import { Medals } from '../src/progression/achievements.ts';

test('Catch Me in January needs 5,000 m in one chase and keeps previous awards', () => {
  const medal = Medals.catalogue.find((m) => m.title === 'Catch Me in January');
  assert.equal(Medals.earned({ metres: 4999 }, medal), false);
  assert.equal(Medals.earned({ metres: 5000 }, medal), true);
  assert.equal(Medals.earned({ pins: ['metres-2500'] }, medal), true);
  assert.match(medal.description, /5,000 m/);
});

test('losing a heart gives one second of protection that further collisions cannot extend', () => {
  const run = Chase.newRun(Chase.course('SPROUT'), 0);
  const hits = [];
  const step = () =>
    Chase.tick(run, (kind, item) => {
      if (kind === 'hit') hits.push(item.type);
    });
  const gift = () => ({ type: 'gift', shape: Chase.gifts[1], x: run.dist });
  run.track = [gift()];
  step();
  assert.equal(run.hp, 2);

  // Touch a line on the last protected tick, then another gift exactly one second after the hit.
  const expiry = run.ticks + 1 / Chase.STEP;
  while (run.ticks < expiry - 2) step();
  run.track = [
    { type: 'line', action: 'slide', shape: Chase.lines[0], x: run.dist },
    { type: 'cookie', x: run.dist, y: 72 },
  ];
  step();
  assert.equal(run.hp, 2);
  assert.equal(run.cookies, 1);

  run.track.push(gift());
  step();
  assert.equal(run.hp, 1);
  assert.deepEqual(hits, ['gift', 'gift']);
});

// Recorded against the original single-player simulation before the module split.
for (const kids of [true, false]) {
  test('SPROUT keeps its route, shield and finishing score in ' + (kids ? 'Kids' : 'Classic'), () => {
    const run = Chase.newRun(Chase.course('SPROUT', kids), 0);
    const events = [];
    const emit = (kind, item) => {
      if (kind === 'route') events.push(Chase.routes[item].name);
      if (kind === 'power') events.push(item);
      if (kind === 'block') events.push(item.type);
    };
    for (let tick = 0; tick < 2400 && !run.ended; tick++) {
      if ([280, 970, 1110].includes(tick)) Chase.press(run, 'slide');
      if ([330, 1030, 1170].includes(tick)) Chase.release(run, 'slide');
      if ([550, 780, 1400].includes(tick)) Chase.press(run, 'jump');
      Chase.tick(run, emit);
    }
    assert.deepEqual(events, ['Toy Town', 'shield', 'train']);
    assert.equal(run.ended, true);
    assert.equal(run.ticks, 2173);
    const result = Chase.result(run);
    assert.equal(result.metres, 195);
    assert.equal(result.cookies, 36);
    assert.equal(result.score, 555);
  });
}

test('a numeric course survives sharing, while invalid course codes are rejected', () => {
  const generated = Chase.course(0x0123abcd, false);
  assert.equal(generated.code, '0123-ABCD');
  assert.deepEqual(Chase.course(' 0123 abcd ', false), generated);
  assert.equal(Chase.course('sprout').seed, 1922735120);
  for (const invalid of ['', '---------', 'TOO-LONG-99', 'ab_cd', null]) {
    assert.equal(Chase.course(invalid), null);
  }
});

test('Escape clears the last 40 m and finishes exactly once at 5 km in Kids and Classic', () => {
  for (const kids of [true, false]) {
    const run = Chase.newRun(Chase.course('SPROUT', kids), 0, false, 'escape');
    const events = [];
    playUntil(run, 24776 / 120, (kind) => {
      if (kind === 'gate') {
        assert.equal(run.metres, 4960);
        assert.ok(run.track.every((item) => item.x < run.dist));
        Chase.press(run, 'jump');
        Chase.press(run, 'slide');
        assert.equal(run.held, false);
        events.push(kind);
      } else if (kind === 'escaped' || kind === 'caught') events.push(kind);
      else if (events.length && kind !== 'land') assert.fail('Unexpected event at the gate: ' + kind);
    });
    const result = Chase.result(run);
    assert.equal(result.escaped, true);
    assert.equal(result.metres, 5000);
    assert.equal(result.score, 5000 + result.cookies * 10);
    assert.equal(run.feats.upper + run.feats.lower, 10);
    Chase.tick(run, (kind) => events.push(kind));
    assert.deepEqual(events, ['gate', 'escaped']);
    assert.deepEqual(Chase.result(run), result);
  }
});

test('losing the last heart ends an Escape attempt as caught', () => {
  const run = Chase.newRun(Chase.course('SPROUT'), 0, false, 'escape');
  const events = [];
  while (!run.ended && run.time < 30) Chase.tick(run, (kind) => events.push(kind));
  assert.equal(events.at(-1), 'caught');
  assert.equal(Chase.result(run).escaped, false);
});

test('a ten-minute chase discards passed obstacles and pickups at full speed', () => {
  const run = Chase.newRun(Chase.course('SPROUT'), 0);
  const { peak } = playUntil(run, 600);
  assert.ok(run.safe > 450);
  assert.ok(peak < 64, `Retained ${peak} track items`);
});

test('the carrot and star stay between the two low biscuits as the course speeds up', () => {
  const run = Chase.newRun(Chase.course('PINE'), 0);
  for (const [minute, hp, type] of [
    [60, 2, 'carrot'],
    [120, 3, 'star'],
  ]) {
    playUntil(run, minute - 0.1);
    run.hp = hp;
    let reward;
    playUntil(run, minute, (kind, item) => {
      if (kind === type) reward = item;
    });
    assert.ok(reward);
    const x = reward.x;
    playUntil(run, minute + 0.5);
    assert.equal(reward.x, x);
    const index = run.track.indexOf(reward);
    assert.ok(index > 0, 'The minute reward should follow a biscuit on the track');
    const before = run.track[index - 1];
    const after = run.track[index + 1];
    assert.equal(before.type, 'cookie');
    assert.equal(after.type, 'cookie');
    assert.ok(before.x < x && x < after.x);
    playUntil(run, minute + 0.9);
    assert.equal(run.dist, x);
  }
});

test('jumping for the minute star at full health earns five biscuits and 50 points', () => {
  // Take two magnets so the third bridge offers the first shield.
  const run = Chase.newRun(Chase.course('PINE'), 0);
  playUntil(run, 11.7);
  Chase.press(run, 'jump');
  playUntil(run, 60.5);
  assert.equal(run.hp, 3);
  const { cookies, score, metres } = Chase.result(run);
  const { midair } = run.feats;
  Chase.press(run, 'jump');
  playUntil(run, 61.2);
  assert.equal(run.cookies - cookies, 5);
  assert.equal(run.score - score - (run.metres - metres), 50);
  assert.equal(run.feats.midair - midair, 1);
  assert.equal(run.hp, 3);
  assert.equal(run.heartsWon, 0);
  assert.ok(run.shield);
});

test('the minute reward switches from a carrot to a star after a full recovery', () => {
  const run = Chase.newRun(Chase.course('SPROUT', false), 0);
  const offers = [];
  function record(kind) {
    if (kind === 'carrot' || kind === 'star') offers.push([run.time, kind]);
  }
  run.hp = 2;
  playUntil(run, 60.5, record);
  Chase.press(run, 'jump');
  playUntil(run, 61.2, record);
  assert.equal(run.hp, 3);
  assert.equal(run.heartsWon, 1);
  playUntil(run, 120.5, record);
  const before = run.cookies;
  Chase.press(run, 'jump');
  playUntil(run, 121.2, record);
  assert.deepEqual(offers, [
    [60, 'carrot'],
    [120, 'star'],
  ]);
  // The shield from the second bridge was still intact at the last fork.
  assert.equal(run.cookies - before, 10);
  assert.equal(run.heartsWon, 1);
});

test('the magnet still collects both low biscuits, but only a jump catches the minute star', () => {
  for (const jump of [false, true]) {
    const run = Chase.newRun(Chase.course('SPROUT'), 0);
    playUntil(run, 60.5);
    assert.equal(Chase.timedPower(run), 'magnet');
    const { cookies } = run;
    const { chain, magnetic } = run.feats;
    if (jump) Chase.press(run, 'jump');
    playUntil(run, 61.2);
    assert.equal(run.cookies - cookies, jump ? 7 : 2);
    assert.equal(run.feats.magnetic - magnetic, 2);
    assert.equal(run.feats.chain - chain, jump ? 3 : 2);
    assert.ok(!run.track.some((item) => item.type === 'star' && !item.done));
  }
});

test('practice never offers a minute reward', () => {
  const run = Chase.newRun(Chase.course('PINE'), 0, true);
  playUntil(run, 60, (kind) => {
    assert.ok(kind !== 'carrot' && kind !== 'star');
  });
});

test('an intact shield turns the next shield into eight seconds of double biscuits', () => {
  const run = Chase.newRun(Chase.course('PINE'), 0);
  playUntil(run, 31.7);
  assert.ok(run.shield);
  assert.equal(Chase.bridgePower(run, run.fork, true), 'double');
  assert.equal(Chase.bridgePower(run, run.fork, false), 'magnet');
  Chase.press(run, 'jump');
  let pickedUp;
  playUntil(run, 33.4, (kind, power) => {
    if (kind === 'power') {
      assert.equal(power, 'double');
      pickedUp = run.ticks;
    }
  });
  assert.ok(pickedUp);
  assert.ok(run.shield);
  const { cookies, metres, score } = run;
  const { chain, icy, magnetic } = run.feats;
  const values = [];
  playUntil(run, 34.4, (kind, item) => {
    if (kind === 'cookie') values.push(item.value);
  });
  assert.deepEqual(values, [2, 2, 6, 2]);
  assert.equal(run.cookies - cookies, 12);
  assert.equal(run.score - score - (run.metres - metres), 120);
  assert.equal(run.feats.icy - icy, 1);
  assert.equal(run.feats.chain - chain, 4);
  assert.equal(run.feats.magnetic, magnetic);

  // Let the shield block the washing. The bonus should still expire on schedule.
  while (run.time < 36) Chase.tick(run, () => {});
  playUntil(run, 41.2);
  assert.equal(run.shield, false);
  assert.equal(run.hp, 3);
  const expiry = pickedUp + 8 / Chase.STEP;
  while (run.ticks < expiry - 2) Chase.tick(run, () => {});
  const before = run.cookies;
  for (const gain of [2, 3]) {
    run.track = [{ type: 'cookie', x: run.dist, y: 72 }];
    Chase.tick(run, () => {});
    assert.equal(run.cookies, before + gain);
  }
});

test('breaking a shield on the approach restores the shield offer and pickup', () => {
  const run = Chase.newRun(Chase.course('PINE'), 0);
  playUntil(run, 29.3);
  assert.equal(Chase.bridgePower(run, run.fork, true), 'double');
  // Run into the final stack of gifts before the bridge.
  while (run.time < 31.7) Chase.tick(run, () => {});
  assert.equal(run.shield, false);
  assert.equal(Chase.bridgePower(run, run.fork, true), 'shield');
  Chase.press(run, 'jump');
  playUntil(run, 33.4);
  assert.equal(run.power, 'shield');
  assert.ok(run.shield);
});

test('the lower SPROUT route forces a slide and the magnet lasts exactly eight seconds', () => {
  const run = Chase.newRun(Chase.course('SPROUT'), 0);
  let pickedUp;
  function tick() {
    Chase.tick(run, (event, value) => {
      if (event === 'power' && value === 'magnet') pickedUp = run.ticks;
    });
  }
  // Stay on the ground at the first fork. Try jumping while under the bridge.
  for (let t = 0; t < 2200; t++) {
    if ([280, 970, 1160, 1830, 2120].includes(t)) Chase.press(run, 'slide');
    if ([330, 1030, 1230, 1900, 2180].includes(t)) Chase.release(run, 'slide');
    if ([550, 780, 1500, 1980].includes(t)) Chase.press(run, 'jump');
    tick();
    if (t === 1500) {
      assert.equal(Chase.routes[run.route].name, 'Bauble Bay');
      assert.equal(Chase.isSliding(run), true);
      assert.equal(run.y, 0);
    }
    if (t === 1800) assert.equal(Chase.isSliding(run), false);
  }
  assert.ok(pickedUp);
  const expiry = pickedUp + 8 / Chase.STEP;
  for (let t = run.ticks; t < expiry - 2; t++) tick();
  assert.equal(run.ended, false);
  const before = run.cookies;
  const highBiscuit = () => ({ type: 'cookie', x: run.dist, y: 288 });
  run.track = [highBiscuit()];
  tick();
  assert.equal(run.cookies, before + 1);
  run.track.push(highBiscuit());
  tick();
  assert.equal(run.cookies, before + 1);
});
