import { game, reduced, timing, view } from './session.ts';
import { drawFrame } from './rendering/frame.ts';
import { fit } from './rendering/viewport.ts';
import { stage, audioPanel, pocket, classicGate } from './ui/dom.ts';
import { previews, paintPreview } from './rendering/preview.ts';

let sleeping = false,
  paintTime = 0;
// On a still screen only an actual change needs a repaint.
function stillScreen() {
  return (
    game.screen === 'pause' ||
    game.screen === 'lobby' ||
    game.screen === 'scores' ||
    game.screen === 'awards' ||
    (reduced && !['play', 'practice', 'count', 'end'].includes(game.screen))
  );
}
// Animate the outfit previews without repainting the full village behind them.
const previewOnly = () => game.screen === 'setup' || game.screen === 'shop';
export function redrawStill() {
  if (stillScreen() || previewOnly()) drawFrame();
}
document.fonts.addEventListener('loadingdone', redrawStill);
new ResizeObserver(() => {
  fit();
  redrawStill();
}).observe(stage);
// A single late frame can be a window resize or another app. Only lower
// the paint budget after sustained missed frames, once per page load.
let slowFrames = 0;
function watchFrames(now: number) {
  const ms = now - timing.lastFrame;
  if ((game.screen !== 'play' && game.screen !== 'count') || ms > 140) {
    slowFrames = 0;
    return;
  }
  slowFrames = Math.max(0, slowFrames + (ms > 19.5 ? 1 : -1));
  if (slowFrames >= 16 && !game.run?.flash) {
    // Prefer adapting during the countdown. Never resize during a hit.
    // The cached scenery survives the change in drawing resolution.
    view.lighterPaint = true;
    fit();
  }
}
export function wake() {
  if (!sleeping || document.hidden || stillScreen()) return;
  sleeping = false;
  timing.lastFrame = performance.now();
  requestAnimationFrame(animate);
}
function animate(now: number) {
  // A hidden game or an open dialog needs no polling, including the home
  // tab while the player is racing in another window.
  if (stillScreen() || document.hidden || audioPanel.open || classicGate.open || pocket.open) {
    sleeping = true;
    return;
  }
  if (!view.lighterPaint && !view.steady) watchFrames(now);
  const elapsed = Math.max(0, (now - timing.lastFrame) / 1000);
  timing.lastFrame = now;
  if (game.family?.playing && game.screen === 'play') update(game.family.delta());
  else
    update(
      game.screen === 'play' || game.screen === 'practice'
        ? timing.paceFrame(elapsed)
        : Math.min(0.067, elapsed),
    );
  if (
    game.screen === 'play' ||
    game.screen === 'count' ||
    game.screen === 'end' ||
    game.screen === 'practice' ||
    now - paintTime > 32
  ) {
    if (!previewOnly()) drawFrame();
    if (previews.length && !reduced && !stillScreen()) paintPreview();
    paintTime = now;
  }
  requestAnimationFrame(animate);
}

let update: (dt: number) => void;
export function startLoop(step: (dt: number) => void) {
  update = step;
  requestAnimationFrame(animate);
}
