import { game, reduced, timing, view } from './session.ts';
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
// Measure time lost beyond a 60 Hz frame. Alternating 16/33 ms frames
// still stutter even though half of them arrive on time.
let sampledMs = 0,
  lateMs = 0;
function watchFrames(now: number) {
  if (view.steady || (view.lighterPaint && view.steadyPreference !== null)) return;
  if (game.screen !== 'play' && game.screen !== 'count') {
    sampledMs = lateMs = 0;
    return;
  }
  // Limit the contribution of a one-off stall, e.g. a window resize.
  const ms = Math.min(50, Math.max(0, now - timing.lastFrame));
  sampledMs += ms;
  lateMs += Math.max(0, ms - 1000 / 60);
  // Try the smaller buffer first. Give it two seconds before turning
  // on still scenery, and never resize in the middle of a hit.
  if (sampledMs < (view.lighterPaint ? 2000 : 750) || game.run?.flash) return;
  if (lateMs > sampledMs * 0.15) {
    if (view.lighterPaint) view.autoSteady = true;
    else view.lighterPaint = true;
    resizeBuffer(stage.clientWidth);
  }
  sampledMs = lateMs = 0;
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
    sampledMs = lateMs = 0;
    sleeping = true;
    return;
  }
  watchFrames(now);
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
