import assert from 'node:assert/strict';
import test from 'node:test';
import { Chase } from '../src/engine/chase.ts';
import { createCamera, createFrameMonitor, createFramePacer } from '../src/engine/motion.ts';

test('repeated missed refreshes at 120 Hz reduce the buffer without freezing scenery', () => {
  const monitor = createFrameMonitor();
  const tick = 1000 / 120;
  let lighter = false;
  for (let i = 0; i < 360; i++) {
    if (monitor.observe(i % 4 === 3 ? 2 * tick : tick, lighter, false)) {
      assert.equal(lighter, false, 'The scenery should keep scrolling');
      lighter = true;
    }
    if (i === 95) assert.ok(lighter, 'Repeated missed refreshes left the full-size buffer active');
  }
});

test('alternating 8.33 and 16.67 ms frames count as missed refreshes', () => {
  const monitor = createFrameMonitor();
  let reductions = 0;
  for (let i = 0; i < 64; i++) {
    if (monitor.observe(i % 2 ? 16.67 : 8.33, false, false)) reductions++;
  }
  assert.equal(reductions, 1);
});

test('stable refresh rates, a rate change and a single hitch keep full resolution', () => {
  const monitor = createFrameMonitor();
  for (const hz of [120, 60, 90, 144, 120]) {
    for (let i = 0; i < hz; i++) {
      const gap = i === 17 ? 80 : 1000 / hz + (i % 2 ? 0.5 : -0.5);
      assert.equal(monitor.observe(gap, false, false), false);
    }
  }
});

test('a dropped frame slows the chase briefly and catches up without losing time', () => {
  const pace = createFramePacer();
  const normal = 1 / 60;
  const stall = 0.1;
  const first = pace(stall);
  assert.ok(first > 0 && first <= 2 * normal);
  let elapsed = first;
  for (let frame = 0; frame < 60; frame++) {
    const step = pace(normal);
    assert.ok(step >= normal && step <= 2 * normal);
    elapsed += step;
  }
  assert.ok(Math.abs(elapsed - (stall + 1)) < 1e-9);
  assert.equal(pace(normal), normal);
});

for (const hz of [60, 120]) {
  test(`a missed frame at full speed spreads the jump over several ${hz} Hz frames`, () => {
    const pace = createFramePacer();
    const frame = 1 / hz;
    for (let i = 0; i < hz; i++) pace(frame);
    const start = 240;
    const distance = (dt) => Chase.distance(start + dt) - Chase.distance(start);
    const gap = 1 / 30;
    let elapsed = pace(gap);
    assert.ok(distance(elapsed) <= 1.4 * distance(frame), 'A single hitch moved the course too far');
    for (let i = 0; i < hz; i++) {
      const dt = pace(frame);
      assert.ok(dt >= frame && dt <= 1.2 * frame);
      elapsed += dt;
    }
    assert.ok(Math.abs(elapsed - (gap + 1)) < 1e-9);
  });
}

test('a second hitch while catching up cannot immediately force a 55 ms jump', () => {
  const pace = createFramePacer();
  for (let i = 0; i < 240; i++) pace(1 / 120);
  pace(1 / 30);
  pace(1 / 120);
  assert.ok(pace(0.1) <= 1 / 30);
});

test('recurring stalls while catching up do not accumulate a growing delay', () => {
  const pace = createFramePacer();
  let delay = 0;
  for (let i = 0; i < 600; i++) {
    const elapsed = i % 3 === 2 ? 1 / 20 : 1 / 60;
    delay += elapsed - pace(elapsed);
    assert.ok(delay <= 1 / 20, 'Fell more than a slow frame behind');
  }
  for (let i = 0; i < 60; i++) delay += 1 / 60 - pace(1 / 60);
  assert.ok(Math.abs(delay) < 1e-9);
});

test('a sustained refresh rate change does not leave the chase behind', () => {
  const pace = createFramePacer();
  let wall = 0;
  let elapsed = 0;
  for (const hz of [120, 60, 30, 20, 60, 120]) {
    for (let i = 0; i < hz * 2; i++) {
      const dt = pace(1 / hz);
      assert.ok(dt > 0 && dt <= 1 / 18);
      elapsed += dt;
      wall += 1 / hz;
      assert.ok(elapsed <= wall + 1e-9);
    }
    assert.ok(Math.abs(elapsed - wall) < 1e-9, `Lost time at ${hz} Hz`);
  }
});

test('performance mode freezes the background while the chase still advances', () => {
  const camera = createCamera((time) => time * 100);
  const run = { time: 1, dist: 100 };
  const { pan } = camera(run, 0, false);
  assert.ok(pan > 0);
  assert.deepEqual(camera(run, 0.01, true), { dist: 101, pan });
  assert.deepEqual(camera(run, 0.02, true), { dist: 102, pan });
  assert.ok(camera(run, 0.03, false).pan > pan);
});
