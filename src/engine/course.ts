import type { Run } from './chase.ts';
/* Each run has its own random stream. Only nearby objects are kept. */

export type Move = 'jump' | 'slide';
export type Power = 'shield' | 'magnet';
export type Course = Readonly<{ code: string; seed: number; kids: boolean }>;
export type Gift = { bottom: number; sx: number; sy: number; half: number; top: number }[];
export type Line = { pairs: number; post: number; half: number };
export type Span = { count: number; post: number; half: number };
type Batch = { count: number; scale: number; gap: number; half: number; top: number };
type Special =
  | { type: 'pudding' | 'gingerbread'; action: 'jump'; shape: Batch }
  | { type: 'train' | 'sleigh'; action: 'jump'; shape: { half: number; top: number } }
  | { type: 'arch' | 'baubles'; action: 'slide'; shape: Span }
  | { type: 'post' | 'bells'; action: 'slide'; shape: { half: number } };
type Position = { t: number; x: number; y: number; done?: boolean };
export type Cookie = Position & {
  type: 'cookie';
  iced?: boolean;
  low?: number;
  pickedY?: number;
  value?: number;
};
export type Obstacle = Position & { style: number; hit?: boolean; hitAt?: number } & (
    | { type: 'gift'; action: 'jump'; shape: Gift }
    | { type: 'line'; action: 'slide'; shape: Line }
    | Special
  );
export type MinuteReward = Position & ({ type: 'carrot' } | { type: 'star' });
export type TrackItem = Cookie | MinuteReward | Obstacle;
export type Fork = {
  time: number;
  high: number;
  low: number;
  startX: number;
  endX: number;
  pickupX: number;
  topPower: Power;
  bottomPower: Power;
  taken?: boolean;
  up?: boolean;
  lip?: number;
};
export type ChaseEvent =
  | ['jump' | 'land' | 'caught' | 'gate' | 'escaped']
  | ['hit' | 'block' | 'clear', Obstacle]
  | ['cookie', Cookie]
  | ['power', Power]
  | ['route', number]
  | ['carrot' | 'star' | 'heal' | 'bonus', MinuteReward];
export type Emit = (...event: ChaseEvent) => void;
export const DECK = 158;
export const METRE = 67,
  ESCAPE_METRES = 5000,
  GATE_APPROACH = ESCAPE_METRES - 40;
// Presentation is the only mode difference. A seed and the same inputs
// produce identical timings, pickups and collisions in either mode.
const start = 480,
  gain = 1500,
  ramp = 50;
