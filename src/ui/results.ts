import { game, Scores, view } from '../session.ts';
import { icon, closeBtn, portrait, safe, action, $, board, keys, stage } from './dom.ts';
import { show, home } from './screen.ts';
import { timeLabel } from '../rendering/canvas.ts';
import { awardButton, showAwards } from './album.ts';
import { shopButton, showShop } from './shop.ts';
import { beginRun, countdown } from '../round.ts';
import { showSetup } from './setup.ts';
import { Chase } from '../engine/chase.ts';
import { goals, bindGoals } from './goals.ts';
import { modes, askForCode } from './classic.ts';
import { paintPreview } from '../rendering/preview.ts';
import { resizeBuffer } from '../rendering/viewport.ts';
import { drawFrame } from '../rendering/frame.ts';

export function showResult() {
  const r = game.record;
  if (!r) return;
  const mode = (game.kids ? 'Kids' : 'Classic') + (r.goal === 'escape' ? ' Escape' : '');
  const hearts = r.heartsWon
    ? '<span class="restored" title="Hearts restored"><b>' +
      icon('heart') +
      ' +' +
      r.heartsWon +
      '</b><span class="sr"> hearts restored</span><span class="statLabel" aria-hidden="true">Restored</span></span>'
    : '';
  const mark = r.improved ? 'New personal best!' : 'Personal best · ' + r.best + ' pts';
  show(
    'final',
    '<h1>' +
      (r.escaped ? 'Escaped!' : game.kids ? 'Snack time!' : 'Stuffed!') +
      '</h1>' +
      closeBtn +
      '<p class="joke">' +
      r.joke +
      '</p>' +
      '<div class="scoreRow">' +
      portrait(r.player, r.escaped || game.kids ? 'win' : 'idle') +
      '<div class="numbers"><h2>' +
      safe(game.nickname) +
      '</h2><strong>' +
      r.score +
      ' <span>pts</span></strong></div></div>' +
      '<p class="detail"><span><b>' +
      r.metres +
      '</b> metres</span><span><b>' +
      r.cookies +
      '</b> biscuit' +
      (r.cookies === 1 ? '' : 's') +
      '</span>' +
      '<span><b>' +
      timeLabel(r.time) +
      '</b><span class="statLabel">Time</span></span>' +
      hearts +
      '</p>' +
      '<div class="best">' +
      icon('trophy') +
      '<div>' +
      mark +
      '<p class="sub">#' +
      r.rank +
      ' on the ' +
      mode +
      ' leaderboard</p></div>' +
      '<button id="sameCourse" aria-label="Replay course ' +
      r.code +
      '"><span>' +
      icon('rematch') +
      ' Replay</span><b>' +
      r.code +
      '</b></button></div>' +
      awardButton(r) +
      '<div class="launch">' +
      action('again', 'New run', 'play') +
      shopButton() +
      '</div>' +
      '<div class="actions">' +
      action('swap', 'Change player', '', 'small') +
      action('rank', 'Leaderboard', '', 'small') +
      '</div>',
    (r.escaped ? 'Escaped! ' : '') +
      game.nickname +
      ' scored ' +
      r.score +
      ' points. ' +
      mark +
      (r.improved ? ' ' : '. ') +
      r.earned.length +
      ' new medals.',
  );
  $('runMedals').onclick = () => showAwards(showResult);
  $('again').onclick = () => {
    game.courseDraft = '';
    beginRun();
  };
  $('sameCourse').onclick = () => {
    game.courseDraft = r.code;
    beginRun();
  };
  $('openShop').onclick = () => showShop(showSetup, showResult);
  $('swap').onclick = () => {
    game.courseDraft = r.code;
    showSetup(true);
  };
  $('rank').onclick = () => showScores(game.kids, true);
}
export function showScores(category = game.kids, returnToRun = false, goal = game.goal) {
  Scores.restore();
  const list = Scores.rows(category, goal);
  const top = list.slice(0, 10);
  const entries = top
    .map((r, i) => {
      const pos = Scores.rank(category, r.score, goal);
      const me = Scores.id(r.name) === Scores.id(game.nickname);
      const code = typeof r.code === 'string' ? Chase.course(r.code)?.code : null;
      const replay = code
        ? '<button class="boardCourse" data-course="' +
          code +
          '" aria-label="Try ' +
          safe(r.name) +
          '’s course ' +
          code +
          '">' +
          icon('rematch') +
          code +
          '</button>'
        : '';
      return (
        '<li ' +
        (i > 4 ? 'hidden ' : '') +
        'class="entry' +
        (me ? ' current' : '') +
        '"><span class="position" aria-label="Rank ' +
        pos +
        '">' +
        (pos === 1 ? icon('trophy') : pos) +
        '</span>' +
        portrait(r.player) +
        '<div><b>' +
        safe(r.name) +
        '</b>' +
        replay +
        '</div><span class="metres">' +
        (r.escaped ? '<span class="sr">Escaped! </span>' + icon('flag') + '5 km' : r.metres + ' m') +
        '</span><strong>' +
        r.score +
        ' pts</strong></li>'
      );
    })
    .join('');
  const content = top.length
    ? '<ol class="ranking" aria-label="Best scores">' + entries + '</ol>'
    : '<div class="empty">' + icon('trophy') + '<p>Be the first turkey on the board!</p></div>';
  const description =
    'Top 10 · Best run per name · ' + (Scores.saved ? 'Saved in this browser' : 'This session only');
  const more =
    top.length > 5
      ? '<button id="page" class="small" aria-label="More scores">More ' + icon('right') + '</button>'
      : '';
  const back = returnToRun ? showResult : home;
  const locked = !category && !game.classicPlayer;
  show(
    'scores',
    '<h1>Leaderboard</h1>' +
      closeBtn +
      modes(category, true) +
      goals(goal) +
      content +
      '<p class="sub">' +
      description +
      '</p><div class="pages">' +
      action(
        'boardAction',
        returnToRun ? 'Back to score' : 'Play',
        returnToRun ? 'left' : locked ? 'lock' : 'play',
      ) +
      more +
      '</div>',
    (category ? 'Kids' : 'Classic') + (goal === 'escape' ? ' Escape' : ' Endless') + ' leaderboard.',
  );
  if (more) {
    let second = false;
    $('page').onclick = () => {
      second = !second;
      board.querySelectorAll<HTMLElement>('.entry').forEach((row, i) => (row.hidden = i > 4 !== second));
      $('page').innerHTML = second ? icon('left') + 'First 5' : 'More ' + icon('right');
      $('page').setAttribute('aria-label', second ? 'First five scores' : 'More scores');
      $('announce').textContent = second ? 'Scores 6 to ' + top.length : 'Scores 1 to 5';
      paintPreview();
    };
  }
  bindGoals((next) => showScores(category, returnToRun, next));
  $('classic').onclick = () => showScores(false, returnToRun, goal);
  $('kids').onclick = () => showScores(true, returnToRun, goal);
  $('back').onclick = back;
  $('back').setAttribute('aria-label', returnToRun ? 'Back to score' : 'Back to title');
  const launch = (code: string) => {
    const startCourse = () => {
      game.courseDraft = code;
      game.kids = category;
      game.goal = goal;
      showSetup();
    };
    if (locked) askForCode(startCourse);
    else startCourse();
  };
  for (const replay of board.querySelectorAll<HTMLButtonElement>('[data-course]'))
    replay.onclick = () => launch(replay.dataset.course!);
  $('boardAction').onclick = returnToRun ? back : () => launch('');
}
export function pause() {
  if (game.family?.playing) return;
  if (!['play', 'count'].includes(game.screen)) return;
  const reminder = matchMedia('(pointer:coarse)').matches
    ? '<div class="keys"><span>Swipe down to slide</span><span>Swipe up to jump</span></div>'
    : keys;
  show(
    'pause',
    '<h1>Time out!</h1>' +
      reminder +
      '<label class="steadyOption"><span><b>Performance mode</b><small id="steadyHint">Still scenery and fewer effects</small></span>' +
      '<input id="steady" type="checkbox" role="switch" aria-label="Performance mode" aria-describedby="steadyHint"></label>' +
      '<div class="actions">' +
      action('quit', 'End run', 'home', 'small') +
      action('resume', 'Resume') +
      '</div>',
    'Paused.',
  );
  $('steady').checked = view.steady;
  $('steady').onchange = () => {
    view.steadyPreference = $('steady').checked;
    try {
      localStorage.setItem('dgs-steady', view.steady ? '1' : '0');
    } catch {}
    resizeBuffer(stage.clientWidth);
    drawFrame();
  };
  $('resume').onclick = countdown;
  $('quit').onclick = home;
}
