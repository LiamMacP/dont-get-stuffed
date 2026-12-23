import { X, gold, trackX, F, timeLabel, paper } from './rendering/canvas.ts';
import { ESCAPE_METRES, type ChaseEvent } from './engine/course.ts';
import { game, view, timing, chefPositions } from './session.ts';
import { burst, words, pop, clearWords, effects } from './rendering/effects.ts';
import { streak, bankResult } from './round.ts';
import { AudioGame } from './audio/sound.ts';
import { $, stage } from './ui/dom.ts';
import { Chase } from './engine/chase.ts';
import { promptLesson } from './ui/tutorial.ts';
import { updateNotices } from './ui/notices.ts';
import { sprintSpeed, closingTime } from './rendering/escape.ts';
import { cookX } from './rendering/frame.ts';
import { clearPress } from './controls/input.ts';
import { showResult } from './ui/results.ts';
import { loadArt } from './ui/screen.ts';

// Even at top speed the last kilometre gives the field over 30 seconds to load.
const fieldApproach = ESCAPE_METRES - 1000;

const crumbLabel = { msg: '', x: X - 55, y: 316, col: gold, ttl: 0 };
const powerAnnouncement = {
  shield: 'Shield blocks one hit.',
  magnet: 'Biscuit magnet for eight seconds.',
  double: 'Double biscuits for eight seconds. Your shield stays on.',
};
function signal(...[kind, o]: ChaseEvent) {
  const run = game.run;
  if (!run) return;
  if (kind === 'cookie') {
    const x = trackX(o.x - run.dist);
    burst(x, F - o.pickedY!, 'star', o.value! > 1 ? 5 : 3);
    if (run.time - streak.lastCookie > 0.41) streak.notes = streak.points = 0;
    AudioGame.sfx('cookie', streak.notes++);
    streak.points += 10 * o.value!;
    streak.lastCookie = run.time;
    if (!words.includes(crumbLabel)) words.push(crumbLabel);
    crumbLabel.msg = '+' + streak.points;
    crumbLabel.col = o.value! >= 3 ? '#9cffff' : gold;
    // Leave space for the chef's speech bubble on the close-up phone camera.
    crumbLabel.y = Math.min(view.phoneZoom > 1 ? 248 : 316, F - run.y - 219);
    crumbLabel.ttl = 0.52;
  } else if (kind === 'power') {
    burst(X, F - run.y - 60, 'star', 12);
    AudioGame.sfx('power');
    $('announce').textContent = powerAnnouncement[o];
  } else if (kind === 'block') {
    burst(X, F - run.y - 73, 'snow', 8);
    AudioGame.sfx('block');
    pop('SAVED!', X, F - run.y - 215, '#aaf9ff');
    $('announce').textContent = 'Shield used. All your hearts are safe.';
  } else if (kind === 'route') {
    $('announce').textContent = Chase.routes[o].name;
  } else if (kind === 'carrot' || kind === 'star') {
    AudioGame.sfx('minute');
    const prompt =
      kind === 'star'
        ? 'Jump for the star to collect ' + Chase.bonusBiscuits(run) + ' biscuits!'
        : 'Jump for the carrot to win back a heart!';
    $('announce').textContent = timeLabel(run.time) + '. ' + prompt;
  } else if (kind === 'bonus') {
    const biscuits = Chase.bonusBiscuits(run);
    const points = biscuits * 10;
    burst(trackX(o.x - run.dist), F - o.y, 'star', 12);
    AudioGame.sfx('power');
    pop('+' + points + ' pts', X + 165, F - run.y - 190);
    $('announce').textContent = biscuits + ' bonus biscuits! ' + points + ' points.';
  } else if (kind === 'heal') {
    burst(trackX(o.x - run.dist), F - o.y, 'star', 6);
    AudioGame.sfx('heal');
    $('announce').textContent = 'One heart restored. You have ' + run.hp + ' hearts.';
  } else if (kind === 'clear') {
    if (!view.phoneWide && !run.practice && run.safe === 1 && run.hp === 3)
      pop('NICE!', X - 118, F - 418, paper);
  } else if (kind === 'hit') {
    AudioGame.sfx(game.kids ? 'gobble' : 'hit');
    burst(X + 20, F - 59, 'hit', 7);
    if (run.hp)
      $('announce').textContent =
        (run.hp === 1 ? 'Last heart!' : 'Two hearts left.') + ' Safe for one second.';
  } else if (kind === 'gate') {
    clearPress();
    $('touch').hidden = $('trailNews').hidden = true;
    $('announce').textContent = 'The gate is opening! Your turkey will run through.';
  } else if (kind === 'caught' || kind === 'escaped') {
    if (!game.family?.playing) bankResult(Chase.result(run), run.feats);
    game.screen = 'end';
    stage.dataset.screen = game.screen;
    timing.endClock = 0;
    $('pause').hidden = $('touch').hidden = true;
    clearWords();
    if (kind === 'escaped') {
      AudioGame.sfx('heal');
      $('announce').textContent = 'Five kilometres! You escaped!';
    } else {
      AudioGame.sfx(game.kids ? 'snack' : 'caught');
      if (game.kids) burst(X, F - 246, 'confetti', 16);
    }
  } else {
    if (kind === 'land') burst(X, F - run.floor - 1, 'snow', 6);
    AudioGame.sfx(kind);
  }
}
// A backgrounded player can receive the host's final standings before
// the local frame loop has caught up. Use the usual end-of-chase sequence.
export function caughtByHost() {
  if (!game.run || game.run.ended) return;
  game.run.hp = 0;
  game.run.ended = true;
  signal('caught');
}
export function update(dt: number) {
  if (game.screen === 'pause') return;
  timing.clock += dt;
  if (game.screen === 'count') {
    const n = Math.ceil(timing.count / 0.67);
    timing.count = game.family?.playing ? game.family.remaining() * 0.67 : timing.count - dt;
    if (timing.count <= 0) {
      game.screen = 'play';
      stage.dataset.screen = game.screen;
      AudioGame.sfx('go');
      timing.acc = 0;
    } else if (Math.ceil(timing.count / 0.67) !== n) AudioGame.sfx('tick');
    return;
  }
  const { run, lesson } = game;
  if (!run) return;
  if (game.screen === 'play' || game.screen === 'practice') {
    if (run.practice && lesson?.waiting) return;
    const previousMetres = run.metres;
    timing.acc += dt * (Chase.finishing(run) ? sprintSpeed : 1);
    while (timing.acc >= Chase.STEP && !run.ended) {
      Chase.tick(run, signal);
      timing.acc -= Chase.STEP;
      if (run.practice && lesson && run.time + 1e-6 >= (lesson.step === 0 ? 1.8 : 2.95)) {
        timing.acc = 0;
        promptLesson(lesson.step + 1);
        break;
      }
    }
    if (!run.ended && !run.practice) {
      if (run.goal === 'escape' && previousMetres < fieldApproach && run.metres >= fieldApproach)
        loadArt($('field'));
      updateNotices(run);
      AudioGame.music(run.pace);
    }
    if (!view.steady && !Chase.finishing(run) && run.time - streak.lastDust > 0.108) {
      streak.lastDust = run.time;
      if (run.y === run.floor) burst(X - 42, F - run.floor - 3, 'snow', Chase.isSliding(run) ? 2 : 1);
      burst(cookX() - 20, F - 4, 'snow', 1);
    }
  } else if (game.screen === 'end') {
    timing.endClock += dt;
    if (timing.endClock >= (Chase.finishing(run) ? closingTime : 1.08)) {
      finishRun();
      return;
    }
  } else return;
  const aim = run.hp ? chefPositions[run.hp] : X - (game.kids ? 196 : 99);
  timing.chefX += (aim - timing.chefX) * (1 - Math.exp(-dt * (run.hp ? 4 : 9)));
  effects(dt);
}

function finishRun() {
  if (game.family?.playing) {
    game.family.finish();
    return;
  }
  if (!game.record) return;
  game.record.servedAt = timing.clock;
  clearPress();
  game.lockedUntil = performance.now() + 380;
  if (!game.kids && !game.record.escaped) AudioGame.sfx('oven');
  showResult();
}
