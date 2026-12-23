import {
  course,
  rng,
  fill,
  addMinuteReward,
  startTrack,
  distance,
  speed,
  stride,
  start,
  widest,
  gifts,
  lines,
  routes,
  DECK,
  METRE,
  ESCAPE_METRES,
  GATE_APPROACH,
} from './course.ts';
import type {
  Move,
  Power,
  Course,
  Fork,
  MinuteReward,
  Span,
  Gift,
  Line,
  TrackItem,
  Emit,
} from './course.ts';
const HZ = 120,
  STEP = 1 / HZ,
  RECOVERY_TICKS = HZ,
  POWER_TICKS = 8 * HZ,
  X = 378,
  FLOOR = 608,
  HP = 3,
  BONUS_BISCUITS = 5,
  GRAVITY = 2180,
  LIFT = 910;
export type Goal = 'endless' | 'escape';
export type Run = ReturnType<typeof createRun>;
export type Result = ReturnType<typeof result>;

// The starting scores and powers are known before a course is chosen.
// Preparing them never builds the track or advances a random generator.
export function startingStats(goal: Goal) {
  return {
    goal,
    time: 0,
    ticks: 0,
    metres: 0,
    score: 0,
    cookies: 0,
    hp: HP,
    pace: 1,
    healedAt: -10,
    shield: false,
    power: '' as Power | '',
    powerEndTick: 0,
  };
}
export type RunStats = ReturnType<typeof startingStats>;

