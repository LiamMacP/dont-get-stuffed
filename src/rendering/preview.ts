import { useContext, c, group, end, shadow, sin, sprite } from './canvas.ts';
import { game, reduced, timing } from '../session.ts';
import { gift, washing, starCookie, powerBadge, heartCarrot, bonusStar } from './props.ts';
import { Chase } from '../engine/chase.ts';
import { turkey } from './turkey.ts';
import { main, board } from '../ui/dom.ts';

export let previews: HTMLCanvasElement[] = [];
let changedAt = 0;
const displayed = new WeakMap<HTMLCanvasElement, string>();
const sizedOffers = new WeakSet<HTMLCanvasElement>();
let firstLook: { player: number; image: HTMLCanvasElement } | undefined;

// Size the three offers together after layout, before their first paint.
// Preserve the 8:7 aspect ratio so a resize never changes the shelf height.
const fitOffers = new ResizeObserver((entries) => {
  let changed = false;
  for (const { target, contentRect } of entries) {
    const cv = target as HTMLCanvasElement;
    const width = Math.min(432, Math.ceil((contentRect.width * devicePixelRatio) / 8) * 8);
    if (!width || !cv.isConnected || (sizedOffers.has(cv) && cv.width === width)) continue;
    cv.width = width;
    cv.height = (width * 7) / 8;
    const context = cv.getContext('2d')!;
    context.lineCap = context.lineJoin = 'round';
    const scale = (1.82 * width) / 432;
    context.scale(scale, scale);
    sizedOffers.add(cv);
    displayed.delete(cv);
    changed = true;
  }
  if (changed) paintPreview();
});

function drawLook(player: number, time: number, pose?: string) {
  shadow(119, 191, 110, 11);
  turkey(126, 190, 0.905, player, 0.65 * sin(time * 3 + (player % 4)), time + (player % 4) * 0.9, pose);
}

export function prepareFirstLook() {
  const player = game.hat;
  const image = sprite(
    432,
    378,
    () => {
      c.scale(1.82, 1.82);
      drawLook(player, reduced ? 0.3 : timing.clock, 'idle');
    },
    1,
  );
  firstLook = { player, image };
}

export function paintPreview(frameTime?: number) {
  // A click paints the new outfit synchronously. Don't immediately draw
  // it again in the animation callback before that change reaches the screen.
  if (frameTime === undefined) changedAt = performance.now();
  else if (frameTime - changedAt < 32) return;
  for (const cv of previews) {
    if (cv.closest('[hidden]') || (game.screen === 'shop' && !sizedOffers.has(cv))) continue;
    // All offers show the correct outfit immediately. Only the selected
    // one keeps moving, and a selection change can reuse the last still.
    if (game.screen === 'shop' || game.screen === 'awards' || game.screen === 'scores') {
      const look = cv.dataset.bird!;
      const moving =
        frameTime !== undefined && cv.parentElement?.getAttribute('aria-pressed') === 'true';
      if (!moving && displayed.get(cv) === look) continue;
      displayed.set(cv, look);
    }
    useContext(cv.getContext('2d')!);
    // Clear in logical coordinates even when the backing store is downscaled.
    c.clearRect(0, 0, 432, 378);
    const t = reduced ? 0.3 : timing.clock;
    if (cv.dataset.prop === 'gift') {
      group(90, 120, 0, 0.76);
      gift(0, 0, 0, Chase.gifts[3]);
      end();
    } else if (cv.dataset.prop === 'line') washing(90, 181, t, Chase.lines[0], 0.83, false);
    else if (cv.dataset.prop === 'cookie') {
      starCookie(50, 73, t, 1.36);
      starCookie(126, 55, t, 1.29, true);
    } else if (cv.dataset.prop === 'power') {
      powerBadge('magnet', 45, 82, 94);
      powerBadge('shield', 90, 42, 94);
      powerBadge('double', 135, 82, 94);
    } else if (cv.dataset.prop === 'minute') {
      group(44, 71, 0, 0.68);
      heartCarrot(0, 0, t, 66);
      end();
      group(124, 58, 0, 0.52);
      bonusStar(0, 0, t);
      end();
    } else {
      const p = Number(cv.dataset.bird);
      if (firstLook?.player === p && cv.dataset.pose === 'idle') {
        c.drawImage(firstLook.image, 0, 0, firstLook.image.width / 1.82, firstLook.image.height / 1.82);
      } else drawLook(p, t, cv.dataset.pose);
      firstLook = undefined;
    }
  }
  useContext(main);
}

export function preparePreviews(content: string) {
  fitOffers.disconnect();
  if (content) {
    previews = [...board.querySelectorAll('canvas')];
    for (const cv of previews) {
      if (game.screen === 'shop') {
        fitOffers.observe(cv);
        continue;
      }
      const cc = cv.getContext('2d')!;
      cc.lineCap = cc.lineJoin = 'round';
      if (cv.dataset.prop) cc.scale(2, 2);
      else cc.scale(1.82, 1.82);
    }
    // These menus paint the selected outfit in their initial refresh.
    if (!['setup', 'shop', 'awards'].includes(game.screen)) paintPreview();
    // Only the moving illustrations need another frame on the help screen.
    if (game.screen === 'help')
      previews = previews.filter((cv) => cv.dataset.prop !== 'gift' && cv.dataset.prop !== 'power');
  } else previews = [];
}
