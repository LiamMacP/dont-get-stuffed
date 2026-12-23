import { randomBytes, randomUUID } from 'node:crypto';
import { Chase } from '../../engine/chase.ts';
import { Wardrobe } from '../../progression/wardrobe.ts';
import { raceTick } from '../replay.ts';
import { runner } from './runner.ts';
import type { Command, Profile } from '../protocol.ts';
import type { Race, Runner } from '../standings.ts';

export type Seat = {
  key: string;
  id: number;
  host: boolean;
  dashboard: boolean;
  name: string;
  look: number;
  ready: boolean;
  online: boolean;
  offlineAt: number;
  roundTrip?: number;
  race?: ReturnType<typeof runner>;
};

function check(valid: unknown, message: string): asserts valid {
  if (!valid) throw new Error(message);
}

const nameKey = (s: string) => s.normalize('NFC').toLowerCase();
const normalDelay = 320;
const maxDelay = 2 * normalDelay;

export function createRoom(now = () => performance.now()) {
  const seats = new Map<string, Seat>();
  let nextId = 0,
    round = 0,
    startAt = 0,
    code = '';
  let previousSeed: number | undefined;
  let inputDelay = normalDelay;
  let phase: Race['phase'] = 'waiting';
  const players = () => [...seats.values()].filter((s) => !s.dashboard);
  const has = (s: Seat) => seats.has(s.key);

  function setProfile(seat: Seat, profile: Profile) {
    if (profile.dashboard === true) {
      check(seat.host, 'Only the host can run the dashboard.');
      seat.dashboard = true;
      return;
    }
    const others = players().filter((s) => s !== seat);
    check(others.length < 12, 'The lobby is full. Watch on the TV page.');
    check(typeof profile.name === 'string', 'Pick a name.');
    const name = profile.name.trim().replace(/\s+/g, ' ');
    check(
      name && name.length <= 12 && !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(name),
      'Use a name up to 12 characters.',
    );
    check(Wardrobe.look(profile.look), 'Pick another outfit.');
    check(!others.some((s) => nameKey(s.name) === nameKey(name)), 'That name is taken. Try the dice!');
    seat.name = name;
    seat.look = profile.look;
    seat.dashboard = false;
  }

  function join(profile: Profile, host: boolean) {
    check(
      !host || ![...seats.values()].some((s) => s.host),
      'The host is already playing in another tab.',
    );
    const seat: Seat = {
      key: randomUUID(),
      id: ++nextId,
      host,
      online: true,
      ready: false,
      offlineAt: 0,
      dashboard: false,
      name: '',
      look: 0,
    };
    setProfile(seat, profile);
    seats.set(seat.key, seat);
    return seat;
  }

  function disconnect(seat: Seat) {
    seat.online = false;
    seat.offlineAt = now();
    if (phase === 'waiting') seat.ready = false;
  }

  function resume(key: string | undefined, host: boolean) {
    const seat =
      (key ? seats.get(key) : undefined) ??
      (host ? [...seats.values()].find((s) => s.host && !s.online) : undefined);
    if (seat && seat.host === host) {
      seat.online = true;
      return seat;
    }
    return undefined;
  }

  function start(requested = code) {
    const runners = players();
    check(phase === 'waiting' && runners.some((s) => !s.host), 'Invite at least one more player.');
    check(
      runners.every((s) => s.online && (s.host || s.ready)),
      'Waiting for everyone to be ready.',
    );
    check(typeof requested === 'string', 'Check the course code.');
    const seed = randomBytes(4).readUInt32LE();
    const course = Chase.course(requested.trim() || (seed === previousSeed ? seed + 1 : seed));
    check(course, 'Use one to eight letters or numbers.');
    previousSeed = course.seed;
    code = course.code;
    round++;
    inputDelay = normalDelay;
    startAt = now() + 3000;
    phase = 'racing';
    for (const seat of runners) seat.race = runner(Chase.newRun(course, seat.look));
  }

  function command(seat: Seat | undefined, message: Command) {
    check(seat && seat.online && has(seat), 'Join the lobby first.');
    switch (message.type) {
      case 'input': {
        const { tick, action } = message;
        check(
          phase === 'racing' && message.round === round && seat.race && !seat.race.run.ended,
          'Race has finished.',
        );
        const { log } = seat.race;
        const current = raceTick(now() - startAt);
        check(
          current >= -3 &&
            Number.isInteger(tick) &&
            tick >= seat.race.earliestTick(current) &&
            tick <= current + 12,
          'Input outside the race clock.',
        );
        check(action === 'jump' || action === 'slide' || action === 'up', 'Unknown action.');
        check(!log.length || tick >= log.at(-1)![0], 'Input out of order.');
        check(log.length < 8 || log.at(-8)![0] < tick, 'Too many inputs.');
        seat.race.record(tick, action);
        return;
      }
      case 'edit':
        check(phase === 'waiting' && !seat.ready, 'Tap Unready before changing your turkey.');
        return setProfile(seat, message);
      case 'ready':
        check(!seat.host && phase === 'waiting', 'Wait for the next round.');
        seat.ready = message.value === true;
        return;
      case 'leave':
        check(phase === 'waiting', 'Wait for the next lobby.');
        seats.delete(seat.key);
        return;
    }
    check(seat.host, 'Only the host can do that.');
    if (message.type === 'start') return start(message.code);
    if (message.type === 'remove') {
      const other = players().find((s) => s.id === message.id);
      check(phase === 'waiting' && other && !other.host, 'Player is unavailable.');
      seats.delete(other.key);
      return;
    }
    check(message.type === 'next' && phase === 'results', 'Finish the current round first.');
    if (!message.replay) code = '';
    phase = 'waiting';
    startAt = 0;
    for (const s of seats.values()) {
      if (!s.online) seats.delete(s.key);
      s.ready = false;
      s.race = undefined;
    }
  }

  function advance() {
    const time = now();
    // Keep every runner on the same replay tick. Allow up to three round trips
    // for jitter, capped at twice the normal delay. Only shrink between races
    // so a faster ping never jumps the scores ahead.
    if (phase === 'racing' && inputDelay < maxDelay) {
      for (const seat of seats.values()) {
        if (seat.online && seat.race && !seat.race.run.ended && seat.roundTrip)
          inputDelay = Math.max(inputDelay, Math.min(maxDelay, seat.roundTrip * 3));
      }
    }
    const tick = raceTick(time - startAt - inputDelay);
    let changed = false,
      running = false;
    for (const s of seats.values()) {
      if (phase === 'waiting' && !s.online && time - s.offlineAt >= 8000) {
        seats.delete(s.key);
        changed = true;
      }
      if (phase === 'racing' && s.race) {
        // Limit catch-up work after the computer sleeps.
        s.race.advance(Math.min(tick, s.race.run.ticks + 600));
        if (!s.race.run.ended) running = true;
      }
    }
    if (phase === 'racing' && !running) {
      phase = 'results';
      changed = true;
    }
    return changed;
  }

  function view(): Race {
    const rows: Runner[] = [];
    const roster = players();
    for (const { id, name, look, host, ready, online, race } of roster) {
      if (phase !== 'waiting' && !race) continue;
      const run = race?.run;
      rows.push({
        id,
        name,
        look,
        host,
        ready,
        online,
        rank: 0,
        hp: run?.hp ?? Chase.HP,
        score: run?.score ?? 0,
        biscuits: run?.cookies ?? 0,
      });
    }
    rows.sort((a, b) => b.score - a.score || a.id - b.id);
    rows.forEach((s, i) => {
      s.rank = i && s.score === rows[i - 1].score ? rows[i - 1].rank : i + 1;
    });
    return { phase, code, round, startAt, players: rows, waiting: roster.length - rows.length };
  }
  return { join, disconnect, resume, has, command, advance, view, phase: () => phase };
}
