import { createScores } from './progression/scores.ts';
import { type Goal, type Result, type Run, Chase } from './engine/chase.ts';
import { type Move } from './engine/course.ts';
import { createCamera, createFramePacer } from './engine/motion.ts';

export let Scores = createScores();
// Linked visits use a tab-local Star pass without touching the lobby's own save.
export function useScores(scores: typeof Scores) {
  Scores = scores;
  game.nickname = scores.recent[0]?.name || 'Gobbles';
  game.hat = scores.look ?? 0;
}
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export type GameScreen =
  | 'home'
  | 'help'
  | 'play'
  | 'pause'
  | 'practice'
  | 'setup'
  | 'count'
  | 'shop'
  | 'awards'
  | 'scores'
  | 'end'
  | 'final'
  | 'lobby';
export type RunRecord = Result & ReturnType<typeof Scores.submit> & { joke: string; servedAt: number };
type Lesson = { step: number; after: () => void; waiting: boolean };
// Only the Family Race distribution supplies a race client.
interface RaceClient {
  playing: boolean;
  editing: boolean;
  passStatus: string;
  cancelEdit: () => void;
  picker: (select: (player: number) => void) => void;
  join: () => void;
  input: (move: Move | 'up') => void;
  remaining: () => number;
  delta: () => number;
  finish: () => void;
}
interface Session {
  screen: GameScreen;
  run: Run | null;
  record: RunRecord | null;
  bestToBeat: number;
  lastSeed: number | null;
  nickname: string;
  hat: number;
  kids: boolean;
  goal: Goal;
  lesson: Lesson | null;
  practised: boolean;
  classicPlayer: string | null;
  family: RaceClient | null;
  courseDraft: string;
  lockedUntil: number;
}
// A fresh launch starts in Kids mode. Replays keep the current choice.
export const game: Session = {
  screen: 'home',
  run: null,
  record: null,
  bestToBeat: 0,
  lastSeed: null,
  nickname: Scores.recent[0]?.name || 'Gobbles',
  hat: Scores.look ?? 0,
  kids: true,
  goal: 'endless',
  lesson: null,
  practised: false,
  classicPlayer: null,
  family: null,
  courseDraft: '',
  lockedUntil: 0,
};
export const view = {
  height: 810,
  padY: 0,
  density: 1,
  phoneZoom: 1,
  phoneWide: false,
  topInset: 0,
  nameEdge: 66,
  scoreEdge: 1174,
  resultTop: 0.52,
  lighterPaint: false,
  // Only an explicit choice in the pause menu persists across visits.
  steadyPreference: null as boolean | null,
  autoSteady: reduced,
  get steady() {
    return this.steadyPreference ?? this.autoSteady;
  },
};
export const timing = {
  camera: createCamera(Chase.distance),
  paceFrame: createFramePacer(),
  clock: 0,
  endClock: 0,
  count: 0,
  acc: 0,
  chefX: 73,
  lastFrame: 0,
};
try {
  const preference = localStorage.getItem('dgs-steady');
  if (preference !== null) view.steadyPreference = preference === '1';
  game.practised = localStorage.getItem('dgs-practised') === '1';
} catch {}
export function seed() {
  return typeof window.crypto?.getRandomValues === 'function'
    ? crypto.getRandomValues(new Uint32Array(1))[0]
    : (Math.random() * 2 ** 32) >>> 0;
}

export const chefPositions = [0, 186, 136, 73];
