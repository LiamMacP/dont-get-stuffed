import { view, timing, chefPositions, reduced, game } from '../session.ts';
import {
  X,
  mobileX,
  W,
  trackX,
  c,
  F,
  group,
  end,
  clamp,
  sin,
  PI,
  box,
  paper,
  night,
  art,
  textAt,
  ink,
  shadow,
  TAU,
  paint,
  gold,
  twinkle,
  cos,
  oval,
  grad,
  mod,
  line,
  useContext,
} from './canvas.ts';
import { type Run, Chase } from '../engine/chase.ts';
import { snowBridge, washing, gift, cue, starCookie, heartCarrot, bonusStar } from './props.ts';
import { RouteArt } from './routes.ts';
import { main, $ } from '../ui/dom.ts';
import { backdrop, snowfall } from './scenery.ts';
import { chef } from './chef.ts';
import { turkey } from './turkey.ts';
import { drawFX } from './effects.ts';
import { drawEscape } from './escape.ts';
import { hud } from './hud.ts';

// Let the chef start just inside the camera cutout. Keep the final
// approach and the turkey's position identical on every device.
export function cookX() {
  if (view.phoneZoom > 1) return X - (X - timing.chefX) * 0.73;
  if (!view.phoneWide || view.nameEdge <= chefPositions[3]) return timing.chefX;
  const room = chefPositions[1] - chefPositions[3];
  const shift = Math.min(0.6, (view.nameEdge - chefPositions[3]) / room);
  return timing.chefX + shift * Math.max(0, chefPositions[1] - timing.chefX);
}
function drawTrack(r: Run, dist: number, extra: number) {
  snowBridge(r, dist);
  const factor = view.phoneZoom > 1 ? 0.94 : 1;
  const origin = view.phoneZoom > 1 ? mobileX : X;
  // Leave room for the widest garland even at the phone's close zoom.
  const margin = 250 * view.phoneZoom;
  for (const o of r.track) {
    const dx = o.x - dist;
    if (dx > W - origin + margin) break;
    if (o.type === 'cookie' || dx < -origin - margin) continue;
    const age = o.hit ? r.time + extra - o.hitAt! : 0;
    if (o.hit && (reduced || age >= 0.14)) continue;
    const x = trackX(dx);
    const down = o.type === 'line';
    if (o.hit) c.globalAlpha = Math.max(0, 1 - age / 0.14);
    if (down) washing(x, F, reduced ? 0 : r.time + extra, o.shape, factor);
    else if (o.type === 'gift') {
      group(x, F, 0, factor);
      gift(0, 0, o.style, o.shape);
      end();
    } else RouteArt.draw(o, x, r.time + extra, dist, factor);
    if (o.hit) c.globalAlpha = 1;
    const arrowX = down ? x - (o.shape.post - 101) * 0.7 : x;
    if (r.practice && !o.done && arrowX > X + 60) {
      c.globalAlpha = Math.min(1, (arrowX - X - 60) / 150);
      cue(arrowX, F - (down ? 282 : 357), down, reduced ? 0 : r.time);
      c.globalAlpha = 1;
    }
  }
  const size = view.phoneZoom > 1 ? 0.95 : 1.08,
    magnet = Chase.timedPower(r) === 'magnet';
  const target = r.y + (Chase.isSliding(r) ? 35 : 72);
  for (const o of r.track) {
    if (o.done || o.type !== 'cookie') continue;
    const dx = o.x - dist;
    if (dx > W - origin + 60 * view.phoneZoom) break;
    if (dx < -origin - 60 * view.phoneZoom) continue;
    const bottom = o.low && r.bridge && !r.bridge.up;
    const pull = magnet && dx < 325 ? clamp((325 - dx) / 279, 0, 1) ** 2 : 0;
    const x = trackX(dx) - (pull && !reduced ? sin(PI * pull) * 27 : 0);
    const y = bottom ? o.low! : o.y;
    const bob = reduced ? 0 : sin((r.time + extra) * 6 + o.t) * 3;
    starCookie(x, F - y - (target - y) * pull + bob, r.time, size, o.iced && !bottom);
    if (o.low) {
      // Keep the unchosen trail in place as the turkey passes.
      if (r.bridge) c.globalAlpha = 0.38;
      starCookie(trackX(dx), F - (bottom ? o.y : o.low) + bob, r.time, size, !!bottom && o.iced);
      c.globalAlpha = 1;
    }
  }
  if (r.minuteReward) {
    const { type, x, y } = r.minuteReward;
    const dx = x - X - (930 * extra) / r.flightTime;
    const t = reduced ? 0 : r.time;
    c.globalAlpha = clamp((dx + 215) / 115, 0, 1);
    if (type === 'star') bonusStar(trackX(dx), F - y, t, Chase.bonusBiscuits(r));
    else heartCarrot(trackX(dx), F - y, t);
    c.globalAlpha = 1;
  }
}
const snackLines = [
  'Snack time!',
  'Carrot delivery!',
  'Wait for me!',
  'Crunch, crunch!',
  'Fancy a nibble?',
];
const dinnerLines = [
  'Oi! My dinner!',
  'I made gravy!',
  'The spuds are done!',
  'I’ll get the mint!',
  'My sprouts are cold!',
];
function grumble(r: Run) {
  const lines = game.kids ? snackLines : dinnerLines;
  const beat = Math.floor((r.time + 9) / 12.5);
  const quote = r.time + 9 - beat * 12.5 < 1.95 ? lines[(beat - 1) % lines.length] : null;
  if (!quote || r.flash > 0 || game.screen !== 'play') return;
  const width = quote.length > 15 ? 272 : 226;
  if (view.phoneZoom > 1 && r.y > 16) return;
  const x = view.phoneZoom > 1 ? 269 : clamp(timing.chefX + 22, 24 + width / 2, 296 - width / 2);
  group(x, view.phoneZoom > 1 ? 318 : 283, -0.045);
  box(-width / 2, -31, width, 61, 25, paper, night, 4);
  group(clamp(cookX() - x, -56, 56), 28);
  art('M-18 -3 L-10 24 L11 -3', paper, night, 4);
  end();
  textAt(quote, 0, 0, 27, ink, ink, 0);
  end();
}
const lastHeartShade = main.createLinearGradient(0, 0, 300, 0);
lastHeartShade.addColorStop(0, '#d9163040');
lastHeartShade.addColorStop(1, '#e3382100');
function drawChase(r: Run) {
  const ending = game.screen === 'end',
    standing = (game.screen === 'count' && !r.time) || (r.practice && game.lesson?.waiting);
  // Draw the fraction of a tick already elapsed on this display. Physics,
  // pickups and scores still advance only in the fixed steps in update().
  // On the last heart let the scene coast to a stop. This partial second
  // is purely visual and can never change the final score or contact time.
  const coast = ending && !reduced ? 0.36 * (1 - (1 - Math.min(1, timing.endClock / 1.08)) ** 3) : 0;
  const extra = (game.screen === 'play' || game.screen === 'practice') && !standing ? timing.acc : coast;
  const time = r.time + extra;
  const { dist, pan } = timing.camera(r, extra, view.steady);
  const rise = ending ? r.y : Math.max(r.floor, r.y + r.vy * extra);
  const phase = r.stepPhase + r.stepRate * extra;
  group(0, view.padY);
  backdrop(pan, view.steady ? 0 : time);
  if (!game.kids && r.hp === 1 && !ending) {
    c.fillStyle = lastHeartShade;
    c.fillRect(-8, -view.padY, 310, view.height);
  }
  if (view.phoneZoom > 1) {
    group(mobileX, F, 0, view.phoneZoom);
    c.translate(-X, -F);
  }
  drawTrack(r, dist, extra);
  const cx = cookX(),
    tx = X;
  const pose = ending
    ? game.kids
      ? 'win'
      : 'sad'
    : standing
      ? 'idle'
      : r.y > r.floor
        ? 'jump'
        : Chase.isSliding(r)
          ? 'slide'
          : 'run';
  shadow(cx, F, 108);
  group(cx, F, 0, view.phoneZoom > 1 ? 0.81 : 1);
  chef(0, 0, phase * 0.74, ending, game.kids);
  end();
  grumble(r);
  const air = rise - r.floor;
  shadow(tx, F - r.floor + 1, 105 - air * 0.18, 10 - air * 0.019, 0.34 - air * 0.00085);
  const recovery = (r.recoveryEndTick - r.ticks) / Chase.RECOVERY_TICKS;
  if (recovery > 0 || r.shield) {
    const h = pose === 'slide' ? 58 : 107;
    group(tx - 6, F - rise - h + 4);
    if (recovery > 0) {
      const angle = TAU * (reduced ? 1 : recovery) - PI / 2;
      c.beginPath();
      c.ellipse(0, 0, 122, h, 0, -PI / 2, angle);
      paint(null, '#923d11', 9);
      paint(null, gold, 5);
      twinkle(122 * cos(angle), h * sin(angle), 12, paper);
    } else {
      oval(0, 0, 122, h, '#42e3ff28', '#2886c2b3', 7);
      oval(0, 0, 121, h - 1, null, '#b1ffffde', 3.5);
      twinkle(99, -h * 0.57, 8 + (reduced ? 0 : 3 * sin(r.time * 5)), '#fff');
    }
    end();
  }
  if (r.flash > 0 && !reduced && !ending) c.globalAlpha = 1 - 0.1 * sin((PI * r.flash) / 0.51);
  turkey(
    tx,
    F - rise,
    view.phoneWide ? 1.14 : 1.04,
    r.player,
    standing ? 0 : phase,
    timing.clock,
    pose,
    game.kids && ending ? 0 : r.flash,
    r.vy,
  );
  c.globalAlpha = 1;
  drawFX();
  if (view.phoneZoom > 1) end();
  end();
  if (!view.steady) snowfall(time, view.height, pan);
}
function drawGame(r: Run) {
  const escaping = Chase.finishing(r);
  if (escaping) drawEscape(r, game.screen === 'play' ? timing.acc : 0, cookX(), drawTrack);
  else drawChase(r);
  if (!r.practice) hud.draw(r);
  if (game.screen === 'count') {
    const n = Math.max(1, Math.ceil(timing.count / 0.67));
    const s = reduced ? 1 : 1 + 0.16 * ((timing.count / 0.67) % 1);
    const y = view.phoneWide ? Math.max(274, F + view.padY - 210) : F + view.padY - 294 * view.phoneZoom;
    textAt(
      r.time ? 'Ready?' : game.nickname + '’s turn',
      720,
      y - (view.phoneWide ? 88 : 114 * view.phoneZoom),
      view.phoneWide ? 40 : 46 * view.phoneZoom,
      paper,
      night,
      8,
    );
    // Scale the numeral without asking the browser for a new font size every frame.
    group(720, y, 0, s);
    textAt('' + n, 0, 0, view.phoneWide ? 111 : 138 * view.phoneZoom, gold, night, 13 / s);
    end();
  }
  if (game.screen === 'play' && r.time < 0.63) {
    const cue =
      view.phoneZoom > 1
        ? Math.max(view.topInset + 654, F + view.padY - 478 * view.phoneZoom)
        : view.phoneWide
          ? Math.max(242, F + view.padY - 245)
          : F + view.padY - 308;
    textAt('GO!', 720, cue, 112 * view.phoneZoom, gold, night, 11);
  }
  if (game.screen === 'end' && !escaping) {
    const yy = view.phoneWide
      ? Math.max(232, F + view.padY - 257)
      : F + view.padY - 322 * view.phoneZoom;
    textAt(
      game.kids ? 'SNACK TIME!' : 'STUFFED!',
      720,
      yy,
      (view.phoneWide ? 79 : 96) * view.phoneZoom,
      game.kids ? gold : '#ff886e',
      night,
      13,
    );
  }
}
function chefBubble(x: number, y: number, sz: number, age: number) {
  // Two beats in time with the quiet oven chime.
  if (!reduced && age < 0.24) return;
  const hum = !reduced && age < 0.95;
  const since = age - (hum ? 0.24 : 0.95);
  const appear = reduced ? 1 : 1 - Math.exp(-since * 22) * 0.38;
  const accent = reduced ? 0 : Math.max(0, 1 - Math.abs(age - 1.32) * 6) * 0.07;
  const d =
    'M-74 1 C-82 -42 -52 -73 -4 -71 C50 -75 78 -45 76 2 Q75 65 -7 65 Q-32 87 -69 89 Q-44 72 -43 56 Q-72 42 -74 1Z';
  group(x, y, -0.11, sz * appear * (1 + accent));
  group(0, 6);
  art(d, '#7e3226', night, 5);
  end();
  art(d, grad(-60, 60, '#fffef2', '#ffebbd'), night, 5);
  if (hum) textAt('Mmm…', 0, -3, 36, '#a41d2e', ink, 0);
  else {
    textAt('YUM', 0, -26, 48, '#c41f2e', ink, 0);
    textAt('YUM!', 0, 21, 49, '#a21022', ink, 0);
  }
  end();
}
// Borrow the colours at the top of the painting for the glow behind the
// buttons. A tiny cached strip softens the transition without blurring
// the characters or filtering the entire canvas every frame.
const endGlows = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
function blendEndSky(img: HTMLImageElement, y: number, w: number, h: number, bg: string) {
  let strip = endGlows.get(img);
  if (!strip) {
    strip = document.createElement('canvas');
    strip.width = 8;
    strip.height = 1;
    const ctx = strip.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight * 0.045, 0, 0, 8, 1);
    const light = document.createElement('canvas');
    light.width = 180;
    light.height = 192;
    const paint = light.getContext('2d')!;
    paint.drawImage(strip, 0, 0, 180, 192);
    const haze = paint.createLinearGradient(0, 0, 0, 192);
    haze.addColorStop(0, bg);
    haze.addColorStop(0.14, bg + 'fd');
    haze.addColorStop(0.5, bg + 'c6');
    haze.addColorStop(0.85, bg + '83');
    paint.fillStyle = haze;
    paint.fillRect(0, 0, 180, 192);
    paint.globalCompositeOperation = 'destination-in';
    const mask = paint.createLinearGradient(0, 97, 0, 191);
    mask.addColorStop(0, '#fff');
    mask.addColorStop(0.16, '#ffffffca');
    mask.addColorStop(0.55, '#ffffff23');
    mask.addColorStop(1, '#ffffff00');
    paint.fillStyle = mask;
    paint.fillRect(0, 0, 180, 192);
    strip = light;
    endGlows.set(img, light);
  }
  const radius = Math.min(h * 0.14, 194, y * 1.55);
  c.drawImage(strip, 0, y - radius, w, radius * 2);
}
function drawEnding(servedAt: number) {
  // Keep the characters clear of the scores, even on a portrait tablet.
  const escaped = game.record?.escaped;
  const img = $(escaped ? 'field' : game.kids ? 'carrot' : 'roast'),
    portrait = view.height >= W;
  const h = portrait
    ? Math.min(W * 0.91, Math.max((W * 9) / 16, view.height * (view.resultTop + 0.035)))
    : Math.min(984, view.height);
  const w = portrait ? (h * 16) / 9 : W;
  const y = portrait ? Math.max(0, view.height * (view.resultTop - 0.01) - h) : (view.height - h) / 2;
  const bg = game.kids ? '#0e2455' : '#101d42';
  c.fillStyle = bg;
  c.fillRect(0, 0, W, view.height);
  if (!img.complete || !img.naturalWidth) return;
  c.drawImage(img, 0, y, w, h);
  if (y > 0) blendEndSky(img, y, w, h, bg);
  if (!escaped && !game.kids) chefBubble(w * 0.515, y + h * 0.177, w / 1440, timing.clock - servedAt);
  if (!escaped && !reduced) {
    if (game.kids) {
      snowfall(timing.clock, h + y);
    }
    const places = game.kids
      ? [
          [0.31, 0.224],
          [0.196, 0.632],
          [0.47, 0.36],
          [0.505, 0.715],
        ]
      : [
          [0.131, 0.594],
          [0.27, 0.754],
          [0.442, 0.376],
          [0.143, 0.82],
        ];
    places.forEach(([a, b], i) => {
      const power = Math.max(0, sin(timing.clock * 2.85 + i * 1.75)) ** 5;
      if (power) twinkle(a * w, y + b * h, power * 14, '#fffacd');
    });
    if (!game.kids) {
      group(0, y, 0, w / 1440, h / 810);
      for (let i = 0; i < 3; i++) {
        const f = mod(timing.clock * 0.44 + i / 3, 1);
        group(265 + 32 * i + 11 * sin(f * TAU), 458 - f * 167, -0.1);
        c.globalAlpha = 0.32 * sin(PI * f);
        line('M0 0 C-32 -24 26 -33 1 -60', '#fff2d4', 5);
        end();
      }
      end();
    }
  }
  if (portrait || y > 0) {
    c.fillStyle = grad(y + h - 65, y + h, bg + '00', bg);
    c.fillRect(0, y + h - 65, W, 66);
  }
}
function drawHome() {
  const tall = view.height >= 1440;
  const artH = tall ? 864 : Math.min(view.height, 921.6);
  const y0 = tall ? view.height * 0.47 - 0.78 * artH : (view.height - artH) / 2;
  if (!reduced) {
    for (const [x, y, d] of [
      [0.474, 0.055, 2],
      [0.524, 0.16, 1.4],
      [0.08, 0.14, 1],
      [0.268, 0.38, 5],
      [0.408, 0.28, 0],
      [0.93, 0.28, 4],
      [0.588, 0.065, 3],
      [0.118, 0.063, 3.6],
    ]) {
      const a = Math.max(0, sin(timing.clock * 2.7 + d)) ** 4;
      if (a > 0) twinkle(x * W, y0 + artH * y, 12 * a, '#fffadc');
    }
  }
  snowfall(timing.clock, view.height, 0, true);
}
export function drawFrame() {
  useContext(main);
  if (game.screen === 'home' || game.screen === 'help') {
    c.clearRect(0, 0, W, view.height);
    drawHome();
    return;
  }
  if (game.screen === 'final' && game.record) {
    drawEnding(game.record.servedAt);
    return;
  }
  if (game.run && ['play', 'count', 'pause', 'end', 'practice'].includes(game.screen))
    drawGame(game.run);
  else {
    group(0, view.padY);
    backdrop(game.run ? game.run.dist : 0, timing.clock);
    end();
    snowfall(timing.clock, view.height);
  }
}
