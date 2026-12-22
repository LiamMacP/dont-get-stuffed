import assert from 'node:assert/strict';
import { Chase } from '../src/engine/chase.ts';

export function playUntil(run, seconds, emit = () => {}) {
  const inputs = [];
  let previous;
  let peak = 0;
  while (!run.ended && run.time < seconds) {
    // Sample the course at 60 Hz and use normal inputs to stay in the chase.
    const next = run.track.find((item) => item.action && !item.done && item.t >= run.time);
    if (next && next !== previous && next.t - run.time <= (next.action === 'jump' ? 0.39 : 0.32)) {
      inputs.push([run.ticks / 2, next.action]);
      Chase.press(run, next.action);
      previous = next;
    }
    if (run.held && previous && run.time >= previous.t + 0.18) Chase.release(run, 'slide');
    Chase.tick(run, emit);
    Chase.tick(run, emit);
    peak = Math.max(peak, run.track.length);
  }
  assert.equal(run.time, seconds);
  return { peak, inputs };
}