// One continuous collision window per batch. Scale the individual treats
// down so even three fit under a single jump, including the outer edges.
function batches(radius: number, height: number, spacing: number) {
  return [1, 0.88, 0.74].map((scale, i) => {
    const gap = spacing * scale;
    return { count: i + 1, scale, gap, half: radius * scale + (i * gap) / 2, top: height * scale };
  });
}
// Each row is one slide. Its posts, biscuit trail and contact window
// are derived from the same width. Even the longest fits a single tap.
function spans(posts: number[], margin: number) {
  return posts.map((post, i) => ({ count: i + 1, post, half: post - margin }));
}
const routes = [
  { name: 'Pudding Pines', action: 'jump', type: 'pudding', batches: batches(43, 92, 103) },
  { name: 'Bell Lane', action: 'slide', type: 'bells', shape: { half: 132 } },
  { name: 'Toy Town', action: 'jump', type: 'train', shape: { half: 81, top: 108 } },
  { name: 'Candy Canyon', action: 'slide', type: 'arch', spans: spans([104, 153, 200], 21) },
  { name: 'Gingerbread Row', action: 'jump', type: 'gingerbread', batches: batches(51, 136, 128) },
  { name: 'Bauble Bay', action: 'slide', type: 'baubles', spans: spans([86, 136, 187, 217], 26) },
  { name: 'Sleigh Hill', action: 'jump', type: 'sleigh', shape: { half: 96, top: 117 } },
  { name: 'North Pole', action: 'slide', type: 'post', shape: { half: 107 } },
] as const;
// The art and collision checks share each box's footprint and height.
const gifts = [
  [[0.74, 0.74]],
  [[1, 1]],
  [[1.29, 1.27]],
  [
    [1.11, 0.95],
    [0.87, 0.75],
  ],
  [
    [1.18, 0.82],
    [0.93, 0.68],
    [0.7, 0.55],
  ],
].map((boxes) => {
  let bottom = 0;
  return boxes.map(([sx, sy]) => {
    const layer = { sx, sy, bottom, half: 47 * sx + 4, top: bottom + 77 * sy };
    bottom = layer.top;
    return layer;
  });
});
const lines = [1, 2, 3].map((pairs) => {
  const post = 101 + 57 * (pairs - 1);
  return { pairs, post, half: post - 22 };
});
// Only break out of the sorted track once every possible obstacle is clear.
const shapes = routes.flatMap<{ half: number }>((area) =>
  'spans' in area ? area.spans : 'batches' in area ? area.batches : [area.shape],
);
const widest = Math.max(...[...shapes, ...lines, ...gifts.flat()].map((shape) => shape.half));
function speed(t: number) {
  return start - gain * Math.expm1(-t / ramp);
}
const stride = (v: number) => Math.sqrt(v * 480) * 0.035;
// Integral of the pace curve. Contact times hold even as the scene accelerates.
function distance(t: number) {
  return start * t + gain * (t + ramp * Math.expm1(-t / ramp));
}
function rng(seed: number) {
  const next = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  next.state = () => seed;
  return next;
}
// Codes are portable across the local file and the static site. Generated
// codes encode all 32 bits. Players can also agree on a word of their own.
function course(value: number, kids?: boolean): Course;
function course(value: unknown, kids?: boolean): Course | null;
function course(value: unknown, kids = true): Course | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const code =
    typeof value === 'number'
      ? (value >>> 0).toString(16).padStart(8, '0').toUpperCase()
      : String(value).trim().toUpperCase().replace(/[ -]/g, '');
  if (!/^[A-Z0-9]{1,8}$/.test(code)) return null;
  const hex = /^[A-F0-9]{8}$/.test(code);
  let seed = hex ? parseInt(code, 16) : 2166136261;
  if (!hex)
    for (let i = 0; i < code.length; i++) seed = Math.imul(seed ^ code.charCodeAt(i), 16777619) >>> 0;
  return Object.freeze({ seed, code: hex ? code.slice(0, 4) + '-' + code.slice(4) : code, kids });
}
function addCookie(r: Run, t: number, y: number) {
  const cookie: Cookie = { type: 'cookie', t, x: distance(t), y };
  r.track.push(cookie);
  return cookie;
}
function pick<T>(r: Run, bag: T[], shapes: T[], openingChoices: number) {
  if (!bag.length) bag.push(...shapes);
  const n = r.index <= 2 ? Math.min(bag.length, openingChoices) : bag.length;
  return bag.splice(Math.floor(r.random() * n), 1)[0];
}
// Deal all lengths before repeating. A separate stream leaves the
// original course, fork choices and obstacle timings intact.
function hanging(r: Run, area: { type: string; spans: Span[] }) {
  const deck = (r.hanging[area.type] ??= { bag: [] });
  if (!deck.bag.length) deck.bag.push(...area.spans);
  const bag = deck.bag,
    last = bag.length > 1 && deck.last ? bag.indexOf(deck.last) : -1;
  const index = Math.floor(r.decorations() * (bag.length - (last >= 0 ? 1 : 0)));
  deck.last = bag.splice(last >= 0 && index >= last ? index + 1 : index, 1)[0];
  return deck.last;
}
function obstacle(r: Run, t: number, action: Move, local: boolean) {
  const special = routes[r.route];
  const position = { t, x: distance(t), y: 0 };
  if (action === 'jump') {
    // Roll gift size before style to preserve the course's seeded draw order.
    const boxes = !local ? (r.practice ? gifts[1] : pick(r, r.gifts, gifts, 3)) : null;
    const style = Math.floor(r.random() * 3);
    const high = r.random() < 0.45;
    addCookie(r, t - 0.19, 193);
    if (boxes) r.track.push({ ...position, type: 'gift', action, shape: boxes, style });
    else if (special.action === 'jump') {
      if ('batches' in special) {
        const size = style === 1 ? 0 : style === 2 && t >= 12 ? 2 : 1;
        r.track.push({ ...position, type: special.type, action, shape: special.batches[size], style });
      } else r.track.push({ ...position, type: special.type, action, shape: special.shape, style });
    }
    const prize = addCookie(r, t, high ? 288 + 18 * Math.min(t / 90, 1) : 257);
    if (boxes?.length === 3) prize.iced = true;
    addCookie(r, t + 0.19, 193);
  } else {
    let hazard: Obstacle;
    if (!local) {
      const shape = r.practice ? lines[0] : pick(r, r.lines, lines, 1);
      hazard = { ...position, type: 'line', action, shape, style: 0 };
    } else if (special.action === 'slide') {
      hazard =
        'spans' in special
          ? { ...position, type: special.type, action, shape: hanging(r, special), style: 0 }
          : { ...position, type: special.type, action, shape: special.shape, style: 0 };
    } else throw new Error('Slide obstacle requires a slide route');
    const spread = Math.max(0.16, (hazard.shape.half - 10) / speed(t));
    addCookie(r, t - spread, 33);
    r.track.push(hazard);
    addCookie(r, t, 33);
    addCookie(r, t + spread, 33);
  }
}
function lowBiscuits(r: Run, t: number) {
  addCookie(r, t - 0.094, 72);
  addCookie(r, t + 0.094, 72);
}
// Reserve the gap in advance, but choose the reward from the runner's
// health at the minute chime. Keep the track sorted for drawing and hits.
const REWARD_DELAY = 0.9;
export function addMinuteReward(r: Run, type: MinuteReward['type']) {
  const t = r.time + REWARD_DELAY;
  const reward: MinuteReward = { type, t, x: distance(t), y: 277 };
  const next = r.track.findIndex((item) => item.x > reward.x);
  r.track.splice(next < 0 ? r.track.length : next, 0, reward);
  return reward;
}
// Deal every district in each lane before refilling. Both lanes are
// always dealt, so a different choice never changes later fork offers.
function district(r: Run, lane: Move) {
  const bag = r.districts[lane];
  if (!bag.length) {
    for (let i = 0; i < routes.length; i++) if (routes[i].action === lane) bag.push(i);
    const last = r.previous[lane];
    if (bag.includes(last)) bag.push(...bag.splice(bag.indexOf(last), 1));
  }
  const n = bag.length - Number(bag.length > 1 && bag[bag.length - 1] === r.previous[lane]);
  const place = bag.splice(Math.floor(r.mapRandom() * n), 1)[0];
  r.previous[lane] = place;
  return place;
}
function split(r: Run) {
  const time = r.nextFork;
  const swap = r.pickIndex++ % 2 === 1;
  r.fork = {
    time,
    high: district(r, 'jump'),
    low: district(r, 'slide'),
    startX: distance(time + 0.12),
    endX: distance(time + 2.42),
    pickupX: distance(time + 1.27),
    topPower: swap ? 'magnet' : 'shield',
    bottomPower: swap ? 'shield' : 'magnet',
  };
  for (const dt of [-0.18, 0, 0.24, 0.48, 0.72, 0.96, 1.59, 1.83, 2.07, 2.31]) {
    const pair = addCookie(r, time + dt, dt === 0 ? 257 : DECK + 64);
    pair.low = 48;
    pair.iced = dt === 0.72 || dt === 2.07;
  }
  r.nextFork += 20;
}
function fill(r: Run) {
  if (r.fork) return;
  while (r.nextTime < r.time + 4.5) {
    // Leave the whole contact window behind the runner before the automatic sprint.
    if (r.goal === 'escape' && distance(r.nextTime) + widest >= GATE_APPROACH * METRE) {
      r.nextTime = Infinity;
      // A biscuit trail from the previous obstacle can extend into the gap.
      while (r.track.length && r.track.at(-1)!.x + 48 >= GATE_APPROACH * METRE) r.track.pop();
      return;
    }
    const i = r.index++,
      t = r.nextTime,
      rand = r.random,
      area = routes[r.route];
    const opposite = r.last === 'jump' ? 'slide' : 'jump';
    // Route-specific stretches favour the local hazard. Mix short
    // flurries, repeat moves and breathers without a fixed six-beat cycle.
    const featured = i === 2 || r.newArea;
    let action = featured
      ? area.action
      : rand() < (area.action === 'jump' ? 0.58 : 0.42)
        ? 'jump'
        : 'slide';
    if (i === 1 || r.same >= 3 || r.switchNext) action = opposite;
    r.same = r.last === action ? r.same + 1 : 1;
    r.last = action;
    const local = action === area.action && (featured || (i > 2 && !r.wasLocal && rand() < 0.72));
    r.newArea = false;
    r.wasLocal = local;
    obstacle(r, t, action, local);
    // The beat stream is independent of the scenery, route and pickups.
    // Short combinations must change action so a second jump is never
    // required before the first one has landed (0.835 s of airtime).
    const ease = Math.exp(-t / 38),
      beat = r.rhythm(),
      jitter = r.rhythm();
    let gap = Math.max(0.81 + 0.46 * ease, 940 / speed(t)) + jitter * (0.15 + 0.18 * ease);
    if (i < 2) gap = (i === 0 ? 2.08 : 1.86) + jitter * 0.29;
    else if (r.rush > 0 || (t > 16 && beat < 0.17)) {
      if (!r.rush) r.rush = t < 42 ? 2 : t < 85 ? 3 : 4;
      gap = 0.68 + 0.47 * ease + 0.1 * jitter;
      r.rush--;
    } else if (beat > 0.94) gap = 1.54 + ease * 0.44 + jitter * 0.36;
    r.switchNext = gap < 0.88;
    if (t + gap >= r.nextFork - 1.26) {
      if (r.nextFork - t > 2.5) lowBiscuits(r, (t + r.nextFork) / 2);
      split(r);
      return;
    }
    if (t + gap >= r.nextMinute - 0.44) {
      if (r.nextMinute - t > 1.6) lowBiscuits(r, (t + r.nextMinute) / 2);
      lowBiscuits(r, r.nextMinute + REWARD_DELAY);
      r.switchNext = false;
      r.rush = 0;
      r.nextTime = r.nextMinute + 2.13;
      r.nextMinute += 60;
      continue;
    }
    if (i >= 2 && gap > 1.8 && rand() < 0.57) {
      addCookie(r, t + gap * 0.5 - 0.145, 223);
      addCookie(r, t + gap * 0.5, 268);
      addCookie(r, t + gap * 0.5 + 0.145, 223);
    } else if (i >= 2 && gap > 1.42) lowBiscuits(r, t + gap * 0.5);
    r.nextTime = t + gap;
  }
}

function startTrack(r: Run) {
  if (r.practice) {
    obstacle(r, 0.43, 'jump', false);
    obstacle(r, 2.23, 'slide', false);
  } else {
    r.nextTime += r.rhythm() * 0.52 - 0.26;
    for (const t of [1.01, 1.21, 1.41]) addCookie(r, t, 70);
    fill(r);
  }
}
export { course, rng, fill, startTrack, distance, speed, stride, start, widest, gifts, lines, routes };
