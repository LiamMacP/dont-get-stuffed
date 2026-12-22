import { game, seed, timing, chefPositions, Scores } from './session.ts';
import { type Course } from './engine/course.ts';
import { Chase, type Run, type Result } from './engine/chase.ts';
import { createCamera, createFramePacer } from './engine/motion.ts';
import { startNotices, awardedIds } from './ui/notices.ts';
import { clearEffects } from './rendering/effects.ts';
import { AudioGame } from './audio/sound.ts';
import { askForCode } from './ui/classic.ts';
import { show } from './ui/screen.ts';

const caughtText = [
  'All that cardio. Straight to my thighs.',
  'I’ll have the legs. You’re done with them.',
  'A lovely finish. Notes of sage and blind panic.',
  'Bloody delicious. Shame about the hat.',
  'I’ve opened a rather nice red in your honour.',
  'I do like a bird that makes me work for it.',
  'So much for a quiet dinner for two.',
  'You’ll be even better in a sandwich tomorrow.',
];
let lastRoast = -1;
function dinnerJoke() {
  if (game.kids) return snackText[seed() % snackText.length];
  lastRoast =
    lastRoast === -1
      ? seed() % caughtText.length
      : (lastRoast + 1 + (seed() % (caughtText.length - 1))) % caughtText.length;
  return caughtText[lastRoast];
}
const snackText = [
  'The chef just wanted to share his snack!',
  'All that running for one enormous carrot.',
  'A crunchy prize for a speedy turkey!',
  'The fastest snack delivery in town.',
];
export function resetTrack(player: number, recipe: Course, training: boolean) {
  game.record = null;
  game.run = Chase.newRun(recipe, player, training, game.family ? 'endless' : game.goal);
  timing.camera = createCamera(Chase.distance);
  timing.paceFrame = createFramePacer();
  startNotices(game.run);
  clearEffects();
  timing.chefX = chefPositions[3];
  resetStreak();
  timing.endClock = 0;
  timing.acc = 0;
  timing.lastFrame = performance.now();
  AudioGame.reset();
  return game.run;
}
export function beginRun() {
  if (!game.kids && game.classicPlayer !== Scores.id(game.nickname)) {
    game.classicPlayer = null;
    askForCode(beginRun);
    return;
  }
  let recipe = game.courseDraft ? Chase.course(game.courseDraft, game.kids) : null;
  if (!recipe) {
    const next = seed();
    recipe = Chase.course(next === game.lastSeed ? (next + 1) >>> 0 : next, game.kids);
  }
  game.lastSeed = recipe.seed;
  Scores.restore();
  game.bestToBeat = Scores.rows(game.kids, game.goal)[0]?.score || 0;
  resetTrack(game.hat, recipe, false);
  countdown();
}
export function countdown() {
  timing.count = 2.01;
  timing.acc = 0;
  timing.lastFrame = performance.now();
  const goal = game.run?.goal === 'escape' ? ' Reach the gate at 5 kilometres.' : '';
  show('count', '', game.nickname + ' is ready.' + goal + ' Use Up to jump and Down to slide.');
  AudioGame.sfx('tick');
}
// The result belongs to the last simulation tick. Only the score sheet
// waits for the chef animation, so closing the page cannot lose the run.
export function bankResult(result: Result, feats: Run['feats']) {
  if (game.record) return;
  const placement = Scores.submit(game.kids, game.nickname, result, feats);
  placement.earned = [...new Set([...awardedIds(), ...placement.earned])];
  game.record = {
    ...result,
    ...placement,
    joke: result.escaped ? 'The chef can keep the sprouts.' : dinnerJoke(),
    servedAt: 0,
  };
}

export const streak = { lastCookie: -3, notes: 0, lastDust: 0, points: 0 };
function resetStreak() {
  streak.lastCookie = -3;
  streak.lastDust = 0;
  streak.notes = 0;
}
