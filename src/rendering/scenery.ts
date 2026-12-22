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
function fence(x: number) {
  group(x, 540);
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
const snowWidth = 1490;
function snowfield(width: number, bottom: number) {
  c.beginPath();
  c.moveTo(-2, 531);
  for (let i = 0; i <= width + 5; i += 5)
    c.lineTo(i, 532 + 6 * sin((3 * TAU * i) / snowWidth) + 3 * sin((7 * TAU * i) / snowWidth));
  c.lineTo(width + 2, bottom + 2);
  c.lineTo(-2, bottom + 2);
  c.closePath();
  paint(grad(527, 638, '#dcecff', '#adcfff', '#8eb7f0', '#c6e1fc'));
  c.fillStyle = grad(574, Math.max(804, bottom), '#ffffff00', '#ecf8ff', '#b0d5ff', '#75a6ee');
  c.fillRect(0, 574, width, bottom - 572);
  for (let offset = 0; offset < width; offset += snowWidth) {
    for (let i = 0; i < flecks.length; i++) {
      const [x, y, r] = flecks[i];
      const sy = 539 + y * (bottom - 524),
        sx = x + 25 + offset;
      if (i % 8 === 0) twinkle(sx, sy, 2 + r * 5, '#f3fbff');
      else
        oval(sx, sy, 3 + r * r * 24, 0.5 + r * 1.9, i % 2 ? '#ffffff6b' : '#628bd836', null, 0, -0.04);
    }
  }
}
let landscape: ReturnType<typeof prepareLandscape>;
// Give each scrolling strip an extra repeat. The compositor can move it
// at fractional positions without scaling and copying it on every frame.
function prepareLandscape(top: number, bottom: number, scale: number) {
  const bh = 820 + Math.min(-top, 360),
    bw = bh * 2.5;
  const visible = W / scale,
    low = 550;
  function strip(w: number, y: number, h: number, paintIt: () => void, res = scale * view.density) {
    const layer = document.createElement('canvas');
    layer.width = Math.ceil(w * res);
    layer.height = Math.ceil(h * res);
    layer.style.width = (100 * w) / visible + '%';
    layer.style.height = (100 * h) / (bottom - top) + '%';
    layer.style.top = (100 * (y - top)) / (bottom - top) + '%';
    const ctx = layer.getContext('2d')!;
    ctx.scale(layer.width / w, layer.height / h);
    ctx.translate(0, -y);
    paintStrip(ctx, paintIt);
    return layer;
  }
  function paintStrip(ctx: CanvasRenderingContext2D, paintIt: () => void) {
    const prev = c;
    useContext(ctx);
    try {
      paintIt();
    } finally {
      useContext(prev);
    }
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
  const fenceWidth = 164;
  const rail = strip(visible + fenceWidth, 464, 92, () => {
    for (let x = -fenceWidth; x < visible + fenceWidth + 12; x += fenceWidth) fence(x);
  });
  const res = Math.min(0.8, scale * view.density);
  const snow = strip(
    visible + snowWidth,
    516,
    bottom - 515,
    () => snowfield(visible + snowWidth, bottom),
    res,
  );
  const horizon = $('horizon');
  horizon.replaceChildren(sky, rail, snow);
  const width = visible + RouteArt.districtWidth;
  let district: HTMLCanvasElement | undefined;
  let route = -1,
    pan: number | undefined;
  function paintDistrict() {
    c.clearRect(0, 280, width + 1, 251);
    RouteArt.district(route, width);
  }
  function move(layer: HTMLCanvasElement, offset: number, repeat: number) {
    layer.style.transform =
      'translate3d(' + (-100 * mod(offset, repeat)) / (visible + repeat) + '%,0,0)';
  }
  function position(scroll: number) {
    const run = game.run;
    const next = run && !run.practice ? run.route : -1;
    if (next !== route) {
      route = next;
      // Reuse the same large bitmap from bridge to bridge.
      if (route === -1) {
        district?.remove();
        district = undefined;
      } else if (district) paintStrip(district.getContext('2d')!, paintDistrict);
      else {
        district = strip(width, 280, 250, paintDistrict, res);
        rail.before(district);
      }
      pan = undefined;
    }
    if (pan !== scroll) {
      if (district) move(district, scroll * 0.165, RouteArt.districtWidth);
      move(rail, scroll * 0.24, fenceWidth);
      move(snow, scroll * 0.56, snowWidth);
      pan = scroll;
    }
    if (district && run) {
      const fade = view.steady
        ? 1
        : run.fork
          ? run.fork.time - run.time
          : run.entered
            ? run.time - run.entered
            : 1;
      const opacity = String(clamp(fade / 0.66, 0, 1));
      if (district.style.opacity !== opacity) district.style.opacity = opacity;
    }
  }
  return { top, bottom, scale, position };
}
export function prepareBackdrop() {
  if (!village.complete || !village.naturalWidth) return;
  const scale = view.phoneZoom > 1 ? 1.45 : 1;
  const top = F - (F + view.padY) / scale,
    bottom = F + (view.height - view.padY - F) / scale;
  if (!landscape || top !== landscape.top || bottom !== landscape.bottom || scale !== landscape.scale) {
    landscape = prepareLandscape(top, bottom, scale);
  }
  return landscape;
}
export function backdrop(scroll: number, t: number) {
  const layers = prepareBackdrop();
  if (!layers) {
    c.fillStyle = '#092654';
    c.fillRect(0, -view.padY, W, view.height);
    return;
  }
  const { top, scale } = layers,
    visible = W / scale;
  c.clearRect(-1, -view.padY - 1, W + 2, view.height + 2);
  layers.position(scroll);
  if (view.steady) return;
  group(0, F, 0, scale);
  c.translate(0, -F);
  c.beginPath();
  for (let i = 0; i < (view.lighterPaint ? 4 : 8); i++) {
    const [x, y, , a] = flecks[i];
    starPath(mod(x, visible), top + (F - top) * y * 0.42, 3 + (reduced ? 0 : 1.6 * sin(t * 1.5 + a)));
  }
  c.fillStyle = '#fff3cc';
  c.fill();
  end();
}
