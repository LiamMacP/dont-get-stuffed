import { Chase, type Run } from '../engine/chase.ts';
import type { Move } from '../engine/course.ts';

export type Input = [tick: number, action: Move | 'up'];
export const raceTick = (ms: number) => Math.floor(ms / (Chase.STEP * 1000));
export const inputHistoryTicks = raceTick(2500);
const silent = () => {};

// The host consumes inputs incrementally. A reconnecting browser replays the
// same log from tick zero, without repeating the sounds of earlier events.
export function replay(run: Run, log: Input[] = [], cursor = 0) {
  function advance(target: number) {
    while (run.ticks < target && !run.ended) {
      while (cursor < log.length && log[cursor][0] === run.ticks) {
        const action = log[cursor++][1];
        if (action === 'up') Chase.release(run, 'slide');
        else Chase.press(run, action);
      }
      Chase.tick(run, silent);
    }
  }
  return {
    run,
    log,
    advance,
    get cursor() {
      return cursor;
    },
  };
}
