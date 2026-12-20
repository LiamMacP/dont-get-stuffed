import assert from 'node:assert/strict';
import test from 'node:test';
import { createCamera, createFramePacer } from '../src/engine/motion.ts';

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

test('performance mode freezes the background while the chase still advances', () => {
  const camera = createCamera((time) => time * 100);
  const run = { time: 1, dist: 100 };
  const { pan } = camera(run, 0, false);
  assert.ok(pan > 0);
  assert.deepEqual(camera(run, 0.01, true), { dist: 101, pan });
  assert.deepEqual(camera(run, 0.02, true), { dist: 102, pan });
  assert.ok(camera(run, 0.03, false).pan > pan);
});