function createRun(recipe: Course, player: number, practice: boolean, goal: Goal) {
  return {
    ...startingStats(goal),
    player,
    kids: recipe.kids,
    seed: recipe.seed,
    code: recipe.code,
    practice,
    track: [] as TrackItem[],
    random: rng(recipe.seed),
    last: null as Move | null,
    same: 0,
    wasLocal: false,
    rhythm: rng(recipe.seed ^ 0x5bf03635),
    mapRandom: rng(recipe.seed ^ 0x782576ac),
    rush: 0,
    switchNext: false,
    decorations: rng(recipe.seed ^ 0x93ed7b21),
    hanging: {} as Record<string, { bag: Span[]; last?: Span }>,
    districts: { jump: [] as number[], slide: [] as number[] },
    previous: { jump: recipe.seed % routes.length, slide: recipe.seed % routes.length },
    route: recipe.seed % routes.length,
    newArea: false,
    nextFork: 12,
    fork: null as Fork | null,
    entered: 0,
    lastLane: undefined as boolean | undefined,
    bridge: null as Fork | null,
    floor: 0,
    under: false,
    pickIndex: recipe.seed & 1,
    powerAt: -10,
    gifts: [] as Gift[],
    lines: [] as Line[],
    nextMinute: 60,
    heartsWon: 0,
    recoveryEndTick: 0,
    feats: {
      specials: 0,
      gifts: 0,
      lines: 0,
      stacks: 0,
      towers: 0,
      longLines: 0,
      shapes: 0,
      clean: 0,
      bestClean: 0,
      upper: 0,
      lower: 0,
      icy: 0,
      blocks: 0,
      magnetic: 0,
      districts: 0,
      switches: 0,
      bestSwitches: 0,
      lastHeart: 0,
      bestLast: 0,
      firstHit: null as number | null,
      midair: 0,
      low: 0,
      chain: 0,
      bestChain: 0,
    },
    index: 0,
    nextTime: 2.8,
    dist: 0,
    y: 0,
    vy: 0,
    slide: 0,
    held: false,
    buffer: 0,
    flash: 0,
    ended: false,
    stepPhase: 0,
    stepRate: stride(start),
    safe: 0,
  };
}
function newRun(recipe: Course, player: number, practice = false, goal: Goal = 'endless') {
  const r = createRun(recipe, player, practice, practice ? 'endless' : goal);
  startTrack(r);
  return r;
}
const isSliding = (r: Run) => (r.under || r.slide > 0) && r.y <= r.floor;
const finishing = (r: Run) => r.goal === 'escape' && r.metres >= GATE_APPROACH && r.hp > 0;
function press(r: Run | null, type: Move) {
  if (!r || r.ended || finishing(r)) return;
  if (type === 'jump') {
    r.held = false;
    if (!r.under) r.buffer = 0.145;
  } else {
    r.buffer = 0;
    r.slide = 0.84;
    r.held = true;
    if (r.y > r.floor) r.vy = Math.min(r.vy, -1330);
  }
}
function release(r: Run | null, type: Move) {
  if (r && type === 'slide') r.held = false;
}
// The course fixes the magnet lane. A hit on the approach can still change the other offer.
function bridgePower(r: Run, bridge: Fork, up: boolean): Power {
  if (up === bridge.magnetUp) return 'magnet';
  return r.shield ? 'double' : 'shield';
}
function timedPower(r: Run) {
  return r.ticks < r.powerEndTick ? r.power : '';
}
function biscuitValue(r: Run, value: number) {
  return timedPower(r) === 'double' ? value * 2 : value;
}
function bonusBiscuits(r: Run) {
  return biscuitValue(r, BONUS_BISCUITS);
}
function collectStar(r: Run, value: number) {
  const f = r.feats;
  r.cookies += value;
  if (r.y > r.floor) f.midair++;
  if (isSliding(r)) f.low++;
  f.bestChain = Math.max(f.bestChain, ++f.chain);
}
function checkMinuteReward(r: Run, o: MinuteReward, dx: number, emit: Emit) {
  // The beak is well ahead of the feet. Count the face on approach and
  // the wing on the way past, even on a rising or falling jump.
  const aboveFeet = o.y - r.y;
  const head = dx >= -15 && dx <= 115 && aboveFeet <= 182;
  const wing = dx >= -76 && dx <= 55 && aboveFeet <= 146;
  if (r.y > 0 && (head || wing)) {
    o.done = true;
    if (o.type === 'star') {
      collectStar(r, bonusBiscuits(r));
      emit('bonus', o);
    } else if (r.hp < HP) {
      r.hp++;
      r.feats.lastHeart = 0;
      r.healedAt = r.time;
      r.heartsWon++;
      emit('heal', o);
    }
  } else if (dx < -215) o.done = true;
}
function crossBridge(r: Run, emit: Emit) {
  if (r.fork && r.time >= r.fork.time) {
    const b = (r.bridge = r.fork);
    // Honour even a just-pressed jump at the leading edge.
    b.up = r.y > 65 || r.vy > 0;
    b.lip = Math.min(r.y, 65);
    r.route = b.up ? b.high : b.low;
    const f = r.feats;
    if (b.up) f.upper++;
    else f.lower++;
    f.switches = r.lastLane !== undefined && b.up !== r.lastLane ? f.switches + 1 : 0;
    f.bestSwitches = Math.max(f.bestSwitches, f.switches);
    r.lastLane = b.up;
    r.entered = r.time;
    r.newArea = true;
    r.fork = null;
    // Leave a clear landing and a full action window on the far side.
    r.rush = 0;
    r.switchNext = false;
    r.nextTime = r.time + 3.48 + r.rhythm() * 0.22;
    if (!b.up) {
      r.vy = Math.min(0, r.vy);
      r.buffer = 0;
    }
    emit('route', r.route);
  }
  const b = r.bridge;
  if (!b) return;
  const age = r.time - b.time;
  r.under = !b.up && age < 2.53;
  if (b.up && r.dist < b.endX) {
    // A late jumper can catch the lip and ride up the snow bank.
    r.floor = Math.min(DECK, b.lip! + ((DECK - b.lip!) * age) / 0.2);
    if (r.y < r.floor) {
      r.y = r.floor;
      r.vy = 0;
    }
  } else r.floor = 0;
  if (!b.taken && r.dist >= b.pickupX - 48) {
    b.taken = true;
    r.power = bridgePower(r, b, b.up!);
    r.powerAt = r.time;
    r.powerEndTick = r.power === 'shield' ? 0 : r.ticks + POWER_TICKS;
    if (r.power === 'shield') r.shield = true;
    emit('power', r.power);
  }
  if (age > 3.75) r.bridge = null;
}
function tick(r: Run, emit: Emit) {
  if (r.ended) return;
  r.time = ++r.ticks / HZ;
  r.dist = distance(r.time);
  const v = speed(r.time);
  r.pace = v / start;
  r.stepRate = stride(v);
  r.stepPhase += r.stepRate * STEP;
  while (r.track.length && r.track[0].x < r.dist - 640) r.track.shift();
  if (!r.practice) fill(r);
  r.flash = Math.max(0, r.flash - STEP);
  if (r.buffer > 0 && r.y === r.floor && !r.under) {
    r.vy = r.floor ? 375 : LIFT;
    r.buffer = 0;
    r.slide = 0;
    r.held = false;
    emit('jump');
  }
  r.buffer = Math.max(0, r.buffer - STEP);
  if (r.vy !== 0 || r.y > r.floor) {
    r.y += r.vy * STEP - (GRAVITY * STEP * STEP) / 2;
    r.vy -= GRAVITY * STEP;
    if (r.y <= r.floor) {
      r.y = r.floor;
      r.vy = 0;
      emit('land');
    }
  }
  r.slide = Math.max(r.held ? 0.06 : 0, r.slide - STEP);
  if (r.fork || r.bridge) crossBridge(r, emit);
  const low = isSliding(r),
    magnet = timedPower(r) === 'magnet',
    f = r.feats;
  for (const o of r.track) {
    const dx = o.x - r.dist;
    if (dx > widest) break;
    if (o.done) continue;
    if (o.type === 'cookie') {
      const height = r.y + (low ? 35 : 72);
      const reach = low ? 44 : 54;
      const bottom = o.low && (r.bridge ? !r.bridge.up : height < (o.y + o.low) / 2);
      const y = bottom ? o.low! : o.y;
      if (Math.abs(dx) < 46 && (magnet || Math.abs(y - height) < reach)) {
        o.pickedY = magnet ? height : y;
        const icy = o.iced && !bottom;
        o.value = biscuitValue(r, icy ? 3 : 1);
        if (icy) f.icy++;
        if (magnet) f.magnetic++;
        o.done = true;
        collectStar(r, o.value);
        emit('cookie', o);
      } else if (dx < -48) {
        o.done = true;
        f.chain = 0;
      }
      continue;
    }
    if (o.type === 'carrot' || o.type === 'star') {
      checkMinuteReward(r, o, dx, emit);
      continue;
    }
    const gift = o.type === 'gift';
    const half = gift ? o.shape[0].half : o.shape.half;
    if (dx < -half) {
      o.done = true;
      r.safe++;
      if (gift) {
        f.gifts++;
        f.shapes |= 1 << gifts.indexOf(o.shape);
        if (o.shape.length > 1) f.stacks++;
        if (o.shape.length === 3) f.towers++;
      } else if (o.type === 'line') {
        f.lines++;
        f.shapes |= 1 << (4 + o.shape.pairs);
        if (o.shape.pairs === 3) f.longLines++;
      } else {
        f.specials++;
        f.districts |= 1 << r.route;
      }
      f.bestClean = Math.max(f.bestClean, ++f.clean);
      if (r.hp === 1) f.bestLast = Math.max(f.bestLast, ++f.lastHeart);
      emit('clear', o);
      continue;
    }
    if (dx > half) continue;
    const hit = gift
      ? o.shape.some((b) => Math.abs(dx) <= b.half && r.y < b.top - 16)
      : o.action === 'slide'
        ? !low
        : r.y < o.shape.top - 13;
    if (hit) {
      o.done = true;
      o.hit = true;
      o.hitAt = r.time;
      if (!r.practice) {
        f.clean = 0;
        f.lastHeart = 0;
        // A touch during recovery still breaks a streak, but costs no heart or shield.
        if (r.ticks < r.recoveryEndTick) continue;
        if (r.shield) {
          r.shield = false;
          f.blocks++;
          emit('block', o);
          continue;
        }
        f.firstHit ??= r.time;
        r.hp--;
        if (r.hp) r.recoveryEndTick = r.ticks + RECOVERY_TICKS;
        r.flash = 0.51;
        emit('hit', o);
        if (!r.hp) break;
      }
    }
  }
  if (!r.practice && r.hp && r.ticks % (60 * HZ) === 0) {
    const reward = addMinuteReward(r, r.hp === HP ? 'star' : 'carrot');
    emit(reward.type, reward);
  }
  const previous = r.metres;
  r.metres = Math.floor(r.dist / METRE);
  r.score = r.metres + r.cookies * 10;
  if (!r.hp) {
    r.ended = true;
    emit('caught');
  } else if (finishing(r)) {
    if (previous < GATE_APPROACH) {
      r.held = false;
      r.slide = r.buffer = 0;
      emit('gate');
    }
    if (r.metres >= ESCAPE_METRES) {
      r.ended = true;
      emit('escaped');
    }
  }
}
function result(r: Run) {
  const { player, time, cookies, score, metres, safe, heartsWon, seed, code, goal } = r;
  return {
    player,
    time,
    cookies,
    score,
    metres,
    safe,
    heartsWon,
    seed,
    code,
    goal,
    escaped: r.ended && finishing(r),
  };
}
export const Chase = {
  course,
  newRun,
  bridgePower,
  timedPower,
  bonusBiscuits,
  finishing,
  isSliding,
  tick,
  press,
  release,
  result,
  distance,
  speed,
  stride,
  rng,
  STEP,
  RECOVERY_TICKS,
  X,
  FLOOR,
  DECK,
  HP,
  BONUS_BISCUITS,
  gifts,
  lines,
  routes,
};
