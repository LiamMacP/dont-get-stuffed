import type { Run } from './chase.ts';
// A 33 ms hitch can move a late-game obstacle four frames on a 120 Hz
// display. Limit isolated jumps relative to the recent display interval
// and pay back the remaining time gradually. Physics stays at 120 Hz.
export function createFramePacer() {
  let debt = 0,
    interval = 1 / 60,
    wasSlow = false;
  return (elapsed: number) => {
    if (elapsed <= 0) return 0;
    // Give a sustained 30 Hz display room to catch up, including jitter.
    const slow = elapsed > 1 / 32;
    const cap = slow && wasSlow ? 1 / 18 : 1 / 30;
    // Adapt to repeated misses in small steps. A second hitch may itself
    // be very long, so don't adopt its duration as the new display rate.
    if (debt > 0 && elapsed > interval * 1.25) interval = Math.min(cap, interval * 1.25);
    const pending = debt + Math.min(0.2, elapsed);
    const dt = Math.min(pending, cap, interval * 1.25, Math.max(interval, elapsed * 1.14));
    debt = Math.min(0.18, pending - dt);
    interval += (Math.min(1 / 18, elapsed) - interval) * 0.05;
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
