import { Chase } from '../engine/chase.ts';
import {
  TAU,
  c,
  mod,
  sin,
  W,
  group,
  box,
  line,
  oval,
  end,
  lazySprite,
  useContext,
  clamp,
  grad,
  paint,
  twinkle,
  F,
  starPath,
} from './canvas.ts';
import { reduced, view, game } from '../session.ts';
import { village, $ } from '../ui/dom.ts';
import { RouteArt } from './routes.ts';

const sceneryRandom = Chase.rng(926);
const flecks = Array.from({ length: 76 }, () => [
  sceneryRandom() * 1440,
  sceneryRandom(),
  sceneryRandom(),
  sceneryRandom() * TAU,
]);
// Group only the falling flakes. The snow on the ground and the stars in
// the sky keep their original order and positions.
const flurries = [14, 18, 26, 66].reduce<Record<number, number[][][]>>((sets, count) => {
  const bands = Array.from({ length: 6 }, (): number[][] => []);
  for (const flake of flecks.slice(0, count)) bands[Math.floor(flake[2] * 6)].push(flake);
  sets[count] = bands;
  return sets;
}, {});
export function snowfall(t: number, height: number, scroll = 0, title = false) {
  if (reduced) t = scroll = 0;
  const bands = flurries[title ? 66 : view.lighterPaint ? 14 : view.phoneZoom > 1 ? 18 : 26];
  c.fillStyle = '#f8fbff';
  for (let i = 0; i < bands.length; i++) {
    if (!bands[i].length) continue;
    const opacity = (i + 0.5) / bands.length;
    c.globalAlpha = title ? 0.36 + opacity * 0.45 : 0.25 + opacity * 0.35;
    c.beginPath();
    for (const [x, y, r, a] of bands[i]) {
      const fx = mod(x - 18 * t + sin(t + a) * r * 22 - scroll * (r * 0.14 + 0.04), W + 20) - 10;
      const fy = mod(y * (height + 24) + t * (18 + r * 47), height + 24) - 12;
      const size = 0.88 + r * r * 3.3;
      c.moveTo(fx + size, fy);
      c.arc(fx, fy, size, 0, TAU);
    }
    c.fill();
  }
  c.globalAlpha = 1;
}
function fence(x: number, y: number, scale: number) {
  group(x, y, 0, scale);
  box(-6, -42, 174, 12, 4, '#514773', '#292a57', 2);
  box(-5, -47, 170, 8, 4, '#b4d5ff');
  box(-6, -18, 174, 10, 3, '#534679', '#282655', 2);
  box(-8, -65, 16, 73, 3, '#735877', '#2e2d57', 2);
  box(-6, -61, 5, 58, 1, '#9b7690');
  box(-11, -68, 22, 10, 5, '#d9edff');
  line('M0 -54 Q81 -14 164 -54', '#262950', 2.5);
  for (let i = 0; i < 6; i++) {
    const fx = i * 27.33,
      fy = -50 + 20 * (1 - ((fx - 82) / 82) ** 2);
    const glow = c.createRadialGradient(fx, fy, 0, fx, fy, 12);
    glow.addColorStop(0, '#ffe08fd4');
    glow.addColorStop(1, '#ffcd5600');
    oval(fx, fy, 12, 12, glow);
    oval(fx, fy, 2.6, 3.6, '#fff4ae');
  }
  end();
}
const fenceArt = lazySprite(
  164 * 5 + 28,
  92,
  () => {
    for (let i = 0; i < 5; i++) fence(14 + i * 164, 76, 1);
  },
  1.5,
);
let landscape: ReturnType<typeof prepareLandscape> & { route?: number; pan?: number };
// Hold the moon and mountains still. Only the landmarks, fence and snow
// need to scroll, so the sky needs just one screen of cached artwork.
function prepareLandscape(top: number, bottom: number, scale: number) {
  const bh = 820 + Math.min(-top, 360),
    bw = bh * 2.5;
  const visible = W / scale,
    low = 550;
  function strip(w: number, y: number, h: number, paintIt: () => void, res = scale * view.density) {
    const layer = document.createElement('canvas'),
      prev = c;
    layer.width = Math.ceil(w * res);
    layer.height = Math.ceil(h * res);
    useContext(layer.getContext('2d')!);
    c.scale(layer.width / w, layer.height / h);
    c.translate(0, -y);
    try {
      paintIt();
    } finally {
      useContext(prev);
    }
    return layer;
  }
  const sky = strip(visible, top, low - top, () => {
    // The moon is two thirds of the way across the original landscape.
    // Keep it between the timer and the score when the aspect ratio varies.
    const inset = clamp(0.67 * bw - 0.64 * visible, 0, bw - visible);
    c.fillStyle = '#092654';
    c.fillRect(0, top, visible, low - top);
    c.drawImage(village, -inset, 820 - bh, bw, bh);
    if (top < -360) {
      c.fillStyle = grad(-360, -220, '#092654', '#09265400');
      c.fillRect(0, -360, visible, 141);
    }
    c.fillStyle = grad(310, 550, '#132a5400', '#263e8294');
    c.fillRect(0, 310, visible, 240);
  });
  // The broad snow gradient has no lettering or fine edges. Keep the
  // extra samples for the characters, obstacles and HUD.
  const snow = strip(
    1490,
    516,
    bottom - 515,
    () => {
      c.beginPath();
      c.moveTo(-2, 531);
      for (let i = 0; i <= 1490; i += 5)
        c.lineTo(i, 532 + 6 * sin((3 * TAU * i) / 1490) + 3 * sin((7 * TAU * i) / 1490));
      c.lineTo(1490, bottom + 2);
      c.lineTo(0, bottom + 2);
      c.closePath();
      paint(grad(527, 638, '#dcecff', '#adcfff', '#8eb7f0', '#c6e1fc'));
      c.fillStyle = grad(574, Math.max(804, bottom), '#ffffff00', '#ecf8ff', '#b0d5ff', '#75a6ee');
      c.fillRect(0, 574, 1490, bottom - 572);
      for (let i = 0; i < 76; i++) {
        const [x, y, r] = flecks[i];
        const sy = 539 + y * (bottom - 524),
          sx = x + 25;
        if (i % 8 === 0) twinkle(sx, sy, 2 + r * 5, '#f3fbff');
        else
          oval(sx, sy, 3 + r * r * 24, 0.5 + r * 1.9, i % 2 ? '#ffffff6b' : '#628bd836', null, 0, -0.04);
      }
    },
    Math.min(0.8, scale * view.density),
  );
  // Leave the immutable sky behind the transparent action canvas. The
  // browser can composite the same pixels without us copying them per tick.
  sky.style.height = (100 * (low - top)) / (bottom - top) + '%';
  sky.style.top = '0';
  const horizon = $('horizon');
  horizon.replaceChildren(sky);
  let fixed = null;
  if (view.steady) {
    // Only the lower part needs refreshing when a bridge changes district.
    const edge = Math.max(top, 156);
    fixed = strip(visible, edge, bottom - edge, () => {});
    fixed.style.height = (100 * (bottom - edge)) / (bottom - top) + '%';
    fixed.style.bottom = '0';
    horizon.append(fixed);
  }
  return { sky, snow, top, bottom, scale, fixed };
}
export function backdrop(scroll: number, t: number) {
  const scale = view.phoneZoom > 1 ? 1.45 : 1;
  const top = F - (F + view.padY) / scale,
    bottom = F + (view.height - view.padY - F) / scale,
    visible = W / scale;
  if (!village.complete || !village.naturalWidth) {
    c.fillStyle = '#092654';
    c.fillRect(0, -view.padY, W, view.height);
    return;
  }
  if (
    !landscape ||
    top !== landscape.top ||
    bottom !== landscape.bottom ||
    scale !== landscape.scale ||
    Boolean(landscape.fixed) !== view.steady
  ) {
    landscape = prepareLandscape(top, bottom, scale);
  }
  c.clearRect(-1, -view.padY - 1, W + 2, view.height + 2);
  if (view.steady) {
    const route = game.run && !game.run.practice ? game.run.route : -1;
    if (landscape.route === route && landscape.pan === scroll) return;
    const previous = c;
    useContext(landscape.fixed!.getContext('2d')!);
    try {
      c.clearRect(-1, top - 1, visible + 2, bottom - top + 2);
      drawHills(scroll, visible, bottom);
      landscape.route = route;
      landscape.pan = scroll;
    } finally {
      useContext(previous);
    }
    return;
  }
  group(0, F, 0, scale);
  c.translate(0, -F);
  c.beginPath();
  for (let i = 0; i < (view.lighterPaint ? 4 : 8); i++) {
    const [x, y, , a] = flecks[i];
    starPath(mod(x, visible), top + (F - top) * y * 0.42, 3 + (reduced ? 0 : 1.6 * sin(t * 1.5 + a)));
  }
  c.fillStyle = '#fff3cc';
  c.fill();
  drawHills(scroll, visible, bottom);
  end();
}
function drawHills(scroll: number, visible: number, bottom: number) {
  const snow = landscape.snow;
  RouteArt.district(scroll, visible);
  for (let x = -mod(scroll * 0.24, 820); x < visible + 12; x += 820)
    c.drawImage(fenceArt(), x - 14, 464, 848, 92);
  if (view.lighterPaint && !view.steady) c.imageSmoothingEnabled = false;
  for (let x = -mod(scroll * 0.56, 1490); x < visible; x += 1490)
    c.drawImage(snow, x, 516, 1491, bottom - 515);
}
