import { Chase, type Run } from '../../engine/chase.ts';
import { inputHistoryTicks, replay, type Input } from '../replay.ts';

// Copy mutable state only. The medal counter and decoration decks compare
// shapes by identity, so keep the original course artwork and shape objects.
function copy(run: Run): Run {
  return {
    ...run,
    random: Chase.rng(run.random.state()),
    rhythm: Chase.rng(run.rhythm.state()),
    mapRandom: Chase.rng(run.mapRandom.state()),
    decorations: Chase.rng(run.decorations.state()),
    feats: { ...run.feats },
    track: run.track.map((item) => ({ ...item })),
    gifts: run.gifts.slice(),
    lines: run.lines.slice(),
    previous: { ...run.previous },
    districts: { jump: run.districts.jump.slice(), slide: run.districts.slide.slice() },
    fork: run.fork && { ...run.fork },
    bridge: run.bridge && { ...run.bridge },
    minuteReward: run.minuteReward && { ...run.minuteReward },
    hanging: Object.fromEntries(
      Object.entries(run.hanging).map(([key, deck]) => [
        key,
        { bag: deck.bag.slice(), last: deck.last },
      ]),
    ),
  };
}

// A delayed WebSocket message can arrive after its tick was simulated.
// Keep two checkpoints so even a burst straddling a boundary needs at
// most five seconds of simulation, regardless of how long the race lasts.
export function runner(run: Run) {
  const log: Input[] = [];
  let current = replay(run, log);
  const save = () => ({ run: copy(current.run), cursor: current.cursor });
  let latest = save(),
    previous = latest;
  let rewind = Infinity;

  function record(tick: number, action: Input[1]) {
    if (tick < current.run.ticks) rewind = Math.min(rewind, tick);
    log.push([tick, action]);
  }
  function advance(target: number) {
    // Coalesce all moves received since the last host update. Other
    // players continue from their current tick without being rewound.
    if (rewind !== Infinity) {
      target = Math.max(target, current.run.ticks);
      if (rewind < latest.run.ticks) latest = previous;
      current = replay(copy(latest.run), log, latest.cursor);
      rewind = Infinity;
    }
    while (!current.run.ended && target >= latest.run.ticks + inputHistoryTicks) {
      current.advance(latest.run.ticks + inputHistoryTicks);
      previous = latest;
      latest = save();
    }
    current.advance(target);
  }
  return {
    get run() {
      return current.run;
    },
    log,
    record,
    advance,
    earliestTick: (now: number) => Math.max(0, Math.min(current.run.ticks, now - inputHistoryTicks)),
  };
}
