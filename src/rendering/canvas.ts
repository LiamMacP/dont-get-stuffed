import { Chase } from '../engine/chase.ts';
import { view } from '../session.ts';

export const ink = '#321827',
  night = '#101936',
  paper = '#fff6dd',
  gold = '#ffcb35';
type Paint = string | CanvasGradient | null;
export let c: CanvasRenderingContext2D;
export function useContext(context: CanvasRenderingContext2D) {
  c = context;
}
export const PI = Math.PI,
  TAU = 2 * PI,
  sin = Math.sin,
  cos = Math.cos;
const shapes = new Map<string, Path2D>();
function path(s: string) {
  if (!shapes.has(s)) shapes.set(s, new Path2D(s));
  return shapes.get(s)!;
}
function put(p: Path2D, f: Paint, s: Paint, w: number) {
  if (f) {
    c.fillStyle = f;
    c.fill(p);
  }
  if (s && w) {
    c.lineWidth = w;
    c.strokeStyle = s;
    c.stroke(p);
  }
}
export function art(d: string, f: Paint, s: Paint = ink, w = 3.3) {
  put(path(d), f, s, w);
}
export function line(d: string, s: Paint = ink, w = 3.3) {
  put(path(d), null, s, w);
}
export function oval(x: number, y: number, a: number, b: number, f: Paint, s?: Paint, w = 3.2, r = 0) {
  c.beginPath();
  c.ellipse(x, y, a, b, r, 0, TAU);
  paint(f, s, w);
}
export function paint(f: Paint, s?: Paint, w?: number) {
  if (f) {
    c.fillStyle = f;
    c.fill();
  }
  if (s && w) {
    c.strokeStyle = s;
    c.lineWidth = w;
    c.stroke();
  }
}
export function box(x: number, y: number, w: number, h: number, r: number, f: Paint, s?: Paint, l = 3) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  paint(f, s, l);
}
export function group(x = 0, y = 0, a = 0, sx = 1, sy = sx) {
  c.save();
  c.translate(x, y);
  if (a) c.rotate(a);
  if (sx !== 1 || sy !== 1) c.scale(sx, sy);
}
export function end() {
  c.restore();
}
export function grad(y1: number, y2: number, ...stops: string[]) {
  const g = c.createLinearGradient(0, y1, 0, y2);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
export function textAt(
  t: string,
  x: number,
  y: number,
  size: number,
  col = paper,
  stroke = night,
  w = 6,
  align: CanvasTextAlign = 'center',
  face = 'Lilita',
) {
  c.font = (face === 'Lilita' ? '400 ' : '900 ') + size + 'px ' + face + ',sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.lineWidth = w;
  c.strokeStyle = stroke;
  if (w) c.strokeText(t, x, y);
  c.fillStyle = col;
  c.fillText(t, x, y);
}
export const W = 1440,
  F = Chase.FLOOR,
  X = Chase.X;
export const clamp = (n: number, l: number, h: number) => Math.max(l, Math.min(h, n));
export const mod = (n: number, m: number) => ((n % m) + m) % m;
// Draw at the requested position directly. The sky can share one fill
// across all its stars without a transform stack for every sparkle.
export function starPath(x: number, y: number, size: number) {
  const k = size / 10,
    h = 13 * k;
  c.moveTo(x, y - h);
  c.quadraticCurveTo(x + k, y - 2 * k, x + size, y);
  c.quadraticCurveTo(x + k, y + k, x, y + h);
  c.quadraticCurveTo(x - k, y + 2 * k, x - size, y);
  c.quadraticCurveTo(x - k, y - k, x, y - h);
}
export function twinkle(x: number, y: number, size: number, color = '#fffdcf') {
  c.beginPath();
  starPath(x, y, size);
  c.fillStyle = color;
  c.fill();
}
// Draw the same soft falloff at each footprint size. In particular, a
// jumping turkey only changes the opacity, never the gradient itself.
const shadeArt = lazySprite(
  224,
  24,
  () => {
    c.translate(112, 12);
    c.scale(1, 12 / 112);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 112);
    g.addColorStop(0, '#112565');
    g.addColorStop(0.62, '#22377cc2');
    g.addColorStop(1, '#20368000');
    oval(0, 0, 112, 112, g);
  },
  1,
);
export function shadow(x: number, y: number, w: number, h = 10, alpha = 0.26) {
  const opacity = c.globalAlpha;
  c.globalAlpha = opacity * alpha;
  c.drawImage(shadeArt(), x - w, y - h, 2 * w, 2 * h);
  c.globalAlpha = opacity;
}
// Bake the repeated detail once, including the 54 tiny pools of light that
// used to require a separate gradient on every frame.
export function sprite(w: number, h: number, draw: () => void, scale = 2) {
  const cv = document.createElement('canvas'),
    target = c;
  cv.width = Math.ceil(w * scale);
  cv.height = Math.ceil(h * scale);
  c = cv.getContext('2d')!;
  c.scale(cv.width / w, cv.height / h);
  c.lineJoin = c.lineCap = 'round';
  try {
    draw();
  } finally {
    c = target;
  }
  return cv;
}
// A title visit should not allocate a full race. Each fixed illustration
// is painted at most once and reused across rounds at its original scale.
export function lazySprite(w: number, h: number, draw: () => void, scale?: number) {
  let image: HTMLCanvasElement | undefined;
  return () => (image ??= sprite(w, h, draw, scale));
}
export const mobileX = 466;
// Lay out the whole course at a constant speed in screen space, even on
// the close-up phone camera. Neither an obstacle nor its shadow grows.
export function trackX(dx: number) {
  return X + dx / view.phoneZoom;
}
export function timeLabel(time: number) {
  const secs = Math.floor(time);
  return Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
}

export const starLens = 'M0 -17 L5 -7 L17 -6 L9 3 L11 15 L0 9 L-11 15 L-9 3 L-17 -6 L-5 -7Z';

export function hollySprig(x: number, y: number, s = 1) {
  group(x, y, -0.12, s);
  for (const sign of [1, -1]) {
    group(0, 0, 0, sign, 1);
    art('M1 0 Q1 -9 6 -14 L9 -10 L19 -16 L16 -8 L21 -5 Q12 1 1 0Z', '#0dad61', ink, 2.6);
    line('M3 -2 L12 -8', '#9eff93', 1.8);
    end();
  }
  oval(5, 0, 5, 5, '#ff3341', ink, 2);
  oval(-4, -2, 5.5, 5.5, '#eb1437', ink, 2);
  oval(-5, -4, 1.6, 1.4, paper);
  end();
}

// Cache just the painted pieces. Their pivots and joint angles stay live.
// The chef uses a fixed set. The runner holds one outfit at a time.
export function paintedPart(x: number, y: number, w: number, h: number, paintPart: () => void) {
  const img = sprite(w, h, () => {
    c.translate(-x, -y);
    paintPart();
  });
  return () => c.drawImage(img, x, y, w, h);
}
