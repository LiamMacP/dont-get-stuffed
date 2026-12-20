import type { Run } from './chase.ts';
// A late frame should not teleport a present. Keep isolated jumps below
// two 60 Hz frames and pay back short stalls gradually. Sustained 20–30 Hz
// devices need a larger step to approach real time. Physics stays at 120 Hz.
export function createFramePacer() {
  let debt = 0,
    wasSlow = false;
  return (elapsed: number) => {
    const raw = Math.max(0, elapsed);
    const slow = raw > 1 / 30 + 0.0001;
    const cap = slow && wasSlow ? 1 / 18 : 1 / 30;
    const pending = debt + Math.min(0.2, raw);
    const dt = Math.min(pending, cap, raw * 1.14);
    debt = Math.min(0.18, pending - dt);
    wasSlow = slow;
    return dt;
  };
}

// Sample both layers at the same instant. Only distant scenery is smoothed.
// Reuse one frame per run, including repeat draws while paused.
export function createCamera(distanceAt: (time: number) => number) {
  const frame = { dist: 0, pan: 0 };
  let previous: number | undefined,
    target = 0,
    step = 0;
  return (run: Pick<Run, 'time' | 'dist'>, extra: number, steady: boolean) => {
    const time = run.time + extra;
    frame.dist = extra ? distanceAt(time) : run.dist;
    if (previous !== undefined && time <= previous) return frame;
    const next = 0.3 * frame.dist + 220 * time;
    if (steady) step = 0;
    else if (previous === undefined || time - previous > 0.25) {
      frame.pan = next;
      step = 0;
    } else {
      step += 0.17 * (next - target - step);
      frame.pan += step;
    }
    previous = time;
    target = next;
    return frame;
  };
}
