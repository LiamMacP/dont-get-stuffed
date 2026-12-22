import { game, reduced, timing, view } from './session.ts';
import { createFrameMonitor, createPaintLimiter } from './engine/motion.ts';
import { drawFrame } from './rendering/frame.ts';
import { fit, resizeBuffer } from './rendering/viewport.ts';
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
// Animate outfit previews without repainting the village or the still field illustration.
const previewOnly = () =>
  game.screen === 'setup' || game.screen === 'shop' || (game.screen === 'final' && game.record?.escaped);
export function redrawStill() {
  if (stillScreen() || previewOnly()) drawFrame();
}
document.fonts.addEventListener('loadingdone', redrawStill);
new ResizeObserver(() => {
  fit();
  // Resizing clears the canvas, even between scheduled chase paints.
  drawFrame();
}).observe(stage);
const frames = createFrameMonitor();
const shouldPaint = createPaintLimiter();
function watchFrames(now: number) {
  if (view.steady || (view.lighterPaint && view.steadyPreference !== null)) return;
  if (game.screen !== 'play' && game.screen !== 'count') {
    frames.reset();
    return;
  }
  if (frames.observe(now - timing.lastFrame, view.lighterPaint, !!game.run?.flash)) {
    if (view.lighterPaint) view.autoSteady = true;
    else view.lighterPaint = true;
    resizeBuffer(stage.clientWidth);
    return true;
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
    frames.reset();
    sleeping = true;
    return;
  }
  const resized = watchFrames(now);
  const elapsed = Math.max(0, (now - timing.lastFrame) / 1000);
  timing.lastFrame = now;
  const countingDown = game.screen === 'count';
  if (game.family?.playing && game.screen === 'play') update(game.family.delta());
  else
    update(
      game.screen === 'play' || game.screen === 'practice'
        ? timing.paceFrame(elapsed)
        : Math.min(0.067, elapsed),
    );
  // Keep any quality reduction already applied, but measure the first
  // moving frames independently of the stationary countdown.
  if (countingDown && game.screen === 'play') frames.reset();
  // Keep input and simulation at their native cadence. A buffer resize
  // clears the canvas, so draw immediately on that refresh.
  const chasing =
    game.screen === 'play' ||
    game.screen === 'count' ||
    game.screen === 'end' ||
    game.screen === 'practice';
  if (chasing ? shouldPaint(now, resized) : now - paintTime > 32) {
    if (!previewOnly()) drawFrame();
    if (previews.length && !reduced && !stillScreen()) paintPreview(now);
    paintTime = now;
  }
  requestAnimationFrame(animate);
}

let update: (dt: number) => void;
export function startLoop(step: (dt: number) => void) {
  update = step;
  requestAnimationFrame(animate);
}
