import type { Run } from './chase.ts';

// First reduce the drawing buffer. Only persistent stalls at the lower
// resolution should turn off scrolling.
export function createFrameMonitor() {
  let sampledMs = 0,
    lateMs = 0,
    frames = 0,
    fastFrames = 0,
    fastMs = 0,
    interruptions = 0,
    wasFast = false;
  function reset() {
    sampledMs = lateMs = frames = fastFrames = fastMs = interruptions = 0;
    wasFast = false;
  }
  function observe(elapsedMs: number, lighterPaint: boolean, hit: boolean) {
    if (elapsedMs <= 0) return false;
    const ms = Math.min(50, elapsedMs);
    sampledMs += ms;
    lateMs += Math.max(0, ms - 1000 / 60);
    // A missed refresh on a 120 Hz screen still looks like a normal
    // 60 Hz frame. Estimate the faster cadence from the short intervals.
    frames++;
    const fast = ms < 12.5;
    if (fast) {
      fastFrames++;
      fastMs += ms;
    } else if (wasFast) interruptions++;
    wasFast = fast;
    if (sampledMs < (lighterPaint ? 2000 : 750) || hit) return false;
    // Count frames rather than time so the slower frames don't dominate
    // the sample. A single refresh rate change is only one interruption.
    // Keep the 60 Hz threshold for still scenery.
    if (!lighterPaint && fastFrames >= frames / 3 && interruptions >= 3) {
      lateMs = Math.max(lateMs, sampledMs - frames * (fastMs / fastFrames));
    }
    const reduce = lateMs > sampledMs * 0.15;
    reset();
    return reduce;
  }
  return { observe, reset };
}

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
