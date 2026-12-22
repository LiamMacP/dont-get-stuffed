import {
  lazySprite,
  c,
  sin,
  group,
  twinkle,
  textAt,
  end,
  oval,
  art,
  grad,
  line,
  night,
  ink,
  box,
  trackX,
  F,
  W,
  shadow,
  paper,
  TAU,
  cos,
  PI,
} from './canvas.ts';
import { reduced, view } from '../session.ts';
import { type Power } from '../engine/course.ts';
import { type Run, Chase } from '../engine/chase.ts';
import { carrot } from './chef.ts';

// Keep the artwork for each layer. Stacks and swinging clothes still have
// their own transforms, with no need to repaint the ribbons or embroidery.
const giftArt = Array.from({ length: 6 }, (_, i) =>
  lazySprite(104, 112, () => {
    c.translate(52, 108);
    giftBox(i % 3, i >= 3);
  }),
);
const clothesArt = [0, 1].map((i) =>
  lazySprite(
    110,
    104,
    () => {
      c.translate(55, 20);
      longJohns(i);
    },
    1.5,
  ),
);
const starArt = [false, true].map((iced) =>
  lazySprite(88, 88, () => {
    c.translate(44, 44);
    bakeBiscuit(iced);
  }),
);
const powerArt = {
  magnet: lazySprite(110, 110, () => bakePower('magnet'), 1.5),
  shield: lazySprite(110, 110, () => bakePower('shield'), 1.5),
  double: lazySprite(110, 110, () => bakePower('double'), 1.5),
};
const bridgeArt = lazySprite(256, 172, bakeBridge, 1.5);
export function starCookie(x: number, y: number, t = 0, sc = 1, iced = false) {
  if (reduced) t = 0;
  const tilt = reduced || view.steady ? 0 : sin(t * 5 + x * 0.006);
  group(x, y, 0.105 * tilt, sc * (iced ? 1.12 : 1));
  c.drawImage(starArt[iced ? 1 : 0](), -44, -44, 88, 88);
  if (!view.steady) twinkle(16, -13, 5 + 3 * tilt, '#fffef6');
  if (iced) twinkle(-22, 13, 5 - 3 * tilt, '#edffff');
  end();
}
function bakeBiscuit(iced: boolean) {
  const glow = c.createRadialGradient(0, 0, 11, 0, 0, 43);
  glow.addColorStop(0, iced ? '#ffffff' : '#ffeb8c');
  glow.addColorStop(0.6, iced ? '#46ffffac' : '#ffb51a77');
  glow.addColorStop(1, iced ? '#1eeaff00' : '#ffac1600');
  oval(0, 0, 43, 43, glow);
  const star =
    'M-5 -21 Q0 -30 5 -21 L10 -11 L22 -9 Q31 -8 24 0 L15 8 L17 19 Q18 27 11 23 L0 17 L-11 23 Q-19 27 -17 18 L-15 8 L-24 0 Q-31 -8 -22 -9 L-10 -11Z';
  const edge = iced ? '#162d65' : '#5e241a';
  group(0, 3);
  art(star, iced ? '#175bba' : '#bd5414', edge, 4.3);
  end();
  art(
    star,
    iced
      ? grad(-25, 23, '#fffffe', '#7df9ff', '#2bbbe7')
      : grad(-25, 23, '#fff595', '#ffca2d', '#ff9228'),
    edge,
    2.9,
  );
  group(0, 0, 0, 0.78);
  line(star, iced ? '#fff' : '#fff4bd', 3.3);
  end();
  for (const side of [-1, 1]) {
    oval(5.7 * side, 0, 2.2, 3.7, edge);
    oval(10 * side, 4, 2.7, 1.8, iced ? '#527de1' : '#ff7040');
  }
  line('M-3 5 Q0 10 3 5', edge, 2.1);
  if (iced) {
    group(0, -11);
    line('M0 -5 V5 M-4 -2.5 L4 2.5 M-4 2.5 L4 -2.5', '#2176be', 2.2);
    end();
  }
}
function bakePower(kind: Power) {
  c.translate(55, 55);
  const [halo, rim, top, middle, bottom] = {
    magnet: ['#ffb22a00', '#f39417', '#ffde50', '#ffe7ac', '#ffae39'],
    shield: ['#5deeff00', '#2697cf', '#69f4ff', '#efffff', '#61c6fb'],
    double: ['#df93ff00', '#702cc6', '#efb0ff', '#c477ff', '#8131db'],
  }[kind];
  const glow = c.createRadialGradient(0, 0, 33, 0, 0, 55);
  glow.addColorStop(0, '#ffffcb');
  glow.addColorStop(1, halo);
  oval(0, 0, 55, 55, glow);
  oval(0, 1, 39, 39, rim, night, 3.8);
  oval(0, -2, 36, 36, grad(-35, 31, top, middle, bottom), '#fffbd7', 3.6);
  if (kind === 'double') {
    textAt('×2', 0, 0, 48, '#ffec82', night, 6);
  } else if (kind === 'magnet') {
    group(0, -2, 0.38);
    art(
      'M-24 -21 H-9 V2 A9 9 0 0 0 9 2 V-21 H24 V2 A24 24 0 0 1 -24 2Z',
      grad(-21, 26, '#ff6e53', '#ec1e40', '#ae1530'),
      ink,
      3.6,
    );
    for (const i of [-1, 1]) box(i * 16.5 - 8, -23, 16, 12, 2, '#fffdf3', ink, 2.8);
    line('M-19 -6 V0 Q-19 10 -12 15', '#ffac80', 3.7);
    end();
  } else {
    const outline = 'M0 -29 Q11 -20 25 -20 Q26 15 0 29 Q-26 15 -25 -20 Q-11 -20 0 -29Z';
    art(outline, grad(-26, 24, '#1cadd2', '#2561c6', '#233982'), night, 3.6);
    group(0, 0, 0, 0.83);
    line(outline, '#92edff', 2.8);
    end();
    line('M0 -13 V13 M-11 -6.5 L11 6.5 M11 -6.5 L-11 6.5', '#fffef6', 4.5);
  }
  twinkle(25, -28, 10, 'white');
}
export function powerBadge(kind: Power, x: number, y: number, size: number) {
  c.drawImage(powerArt[kind](), x - size / 2, y - size / 2, size, size);
}
// Draw the snow cap and lights once. Tile the same length of timber
// between the two world positions, even after a phone rotates.
function bakeBridge() {
  const wood = '#5a3145';
  oval(128, 157, 52, 9, '#5884c463');
  art('M41 25 L64 25 L128 79 L192 25 H215 L128 96Z', '#8f504b', wood, 4);
  box(113, 24, 30, 132, 5, '#91504d', wood, 4);
  line('M120 45 V143', '#bc7155', 4);
  box(107, 130, 42, 23, 3, '#346084', '#213360', 3);
  art('M93 154 Q95 141 110 145 Q120 127 134 140 Q152 132 164 154Z', '#e2efff', '#789fd0', 2);
  c.fillStyle = wood;
  c.fillRect(0, 8, 256, 26);
  box(1, 10, 254, 19, 3, grad(9, 29, '#ff8c48', '#c23937', '#90213d'), wood, 2);
  for (const x of [15, 241]) oval(x, 22, 3, 3, '#ffe1a3', wood, 1.6);
  line('M-4 23 Q64 56 128 23 Q192 56 260 23', '#255045', 5);
  for (let i = 0; i < 8; i++) {
    const x = i * 32 + 16,
      y = i % 4 === 0 || i % 4 === 3 ? 34 : 42;
    const g = c.createRadialGradient(x, y, 0, x, y, 17);
    g.addColorStop(0.16, '#fffa93');
    g.addColorStop(1, '#ffc21900');
    oval(x, y, 17, 17, g);
    oval(x, y, 4, 5, '#fffcac', '#e8901b', 1.5);
  }
  art(
    'M-3 2 Q30 -3 57 2 T116 1 Q137 -3 175 1 Q213 4 259 1 V13 H230 Q226 19 216 14 H187 Q178 27 169 13 H109 Q95 19 86 14 H68 Q62 29 53 13 H-3Z',
    '#b0dfff',
    '#214b7b',
    3,
  );
  line('M-2 6 Q30 1 57 6 T116 5 Q137 1 175 5 Q213 8 259 5', '#fbffff', 9);
}
export function snowBridge(r: Run, dist: number) {
  const b = r.fork || r.bridge;
  if (!b) return;
  const start = trackX(b.startX - dist),
    stop = trackX(b.endX - dist),
    top = F - Chase.DECK;
  if (start > W + 30 || stop < -34) return;
  c.save();
  c.beginPath();
  c.rect(start, top - 6, stop - start, 178);
  c.clip();
  for (let x = start + Math.max(0, Math.floor(-start / 256)) * 256; x < stop && x < W; x += 256) {
    c.drawImage(bridgeArt(), x, top - 1, 256.5, 172);
  }
  end();
  for (let i = 0; i < 2; i++) {
    group(i ? stop : start, top, 0, i ? -1 : 1, 1);
    art('M14 4 Q-7 -1 -19 17 L-4 32 H12', '#b73435', '#55243e', 3);
    art('M15 1 Q-13 -4 -25 13 Q-38 28 -22 24 L3 13 L15 13', '#fff', '#638bc0', 2.6);
    end();
  }
  if (b.taken) return;
  const x = trackX(b.pickupX - dist);
  if (x > W + 75) return;
  const bob = reduced ? 0 : 4 * sin(r.time * 6);
  if (r.bridge && !b.up) c.globalAlpha = 0.38;
  powerBadge(Chase.bridgePower(r, b, true), x, top - 64 + bob, 115);
  c.globalAlpha = r.bridge && b.up ? 0.38 : 1;
  powerBadge(Chase.bridgePower(r, b, false), x, F - 49 + bob, 111);
  c.globalAlpha = 1;
}
export function gift(x: number, y: number, style = 0, layers = Chase.gifts[1]) {
  shadow(x + 2, y, 76 * layers[0].sx, 12);
  layers.forEach(({ sx, sy, bottom }, i) => {
    group(x, y - bottom, 0, sx, sy);
    const index = ((style + i) % 3) + (i === layers.length - 1 ? 3 : 0);
    c.drawImage(giftArt[index](), -52, -108, 104, 112);
    end();
  });
}
export function giftBox(style: number, bow: boolean) {
  const [lite, base, shade, rib, bright] = [
    ['#fb5341', '#ed1f36', '#bc1340', '#ffa410', '#fff17b'],
    ['#b977ff', '#7e32d6', '#4f21a0', '#ffa711', '#fff182'],
    ['#41dfb0', '#00a179', '#006e66', '#ff1c41', '#ff8d71'],
  ][style];
  box(-43, -65, 86, 64, 5, grad(-64, 0, shade, base, base, shade), night, 4);
  for (let i = 0; i < 6; i++) {
    twinkle((i < 3 ? -1 : 1) * (19 + (i % 2) * 13), -11 - (i % 3) * 15, 5, '#ffffff9a');
  }
  box(-47, -77, 94, 20, 5, grad(-78, -57, lite, base), night, 4);
  box(-11, -77, 22, 75, 2, grad(-70, 0, bright, rib, bright, rib), ink, 3.4);
  line('M-40 -71 L-17 -71 M16 -71 L39 -71', '#fff9d6b0', 3.5);
  if (!bow) return;
  for (const side of [-1, 1]) {
    group(0, -79, 0, side, 1);
    art('M0 0 Q10 -26 26 -19 C40 -10 25 5 0 0Z', rib, ink, 3.5);
    art('M9 -3 Q22 -17 24 -11 Q25 -5 9 -3Z', shade, ink, 2.2);
    line('M7 -10 Q19 -24 27 -16', bright, 3.4);
    end();
  }
  box(-8, -88, 16, 14, 5, bright, ink, 3);
}
// The posts travel with the line. Each stocking still swings about its peg.
const postArt = lazySprite(52, 236, () => {
  c.translate(26, 228);
  shadow(0, -6, 24, 7);
  box(-5, -216, 10, 207, 4, '#836279', '#413059', 2.5);
  box(-4, -210, 3, 197, 2, '#c49689');
  oval(0, -215, 9, 8, '#e0edff', '#372755', 2);
  oval(0, -9, 15, 6, '#ebf8ff');
});
const stockingArt = lazySprite(60, 90, () => {
  c.translate(24, 15);
  art('M-15 2 L15 -6 L15 37 Q33 47 27 58 Q23 71 4 62 L-11 54 Q-16 51 -15 38Z', '#059259', night, 3.5);
  art(
    'M-14 22 L14 15 L14 23 L-14 30Z M-14 36 L13 30 L13 38 L-14 44Z M15 40 Q32 48 25 58 L14 60 Q20 53 15 40Z',
    '#efffbf',
    null,
  );
  box(-19, -4, 37, 14, 4, paper, night, 3);
  box(-6, -10, 7, 16, 2, '#ffbc51', ink, 2);
});
export function washing(
  x: number,
  y: number,
  t = 0,
  { pairs, post } = Chase.lines[0],
  sz = 1,
  posts = true,
) {
  group(x, y, 0, sz);
  if (posts) {
    c.drawImage(postArt(), -post - 26, -228, 52, 236);
    c.drawImage(postArt(), post - 26, -228, 52, 236);
  }
  group(0, 0, 0, post / 101, 1);
  line('M-102 -203 Q0 -146 102 -203', night, 5);
  line('M-102 -204 Q0 -147 102 -204', '#f8d398', 2);
  end();
  const sag = (dx: number) => -175 - 28 * (dx / post) ** 2;
  for (const sign of [-1, 1]) {
    const dx = sign * (post - 32);
    group(dx, sag(dx), 0.13 * sign + 0.06 * sin(5 * t), sign, 1);
    c.drawImage(stockingArt(), -24, -15, 60, 90);
    end();
  }
  for (let i = 0; i < pairs; i++) {
    const dx = (2 * i - pairs + 1) * 57;
    group(dx, sag(dx), (-0.09 * dx) / post + 0.045 * sin(6 * t + i));
    c.drawImage(clothesArt[i % 2](), -55, -20, 110, 104);
    end();
  }
  end();
}
function longJohns(green: number) {
  // Long festive pants. The bottom edge leaves a low tunnel.
  const cloth = green
    ? grad(0, 76, '#41dfb0', '#009576', '#006254')
    : grad(0, 76, '#ff5947', '#ed1735', '#c31844');
  art('M-46 0 Q0 8 46 0 L48 70 Q25 79 9 74 L0 43 L-8 74 Q-30 78 -47 70Z', cloth, night, 4);
  line('M-21 17 L-25 41 M22 17 L25 41', green ? '#005a55' : '#b61136', 2.8);
  art('M-49 -7 Q0 1 49 -7 L49 8 Q0 16 -49 8Z', paper, night, 3.3);
  for (const sign of [-1, 1]) {
    group(0, 0, 0, sign, 1);
    box(5, 64, 46, 15, 4, paper, night, 3.1);
    box(31, -16, 8, 21, 2, '#ffa837', ink, 2);
    group(28, 38, 0, 0.84);
    for (let a = 0; a < 6; a++) {
      group(0, 0, (TAU * a) / 6);
      line('M0 0 L0 -16 M-4 -11 L0 -7 L4 -11', paper, 2.2);
      end();
    }
    end();
    end();
  }
}
export function bonusStar(x: number, y: number, t: number, value = Chase.BONUS_BISCUITS) {
  group(x, y + 3 * sin(t * 7));
  starCookie(0, 0, t, 2.75);
  group(62, 61, -0.1);
  textAt('×' + value, 0, 0, 62, '#ffeb7c', night, 10);
  end();
  end();
}
export function heartCarrot(x: number, y: number, t = 0, radius = 91) {
  group(x, y + 3 * sin(t * 7));
  const glow = c.createRadialGradient(0, 0, 15, 0, 0, radius);
  glow.addColorStop(0, '#fffdd8');
  glow.addColorStop(0.38, '#ffed8fe6');
  glow.addColorStop(1, '#ffc42e00');
  oval(0, 0, radius, radius, glow);
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5 + 0.26;
    twinkle(66 * cos(a), 61 * sin(a), 7 + 3 * sin(t * 9 + i * 2));
  }
  carrot(-17, 16, 0.78 + 0.05 * sin(6 * t));
  group(24, 21);
  oval(0, 1, 25, 24, night);
  heart(0, 2, true, 1.13);
  end();
  end();
}
export function cue(x: number, y: number, down: boolean, t: number) {
  group(x, y + 4 * sin(t * 6));
  oval(0, 2, 26, 26, '#1b2550', night, 3);
  oval(0, -1, 25, 25, down ? '#1e86ce' : '#26975e', paper, 3);
  group(0, -1, down ? PI : 0);
  art('M-6 14 L-6 0 L-15 0 L0 -16 L15 0 L6 0 L6 14Z', paper, night, 2.2);
  end();
  end();
}
const heartArt = [false, true].map((live) =>
  lazySprite(46, 42, () => {
    c.translate(23, 21);
    const d = 'M0 16 C-6 11 -23 0 -17 -11 Q-11 -22 0 -11 Q12 -22 17 -11 C23 0 5 13 0 16Z';
    art(
      d,
      live ? grad(-14, 14, '#ff5a57', '#ee1c3a', '#c30c3c') : '#304577',
      live ? '#fff3d9' : '#6c85a9',
      2.8,
    );
    if (live) line('M-12 -6 Q-11 -11 -6 -10', '#ffdbbc', 3.5);
  }),
);
export function heart(x: number, y: number, live: boolean, s = 1) {
  c.drawImage(heartArt[live ? 1 : 0](), x - 23 * s, y - 21 * s, 46 * s, 42 * s);
}
export function preparePickups() {
  heartArt[1]();
  starArt[0]();
}
