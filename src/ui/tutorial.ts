import { show, home } from './screen.ts';
import { closeBtn, action, $, stage, icon } from './dom.ts';
import { game, reduced } from '../session.ts';
import { redrawStill, wake } from '../loop.ts';
import { resetTrack } from '../round.ts';
import { Chase } from '../engine/chase.ts';
import { clearPress } from '../controls/input.ts';
import { clearEffects } from '../rendering/effects.ts';
import { AudioGame } from '../audio/sound.ts';
import { type Move } from '../engine/course.ts';

export function showHelp() {
  const touch = matchMedia('(pointer:coarse)').matches;
  const row = (prop: string, h: string, p: string) =>
    '<div class="rule"><canvas width="360" height="256" data-prop="' +
    prop +
    '" aria-hidden="true"></canvas><div><b>' +
    h +
    '</b><p>' +
    p +
    '</p></div></div>';
  show(
    'help',
    '<h1>How to play</h1>' +
      closeBtn +
      row(
        'gift',
        'Jump over anything on the snow',
        (touch ? 'Swipe up or tap right.' : 'Press ↑, W or Space.') +
          ' Lose a heart? The gold ring protects you for one second.',
      ) +
      row(
        'line',
        'Slide under anything hanging',
        (touch ? 'Swipe down or tap left.' : 'Press ↓ or S.') +
          ' Hold for long lines. Chevrons mean slide.',
      ) +
      row(
        'cookie',
        'Collect star biscuits',
        'Small gold stars count as one, icy blue as three. Get 10 points per biscuit and 1 per metre.',
      ) +
      row(
        'power',
        'Jump onto a bridge or zip underneath',
        'A shield blocks one hit. Already shielded? Choose ×2 biscuits or a magnet that pulls in small stars. Both last 8 seconds.',
      ) +
      row(
        'minute',
        'Jump every minute',
        'Catch a carrot to win back a heart. Got all three? The star gives you 5 biscuits, or 10 with ×2.',
      ) +
      '<div class="actions">' +
      action('try', 'Try tutorial', 'book') +
      action('got', 'Got it!', '', 'small') +
      '</div>',
    'How to play',
  );
  $('got').onclick = home;
  $('try').onclick = () => practice(game.hat, home);
}
export function practice(player: number, after: () => void) {
  game.lesson = { step: 0, after, waiting: true };
  resetTrack(player, Chase.course(55, game.kids), true);
  show('practice');
  promptLesson(0);
}
export function promptLesson(step: number) {
  const { lesson } = game;
  if (!lesson) return;
  lesson.step = step;
  lesson.waiting = true;
  clearPress();
  clearEffects();
  const done = step === 2;
  const target = done ? '' : step ? 'slide' : 'jump';
  stage.dataset.move = target;
  $('touch').hidden = done;
  $('ready').hidden = !done;
  $('skip').hidden = done;
  $('ready').innerHTML =
    icon(lesson.after === home ? 'home' : 'play') +
    (lesson.after === home ? 'Back to title' : 'Start chase');
  $('lessonHeading').textContent = done
    ? 'You’ve got it!'
    : step
      ? 'Slide under the washing'
      : 'Jump the present';
  const touch = matchMedia('(pointer:coarse)').matches;
  $('lessonHint').textContent = done
    ? 'Lose all three hearts and you’re caught! Each minute, jump for a carrot to heal or a ×5 star at full health.'
    : touch
      ? step
        ? 'Swipe down or tap left. Hold for longer lines.'
        : 'Swipe up or tap right to jump. Grab biscuits for the shop!'
      : step
        ? 'Tap Slide or press ↓. Hold for longer lines.'
        : 'Tap Jump or press ↑. Each star biscuit is worth 10 points.';
  $('announce').textContent = done ? 'Practice complete.' : 'Practice move ' + (step + 1) + ' of 2.';
  if (done) AudioGame.sfx('go');
  // Reduced-motion prompts sleep until the player makes the next move.
  if (reduced && step > 0) redrawStill();
}
export function teachMove(key: Move) {
  const required = stage.dataset.move;
  if (!game.lesson?.waiting || !required) return;
  if (key !== required) {
    $('lessonHint').textContent =
      required === 'jump' ? 'Try swiping up or tap Jump.' : 'Try swiping down or tap Slide.';
    return;
  }
  game.lesson.waiting = false;
  wake();
  stage.dataset.move = '';
  $('lessonHeading').textContent = key === 'jump' ? 'Nice jump!' : 'Smooth slide!';
  $('lessonHint').textContent =
    key === 'jump' ? 'Follow the biscuits to line up your jumps.' : 'That’s both moves sorted!';
  if (key === 'slide') AudioGame.sfx('slide');
  Chase.press(game.run, key);
  $(key).classList.add('held');
}
export function leaveLesson() {
  if (game.screen !== 'practice' || !game.lesson) return;
  const after = game.lesson.after;
  game.lesson = null;
  game.practised = true;
  stage.dataset.move = '';
  try {
    localStorage.setItem('dgs-practised', '1');
  } catch {}
  after();
}
$('skip').onclick = leaveLesson;
$('ready').onclick = leaveLesson;
