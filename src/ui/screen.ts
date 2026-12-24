import { village, pocket, stage, title, findElement, $, icon, board, fullButton } from './dom.ts';
import { Chase, startingStats } from '../engine/chase.ts';
import { game, type GameScreen, view, Scores } from '../session.ts';
import { paintScreen, redrawStill, wake } from '../loop.ts';
import { AudioGame } from '../audio/sound.ts';
import { clearPress } from '../controls/input.ts';
import { hud } from '../rendering/hud.ts';
import { resizeBuffer, placeScores, fitResult } from '../rendering/viewport.ts';
import { soundIcon, installed, requestFull, phoneHelp } from './options.ts';
import { prepareFirstLook, preparePreviews } from '../rendering/preview.ts';
import { prepareBackdrop } from '../rendering/scenery.ts';
import { prepareRunner } from '../rendering/turkey.ts';
import { prepareChef } from '../rendering/chef.ts';
import { preparePickups } from '../rendering/props.ts';
import { RouteArt } from '../rendering/routes.ts';
import { savePins } from './notices.ts';
import { clearEffects } from '../rendering/effects.ts';

export function whenIdleOn(screen: GameScreen, prepare: () => void) {
  const work = () => {
    if (game.screen === screen && !document.hidden) prepare();
  };
  if (window.requestIdleCallback) window.requestIdleCallback(work);
  else setTimeout(work, 80);
}

export function prepareCountdown(screen: 'setup' | 'practice' | 'lobby') {
  function prepareScores() {
    // Landscape controls move the score edge. A lighter race buffer can
    // also resize both strips. Wait for the actual dimensions in either case.
    if (view.phoneWide || view.steady || view.lighterPaint) return;
    const goal = game.family ? 'endless' : game.goal;
    const best = game.family ? 0 : Scores.rows(game.kids, goal)[0]?.score || 0;
    hud.draw(startingStats(goal), best);
  }
  // Queue the second job after the first. In browsers without idle callbacks
  // two timers started together can both fire during the first portrait batch.
  whenIdleOn(screen, () => {
    prepareRunner(game.hat);
    whenIdleOn(screen, prepareScores);
  });
}

// Wait for the title artwork before fetching the small shared menu background.
// The normal first paint still works if the player taps Play immediately.
export function prepareMenus() {
  whenIdleOn('home', () => {
    document.fonts.load('900 16px Nunito').catch(() => {});
    loadArt(village);
    prepareFirstLook();
  });
}

// The static site fetches a scene once, shortly before it is needed.
// The standalone file uses the same path with embedded, offline URLs.
export function loadArt(img: HTMLImageElement) {
  const retry = img.hasAttribute('src');
  if (retry && (!img.complete || img.naturalWidth)) return;
  // A still results screen gets no animation frame after an async decode.
  const ready = () => {
    if (img === village && game.screen === 'home') whenIdleOn('home', prepareBackdrop);
    if (img === village ? game.screen !== 'final' : game.screen === 'final') redrawStill();
  };
  if (!img.decode) img.onload = ready;
  const src = img.dataset.src!;
  // WebKit can reuse a failed response for the same URL on replay.
  img.src = retry && !src.startsWith('data:') ? src + '?retry=' + Date.now() : src;
  if (typeof img.decode === 'function') img.decode().then(ready, () => {});
}
// These screens share the same stationary village. Resizing and late
// artwork still redraw it independently of navigation.
const villageMenu = (screen: GameScreen) =>
  screen === 'setup' || screen === 'shop' || screen === 'lobby';

export function show(which: GameScreen, content = '', message = '') {
  // Reset the old scroll position before changing layout. Reading or
  // setting it on a half-built menu forces the browser to lay it out twice.
  const sheet = $('sheet');
  if (!sheet.hidden) sheet.scrollTop = 0;
  const reuseVillage = !game.run && villageMenu(game.screen) && villageMenu(which);
  if (pocket.open) pocket.close();
  if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body)
    document.activeElement.blur();
  if (game.screen === 'final' && which !== 'final') AudioGame.hushChef();
  const isTitle = which === 'home',
    bg = isTitle || which === 'help',
    result = which === 'final',
    playing = which === 'count' || which === 'play';
  clearPress(which === 'pause' || playing);
  game.screen = which;
  stage.dataset.screen = which;
  hud.show(!!game.run && !game.run.practice && ['count', 'play', 'pause', 'end'].includes(which));
  wake();
  // The active screen determines the stage width on wide displays.
  if (!reuseVillage && (view.steady || view.lighterPaint)) resizeBuffer(stage.clientWidth);
  soundIcon();
  title.hidden = !isTitle;
  $('cover').hidden = !bg;
  // The scrolling strips extend beyond the stage on the wide title layout.
  $('horizon').hidden = bg || result;
  $('shop').hidden = !isTitle;
  $('medals').hidden = !isTitle;
  if (isTitle) {
    Scores.restore();
    $('shop').innerHTML =
      icon('store') + 'Shop <span class="coins">' + icon('biscuit') + Scores.balance + '</span>';
  }
  sheet.hidden = !content;
  board.innerHTML = content;
  const training = which === 'practice';
  if (!bg && !result) loadArt(village);
  const escaped = result && game.record?.escaped;
  if ((playing && !game.family) || (result && !escaped)) loadArt($(game.kids ? 'carrot' : 'roast'));
  if (escaped) loadArt($('field'));
  $('lesson').hidden = !training;
  $('pause').hidden = !playing || !!game.family?.playing;
  $('touch').hidden = !(playing || training) || !!(game.run && Chase.finishing(game.run));
  $('scene').setAttribute(
    'aria-label',
    escaped
      ? 'The turkey leaps through the farm gate into a sunny field.'
      : result
        ? game.kids
          ? 'The smiling chef hands the turkey a giant carrot.'
          : 'The chef pulls the Christmas turkey out of the oven.'
        : 'Snowy Christmas chase',
  );
  fullButton.hidden = playing || training || installed || (!requestFull && !phoneHelp);
  $('options').hidden = false;
  if (playing) placeScores();
  $('announce').textContent = message;
  const back = findElement('back');
  if (back) back.onclick = home;
  preparePreviews(content);
  if (result) fitResult();
  if (!reuseVillage) paintScreen();
  // Both solo and Family Race pass through the picker. Prepare shared
  // artwork here so the first practice or countdown frame has less to do.
  if (which === 'setup') {
    whenIdleOn('setup', () => prepareChef(game.kids));
    whenIdleOn('setup', preparePickups);
    whenIdleOn('setup', RouteArt.preparePines);
    if (!game.family && game.practised) prepareCountdown('setup');
  } else if (training && game.lesson?.after !== home) prepareCountdown('practice');
}
export function home() {
  if (game.screen === 'pause') savePins();
  game.classicPlayer = null;
  game.kids = true;
  game.goal = 'endless';
  game.courseDraft = '';
  game.run = null;
  game.lesson = null;
  game.record = null;
  clearEffects();
  show('home', '', 'Don’t Get Stuffed! How far can you run?');
}
