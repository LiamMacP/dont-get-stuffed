import { reduced, view } from '../session.ts';
import {
  TAU,
  cos,
  sin,
  gold,
  c,
  clamp,
  twinkle,
  group,
  box,
  end,
  oval,
  textAt,
  night,
} from './canvas.ts';

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  ttl: number;
  col: string;
  size: number;
  kind: keyof typeof tints;
  angle: number;
};
export const bits: Particle[] = [],
  words: { x: number; y: number; msg: string; col: string; ttl: number }[] = [];
export function clearEffects() {
  bits.length = 0;
  clearWords();
}
export function clearWords() {
  words.length = 0;
}
const particlePool: Particle[] = [],
  tints = {
    star: ['#fff6ac', '#ffaf12', '#ffed58'],
    confetti: ['#ffce20', '#1ed1b4', '#fb3d4c', '#fff4b7'],
    hit: ['#f68031', '#fff2bc', '#db4327'],
    snow: ['#fff', '#c2dfff', '#e3f3ff'],
  };
export function burst(x: number, y: number, kind: keyof typeof tints, num: number) {
  if (reduced || (view.steady && kind === 'snow')) return;
  const cols = tints[kind];
  if (view.steady) num = Math.min(num, 3);
  else if (view.lighterPaint && num > 3) num = Math.ceil(num * 0.6);
  for (let i = 0; i < num; i++) {
    const a = Math.random() * TAU,
      sp = Math.random() * (kind === 'snow' ? 92 : 265) + 52;
    const ttl = (0.35 + Math.random() * 0.48) * (kind === 'snow' ? 0.55 : kind === 'confetti' ? 2.7 : 1);
    const p = particlePool.pop() || ({} as Particle);
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = cos(a) * sp - (kind === 'snow' ? 250 : 69);
    p.vy = sin(a) * sp - 96;
    p.ttl = p.life = ttl;
    p.size = 3 + Math.random() * 8;
    p.col = cols[i % cols.length];
    p.angle = a;
    bits.push(p);
  }
}
export function pop(msg: string, x: number, y: number, col = gold) {
  words.push({ msg, x, y, col, ttl: 0.75 });
}
export function effects(dt: number) {
  // Compact in place in paint order and recycle the short-lived snow,
  // confetti and crumbs. Do not allocate a new pair of arrays per frame.
  let kept = 0;
  for (let i = 0; i < bits.length; i++) {
    const p = bits[i];
    p.ttl -= dt;
    if (p.ttl <= 0) {
      if (particlePool.length < 96) particlePool.push(p);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += dt * (p.kind === 'star' ? 205 : 569);
    p.angle += dt * 6;
    bits[kept++] = p;
  }
  bits.length = kept;
  kept = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    w.ttl -= dt;
    if (w.ttl <= 0) continue;
    if (!reduced) w.y -= dt * 77;
    words[kept++] = w;
  }
  words.length = kept;
}
export function drawFX() {
  for (const p of bits) {
    c.globalAlpha = clamp((p.ttl / p.life) * 1.55, 0, 1);
    if (p.kind === 'star') twinkle(p.x, p.y, p.size, p.col);
    else if (p.kind === 'confetti') {
      group(p.x, p.y, p.angle);
      box(0, 0, 9, p.size * 1.8, 1, p.col);
      end();
    } else oval(p.x, p.y, p.size, p.size * 0.65, p.col, undefined, 0, p.angle);
  }
  for (const w of words) {
    c.globalAlpha = clamp(w.ttl * 4, 0, 1);
    textAt(w.msg, w.x, view.phoneWide ? Math.max(140 - view.padY, w.y) : w.y, 36, w.col, night, 7);
  }
  c.globalAlpha = 1;
}
