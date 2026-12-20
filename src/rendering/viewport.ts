import { view, game } from '../session.ts';
import { stage, $, scene, main, board } from '../ui/dom.ts';
import { W, F } from './canvas.ts';
import { hud } from './hud.ts';

export function placeScores() {
  if (!view.phoneWide || !['count', 'play'].includes(game.screen)) return;
  const bounds = stage.getBoundingClientRect();
  const controls = $('options').getBoundingClientRect();
  view.scoreEdge = Math.min(1280, ((controls.left - bounds.left - 16) * W) / bounds.width);
}
export function fit() {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  if (!w || !h) return;
  view.phoneZoom = w <= 600 && h > w ? 1.66 : 1;
  view.phoneWide = h <= 520 && w > h;
  placeScores();
  const insets = getComputedStyle(stage);
  const bottomInset = parseFloat(insets.getPropertyValue('--inset-bottom')) || 0;
  view.topInset = ((parseFloat(insets.getPropertyValue('--inset-top')) || 0) * W) / w;
  view.nameEdge = Math.max(
    66,
    (((parseFloat(insets.getPropertyValue('--inset-left')) || 0) + 8) * W) / w,
  );
  view.height = (W * h) / w;
  view.padY =
    view.phoneZoom > 1
      ? view.height * 0.625 - F
      : view.phoneWide
        ? view.height * 0.728 - F
        : (view.height - 810) * (view.height > 1450 ? 0.54 : 0.62);
  // Share the home-bar inset between the end scene and its results.
  // Allow for a two-line joke, the medal ribbon and the board's lower rim.
  view.resultTop = 0.52 - Math.min(0.03, bottomInset / (2 * h));
  stage.style.setProperty('--result-top', view.resultTop * 100 + '%');
  stage.style.setProperty(
    '--score-zoom',
    String(Math.min(2.18, (h * (1 - view.resultTop) - bottomInset - 10) / (0.438 * w))),
  );
  if (game.screen === 'final') fitResult();
  resizeBuffer(w);
  hud.invalidate();
}
export function resizeBuffer(w: number) {
  // Keep the menus and results sharp. In Performance mode, limit only
  // the chase canvas and leave the controls at the display resolution.
  const performanceRun =
    view.steady && ['play', 'count', 'end', 'pause', 'practice'].includes(game.screen);
  // Fit two samples per CSS pixel on phones and native 1080p on desktop.
  // The slow-frame fallback and Performance mode keep their old budgets.
  const pixels = performanceRun
    ? 680000
    : view.lighterPaint
      ? 780000
      : view.phoneZoom > 1 || view.phoneWide
        ? 1500000
        : 2080000;
  view.density = Math.min(
    1.4,
    Math.sqrt(pixels / (W * view.height)),
    (w / W) * Math.min(devicePixelRatio || 1, 2),
  );
  const sw = Math.round(W * view.density),
    sh = Math.round(view.height * view.density);
  if (sw === scene.width && sh === scene.height) return;
  scene.width = sw;
  scene.height = sh;
  hud.invalidate();
  // A smaller render buffer can keep sampling the same scenery strips.
  // backdrop() invalidates them when the visible world bounds change.
  main.setTransform(scene.width / W, 0, 0, scene.height / view.height, 0, 0);
  main.lineJoin = 'round';
  main.lineCap = 'round';
}
// On phones the controls keep their natural size. Fit the art to the space
// above them once on entry or resize, never in the animation loop.
export function fitResult() {
  if (view.phoneZoom > 1) view.resultTop = board.offsetTop / stage.clientHeight;
}
