import { type Look, Wardrobe } from '../progression/wardrobe.ts';
import {
  art,
  line,
  oval,
  sin,
  paper,
  ink,
  group,
  end,
  grad,
  hollySprig,
  gold,
  starLens,
  night,
  twinkle,
  sprite,
  c,
  cos,
  paint,
  paintedPart,
  PI,
} from './canvas.ts';
import { extraHat, extraGlasses, extraTail, wingPattern, wingStars } from './accessories.ts';
import { game, reduced } from '../session.ts';

/* Inked actors. The limbs, fan, scarf, jaw, eyes and toque have independent motion. */
// Light, body, shade, cheek, wing, tail, feather tip, band and quill.
const plumes = [
  ['#ee8741', '#a44722', '#71311f', '#e08943', '#c2602d', '#97401e', '#ffdc99', '#4e211d', '#db6e2e'],
  ['#ffffff', '#e1ecfe', '#8297c5', '#ffffff', '#cddcfa', '#a1b5e0', '#ffffff', '#4e699e', '#ebf9ff'],
  ['#5fefcb', '#13857e', '#15506e', '#74e9c7', '#2485ba', '#087479', '#9efbd4', '#263372', '#47c1b3'],
  ['#eda1e9', '#a4488f', '#572864', '#ffd0ee', '#c455a3', '#682b82', '#ffe5b4', '#36184e', '#e98acf'],
  ['#ffe285', '#ee9536', '#a83816', '#ffcc74', '#e87527', '#d94b1c', '#fff6aa', '#89231c', '#ffae27'],
  ['#fffaf0', '#ff6570', '#af1132', '#fffafa', '#eb2043', '#ea1234', '#fff7dd', '#fff7dd', '#f5384a'],
  ['#bafbe6', '#5587dd', '#412489', '#c7f9ff', '#945add', '#372680', '#17f2c2', '#a6ffc9', '#aa49eb'],
  ['#576398', '#222844', '#100e27', '#fff0c4', '#22244e', '#1d2453', '#ffcb4c', '#fffbd3', '#39347b'],
  ['#ffad84', '#fa415b', '#be103a', '#ffd2a1', '#fa3e4b', '#ff4457', '#17b760', '#bef275', '#fa233a'],
  ['#ffff98', '#ffb50b', '#904607', '#fff595', '#ffda24', '#ffd517', '#ffcf24', '#291b22', '#ffbb03'],
  ['#ffe9bd', '#e99864', '#924529', '#fff0ce', '#ff96d4', '#ee9f64', '#fff3e1', '#ffd7a3', '#bc673c'],
  ['#ffdf41', '#ff4f0b', '#9c102e', '#ffdf6e', '#ed1d0e', '#de1724', '#ff760b', '#f33814', '#ff4011'],
  ['#56e8ff', '#5436bb', '#21145f', '#edbafc', '#8941c1', '#291d78', '#342978', '#ff79fa', '#1593ed'],
  ['#fffddd', '#ffbd21', '#b46003', '#fff29e', '#ffba05', '#ee9112', '#ffcc21', '#fff5a5', '#ffdf3a'],
];
function headwear(look: Look, ph: number) {
  const [, cap, fold, glint, scarf] = Wardrobe.colours[look.colour];
  switch (look.hat) {
    case 0:
      art('M-25 6 Q-41 -26 -66 -14 Q-53 -37 -22 -34 Q6 -38 24 -13 L23 1Z', cap);
      art('M-25 0 Q-27 -18 -44 -24 Q-19 -23 18 -10 L18 -2Z', fold, null);
      line('M-44 -29 Q-22 -37 0 -27', glint, 3.8);
      oval(-63, -13 + sin(ph) * 4, 11, 11, paper, ink, 3);
      art(
        'M-27 -6 Q-22 -13 -12 -13 Q-6 -17 2 -16 Q21 -17 26 -10 Q33 3 23 4 Q15 1 3 3 Q-8 3 -22 12 Q-32 15 -27 -6Z',
        paper,
      );
      line('M-22 5 Q-16 1 -7 0 M8 -3 L21 -4', '#eed8cc', 3);
      break;
    case 1:
      for (const sign of [1, -1]) {
        group(-2, -6, sign * 0.045 * sin(ph), sign, 1);
        const horn = 'M12 0 Q12 -17 27 -25 Q43 -35 40 -50 M29 -26 Q21 -32 23 -44 M38 -35 Q48 -33 54 -42';
        line(horn, ink, 11);
        line(horn, '#e58437', 6);
        line('M27 -27 Q38 -34 38 -45', '#ffd18a', 2);
        end();
      }
      line('M-26 6 Q-9 -24 23 -6', ink, 13);
      line('M-26 6 Q-9 -24 23 -6', cap, 7);
      oval(-24, 10, 12, 15, grad(-4, 22, glint, cap, fold), ink);
      oval(-26, 8, 5, 8, paper);
      hollySprig(0, -8, 0.87);
      break;
    case 2:
      group(-7, -3, -0.12);
      art('M-22 0 L-31 -46 Q-4 -55 25 -48 L23 1Z', grad(-49, 0, '#4e5779', '#1a2451', '#0c1031'));
      line('M-22 -40 L-18 -25', '#7681a7', 4);
      art('M-24 -18 Q-3 -23 24 -18 L25 -3 L-23 1Z', cap, ink, 2.5);
      art('M-38 3 Q-30 -8 30 -7 Q45 -6 35 1 Q-6 -2 -32 11 Q-41 12 -38 3Z', '#29345e');
      hollySprig(-22, -10, 0.82);
      end();
      break;
    case 3:
      group(-3, -2, -0.08);
      art(
        'M-30 8 Q-34 -27 -10 -34 Q21 -42 31 -9 L33 -2 Q-5 -3 -30 8Z',
        grad(-35, 4, '#ba5a2d', '#743221', '#49221d'),
      );
      for (const [x, y] of [
        [-21, -4],
        [-9, -12],
        [7, -9],
        [21, -9],
      ])
        oval(x, y, 3, 2, '#ffb95f', ink, 1.4);
      art(
        'M-30 -9 C-21 -52 23 -41 29 -13 Q23 -19 18 -18 Q17 -9 10 -14 Q7 -22 0 -21 C-10 -22 -6 -1 -16 -10 Q-21 -17 -30 -9Z',
        paper,
        ink,
        2.7,
      );
      hollySprig(0, -34, 1.02);
      end();
      break;
    case 4:
      group(-3, -3, -0.13);
      art(
        'M-26 6 L-35 -32 L-15 -20 L-5 -46 L9 -24 L29 -39 L25 0Z',
        grad(-43, 6, '#fff6a8', '#ffca16', '#ed8314'),
      );
      for (const [x, y] of [
        [-35, -33],
        [-5, -46],
        [29, -39],
      ])
        oval(x, y, 4, 4, '#ffdf5f', ink, 2.2);
      art('M-27 -5 Q-9 -12 26 -9 L26 0 Q-4 -1 -26 7Z', '#fff076', ink, 2.6);
      art('M-10 -15 L-3 -25 L5 -15 L-3 -7Z', cap, ink, 2.3);
      oval(-4, -18, 2, 2, paper);
      end();
      break;
    case 5:
      group(-3, 0, -0.12);
      oval(-10, -42 + 2 * sin(ph), 11, 11, paper, ink);
      art('M-28 -5 Q-30 -35 -11 -37 Q11 -42 25 -11 L23 -2Z', grad(-35, -4, glint, cap, fold));
      line('M-26 -15 L-20 -23 L-12 -17 L-4 -26 L4 -20 L10 -27 L18 -19', paper, 3);
      art('M-29 -9 Q-16 -16 24 -12 Q31 -11 29 0 Q0 -2 -26 8 Q-32 8 -29 -9Z', scarf);
      for (let i = 0; i < 6; i++) lineRib(i * 8 - 22, Math.abs(i - 4) * 1.2 - 8);
      end();
      break;
    case 6:
      group(-4, -2, -0.18);
      art(
        'M-22 6 L-26 -18 C-53 -27 -42 -54 -21 -45 Q-6 -70 12 -48 C35 -60 52 -28 25 -20 L23 3 Z',
        grad(-55, 0, '#fffdf5', '#f7faff', '#91acd9'),
        ink,
        3.7,
      );
      line(
        'M-28 -20 Q-22 -16 -18 -23 M-20 -44 Q-22 -32 -13 -29 M10 -48 Q18 -42 13 -32 M25 -23 Q19 -20 17 -26',
        '#889bcd',
        2.6,
      );
      art('M-25 -8 Q-5 -16 26 -10 L26 1 Q-3 -4 -24 7Z', paper);
      line('M-19 -3 Q-3 -9 21 -6', cap, 3);
      end();
      break;
    case 7:
      group(-4, -2, -0.08);
      art(
        'M-24 4 Q-35 -43 -66 -37 Q-20 -66 23 -6 L19 0Z',
        grad(-45, 7, '#49eb93', '#049259', '#025546'),
      );
      art(
        'M-51 -41 Q-31 -41 -22 -26 L-14 -37 Q-31 -50 -51 -41Z M-21 -20 L-11 -34 L-3 -28 L-11 -17Z',
        cap,
        ink,
        1.7,
      );
      art('M-30 -12 L-21 -17 L-11 -10 L0 -20 L8 -11 L18 -19 L27 -8 L27 1 Q-5 -3 -26 8Z', cap, ink, 3.1);
      line('M-22 -3 Q0 -11 22 -6', glint, 2.8);
      group(-64, -34, sin(ph) * 0.2);
      oval(0, 4, 10, 10, gold, ink, 2.7);
      line('M-6 9 L6 7 M1 8 L1 3', ink, 2.2);
      oval(-3, 0, 2.7, 2.5, paper);
      end();
      end();
      break;
    case 8:
      group(-4, 0, -0.12);
      art(
        'M-31 5 L-19 -15 L-27 -13 L-14 -31 L-19 -30 L-3 -54 L14 -33 L9 -33 L24 -19 L15 -19 L33 -3 Q4 3 -31 5Z',
        grad(-52, 4, '#94ec54', '#00ac67', '#045749'),
        ink,
        3.3,
      );
      line('M-17 -32 Q-12 -25 11 -33 M-20 -13 Q-3 -8 17 -20', '#fff4a1', 2.6);
      for (const [x, y] of [
        [-12, -22],
        [6, -29],
        [14, -10],
        [-20, -5],
        [0, -10],
      ]) {
        oval(x, y, 4.2, 4.2, x === 0 ? cap : x > 0 ? gold : '#ff333e', ink, 1.6);
        oval(x - 1, y - 1, 1.3, 1.3, paper);
      }
      group(-3, -52, 0, 0.62);
      art(starLens, gold, ink, 3.4);
      end();
      end();
      break;
    default:
      extraHat(look.hat, cap, ph);
  }
}
function lineRib(x: number, y: number) {
  group(x, y);
  line('M0 0 L1 5', paper, 2.2);
  end();
}
function eyewear(style: number) {
  if (style >= 7) return extraGlasses(style);
  if (style === 5) {
    line('M-26 -4 L-4 -12 L21 -22', ink, 5);
    art('M-14 -12 Q-3 -21 12 -14 L12 -1 Q7 13 -4 9 Q-16 6 -14 -12Z', '#28254c', night, 3.5);
    line('M-7 -8 L5 3 M4 -9 L-6 3', paper, 2.5);
    oval(-24, 12, 6, 8, null, ink, 5);
    oval(-24, 12, 6, 8, null, gold, 2.8);
    return;
  }
  line('M-24 -6 L-11 -8 M11 -6 L14 -7', night, 4);
  for (const side of [0, 1]) {
    group(side ? 22 : 0, side ? -8 : -5, -0.12, side ? 0.86 : 1, 1);
    if (style === 1) {
      art(
        'M-14 -8 Q0 -12 14 -8 Q13 12 1 12 Q-13 13 -14 -8Z',
        grad(-8, 11, '#494579', '#16223c', '#050e20'),
        night,
        3,
      );
      line('M-9 2 L-2 -6 M-4 6 L6 -5', '#87eafa', 2.5);
    } else if (style === 4) {
      art(
        'M0 13 C-33 -7 -11 -24 0 -11 C10 -26 30 -8 0 13Z',
        grad(-12, 11, '#ff93b1', '#fd2155', '#b91149'),
        ink,
        2.5,
      );
      line('M-10 -6 Q-9 -11 -5 -10', paper, 2.8);
    } else if (style === 6) {
      group(0, 0, 0.12, 0.89);
      art(starLens, gold, night, 3);
      group(0, 0, 0, 0.63);
      art(starLens, '#6d1b80', ink, 2);
      line('M-5 1 L1 -6', paper, 3);
      end();
      end();
    } else {
      oval(0, 0, 13, 13, '#62eeff21', night, 5.7);
      oval(0, 0, 13, 13, null, '#ffbd32', 2.7);
      line('M-9 -3 Q-7 -9 -3 -9', '#95e8ff', 2.6);
    }
    end();
  }
}
function feather(size: number, p: string[], coat: number) {
  group(0, 0, 0, size);
  art('M-5 4 Q-12 -20 -14 -46 C-18 -80 8 -90 14 -65 Q20 -42 4 4Z', p[5]);
  art('M-14 -55 C-15 -81 8 -90 14 -65 L15 -58 Q3 -50 -14 -55', p[6], null);
  art('M-13 -50 Q1 -46 15 -53 L14 -43 Q0 -37 -13 -40', p[7], null);
  art('M-10 -37 Q1 -32 13 -38 Q6 -9 0 0Z', p[8], null);
  if (coat >= 8) extraTail(coat);
  else if (coat === 5) {
    art('M-14 -48 L14 -61 L15 -52 L-13 -39Z M-11 -27 L13 -38 L11 -30 L-9 -20Z', paper, null);
  } else if (coat === 6 || coat === 7) {
    group(0, -61, 0.06, 0.48);
    art(starLens, coat === 6 ? '#6926d6' : '#201248', null);
    end();
    twinkle(1, -32, 6, coat === 6 ? '#86fff8' : gold);
  } else if (coat === 2) {
    oval(0, -61, 10, 14, '#ffbc29', ink, 1.9);
    oval(0, -62, 7, 10, '#16a9cd');
    oval(0, -63, 4.5, 6, night);
  }
  line('M-11 -60 Q-8 -74 0 -74', '#fff3c0', 3);
  end();
}
// All seven feathers turn together. Cache that layer per coat and pose
// while keeping the legs, body, wing, face and scarf independently animated.
const fans = new Map<number, HTMLCanvasElement>();
function drawFan(coat: number, slide: boolean) {
  const key = 2 * coat + Number(slide);
  if (!fans.has(key)) {
    fans.set(
      key,
      sprite(148, 98, () => {
        c.translate(74, 91);
        for (let i = -3; i <= 3; i++) {
          group(0, 0, i * (slide ? 0.125 : 0.308));
          feather((slide ? 0.84 : 1.04) - Math.abs(i) * 0.06, plumes[coat], coat);
          end();
        }
      }),
    );
  }
  c.drawImage(fans.get(key)!, -74, -91, 148, 98);
}
// These layers have fixed paint and moving pivots. Eye direction and
// blinking use three tiny shared drawings, independent of the outfit.
const birdParts: Record<string, () => void> = {};
function paintFoot(col: string) {
  art('M-3 -4 C-1 -10 7 -6 15 -8 C21 -9 22 -3 19 -2 Q30 0 24 6 L0 6 Q-10 5 -3 -4Z', col, ink, 3);
  line('M8 -2 Q13 -2 19 -2', '#c46212', 2.2);
}
function paintEyes(look: number) {
  for (const side of [1, 0]) {
    const ex = side ? 21 : 1,
      ey = side ? -8 : -4;
    group(ex, ey, side ? -0.2 : 0.11);
    if (look) {
      oval(0, 0, side ? 11.6 : 13, side ? 15 : 16, '#fffdf1', ink, 2.8);
      oval(look, 1, 4.2, 6.5, night);
      oval(look + 1, -2, 1.6, 2.1, paper);
    } else line('M-7 -6 L6 1 L-7 7', night, 4);
    end();
  }
}
function paintJaw() {
  art('M0 0 L20 -2 Q9 8 17 19 Q5 23 -2 7Z', '#4e1022', ink, 2.6);
  art('M3 10 Q13 8 18 22 Q17 29 9 21Z', '#ff6885', ink, 2);
  art('M-2 6 Q6 19 15 20 Q8 25 1 20Z', '#ff9e18', ink, 2.1);
}
function paintBeak() {
  art('M-4 -1 C2 -15 23 -15 31 3 C21 -2 11 0 1 7Z', '#ffc226', ink, 3.2);
  line('M4 -6 Q14 -12 22 -5', '#fff39c', 2.3);
  oval(7, -5, 2.4, 1.5, '#8f451b');
}
function paintWattle() {
  art('M-4 -5 Q5 -8 4 6 Q0 12 4 18 Q8 29 -2 31 Q-13 31 -10 21 L-6 6Z', '#ee2232', ink, 2.5);
  line('M-3 1 Q-5 9 -6 14', '#ff8281', 2.1);
}
function leg(ph: number, air: boolean, sliding: boolean, bg: boolean) {
  const dx = sliding ? 46 : (air ? 35 : 32) * sin(ph);
  const dy = sliding ? -5 : air ? -10 - 6 * cos(ph) : -3 - 11 * Math.max(0, cos(ph));
  const col = bg ? '#e6831a' : '#ffbd25';
  const kx = dx * 0.38 - 8,
    ky = sliding ? 14 : 10;
  group(bg ? -7 : 4, -29);
  c.beginPath();
  c.moveTo(1, 0);
  c.lineTo(kx, ky);
  c.lineTo(dx, dy + 23);
  paint(null, ink, 11);
  paint(null, col, 6);
  group(dx, dy + 23, sliding ? -0.85 : -0.78 * sin(ph));
  (birdParts[bg ? 'backFoot' : 'foot'] ??= paintedPart(-10, -13, 42, 24, () => paintFoot(col)))();
  end();
  end();
}
function legs(stride: number, air: boolean, slide: boolean) {
  leg(stride + PI, air, slide, true);
  leg(stride, air, slide, false);
}
// All outfits share the same feet. Only a running stride changes their
// angles. Keep the fixed poses small enough to reuse in a full lobby.
function drawLegs(ph: number, pose: string) {
  if (pose === 'idle' || pose === 'win')
    (birdParts.standing ??= paintedPart(-32, -40, 76, 48, () => legs(0.19, false, false)))();
  else if (pose === 'slide')
    (birdParts.sliding ??= paintedPart(-16, -40, 96, 52, () => legs(0, false, true)))();
  else if (pose === 'jump')
    (birdParts.jumping ??= paintedPart(-64, -48, 132, 56, () => legs(1.3, true, false)))();
  else legs(ph, false, false);
}
function paintBody(coat: number) {
  const p = plumes[coat];
  art(
    'M-48 -11 C-39 -39 -13 -44 14 -36 Q38 -35 46 -9 C56 24 19 45 -18 34 Q-54 24 -48 -11Z',
    grad(-32, 34, p[0], p[1], p[2]),
  );
  art('M-6 16 Q18 26 43 -5 Q43 24 14 31 Q-4 36 -23 27Z', p[4], null);
  line('M16 15 q5 6 10 -1 M28 7 q4 4 8 -2 M12 25 q5 3 8 -1', p[2], 2.2);
}
function paintWing(coat: number) {
  const p = plumes[coat];
  art(
    'M14 5 Q8 -23 -25 -17 Q-51 -14 -59 0 Q-60 6 -46 5 Q-60 17 -45 18 L-34 16 Q-40 24 -30 24 Q-6 25 14 5Z',
    grad(-20, 21, p[0], p[4], p[2]),
  );
  line('M-47 5 L-29 0 M-35 16 L-22 11 M-37 -9 Q-18 -19 -6 -11', p[2], 2.5);
  line('M-34 -11 Q-22 -16 -14 -15', p[3], 2.6);
  if (coat === 5)
    art(
      'M-48 -9 Q-41 4 -38 16 L-29 15 Q-31 0 -40 -13Z M-23 -16 L-13 -16 Q-5 -7 -3 13 L-13 19 Q-12 3 -23 -16Z',
      paper,
      null,
    );
  wingPattern(coat);
}
function paintScarf(colour: number) {
  const scarf = Wardrobe.colours[colour][4];
  art('M3 -10 Q-16 -20 -33 -11 T-77 -15 L-76 5 Q-55 17 -36 7 T4 9Z', scarf, ink, 3);
  art(
    'M-66 -10 L-67 8 L-56 10 L-55 -7Z M-40 -8 L-39 8 L-30 4 L-31 -11Z M-17 -13 L-16 3 L-7 6 L-7 -11Z',
    '#fff1b6',
    null,
  );
  line('M-77 -10 l-7 -3 M-77 -4 l-7 -2 M-77 1 l-8 1', ink, 2.4);
}
function paintHead(look: Look, slide: boolean) {
  const p = plumes[look.coat];
  if (!slide) {
    art(
      'M-21 19 Q-1 30 18 23 Q25 30 18 42 Q-1 48 -25 35 Q-28 25 -21 19Z',
      Wardrobe.colours[look.colour][4],
    );
    art('M-14 24 L-15 37 L-7 40 L-5 27Z M5 28 L4 42 L12 41 L13 27Z', '#fff0b6', null);
  }
  art(
    'M-25 5 C-32 -20 -18 -33 4 -29 Q28 -28 28 1 Q21 29 0 25 L-6 28 L-11 23 Q-16 26 -19 23 L-20 18 Q-30 18 -25 5Z',
    p[1],
  );
  art('M-19 2 Q-22 -26 -4 -25 Q21 -21 19 7 Q9 25 -11 16Z', p[3], null);
}
// Share each fixed piece across outfits, including the animated lobby.
// The cache grows with the number of styles, never the number of combinations.
function byStyle(x: number, y: number, w: number, h: number, draw: (style: number) => void) {
  const pieces: (() => void)[] = [];
  return (style: number) => {
    // A new shelf can show several styles that will only be painted once.
    if (!pieces[style] && game.screen === 'shop') return draw(style);
    pieces[style] ??= paintedPart(x, y, w, h, () => draw(style));
    pieces[style]();
  };
}
const body = byStyle(-57, -47, 115, 94, paintBody);
const wing = byStyle(-65, -24, 86, 55, paintWing);
const scarf = byStyle(-91, -23, 104, 44, paintScarf);
const glasses = byStyle(-50, -44, 122, 84, eyewear);

// Keep one runner's pair. Lobby and podium portraits must not evict it.
let runningLook: { player: number; look: Look; head: () => void; hat: () => void };
export function prepareRunner(player: number) {
  if (runningLook?.player === player) return runningLook;
  const look = Wardrobe.look(player)!;
  runningLook = {
    player,
    look,
    head: paintedPart(-35, -35, 70, 84, () => paintHead(look, false)),
    hat: paintedPart(-90, -104, 172, 142, () => headwear(look, 0)),
  };
  return runningLook;
}
export function turkey(
  x: number,
  y: number,
  scale: number,
  player: number,
  ph: number,
  time: number,
  pose = 'run',
  hurt = 0,
  vy = 0,
) {
  const slide = pose === 'slide',
    air = pose === 'jump',
    idle = pose === 'idle',
    win = pose === 'win',
    ouch = hurt > 0.35 || pose === 'sad';
  const wave = sin(ph),
    bounce = slide ? 0 : air ? 0 : idle || win ? sin(time * 4) * 2 : Math.abs(wave) * 6;
  const racing = game.screen === 'count' || (!idle && game.screen !== 'lobby');
  const runner = racing ? prepareRunner(player) : undefined;
  const look = runningLook?.player === player ? runningLook.look : Wardrobe.look(player)!,
    p = plumes[look.coat];
  group(x, y, 0, scale);
  drawLegs(ph, pose);
  group(0, (slide ? -30 : -65) - bounce, ouch ? -0.21 : air ? -vy * 0.00014 : 0);
  // Wide fan of barred feathers, folded back for sliding.
  group(-18, 3, (slide ? -1.44 : -1.04) + 0.05 * sin(ph * 2));
  drawFan(look.coat, slide);
  end();
  group(0, 0, 0, 1, slide ? 0.6 : 1);
  body(look.coat);
  end();
  // Neck and streamer
  const hx = slide ? 52 : 28 + (air ? 5 : 0),
    hy = slide ? -4 : ouch ? -40 : -51 + 2 * sin(ph * 2);
  group(hx, hy, slide ? 0.14 : ouch ? -0.24 : air ? -0.05 : idle ? -0.09 : 0.035 * wave);
  if (!slide) art('M-15 5 Q-13 30 -32 38 Q-15 60 14 48 L15 3', p[1], ink, 3);
  group(-11, slide ? 9 : 32, slide ? 0.08 : 0.05 + 0.07 * sin(time * 13));
  scarf(look.colour);
  end();
  // The scarf band and head move together. Keep the hat, eyes and jaw live.
  if (runner && !slide) runner.head();
  else paintHead(look, slide);
  group(-4, -18, slide ? -0.2 : sin(ph * 2) * 0.055, 1, slide ? 0.57 : 1);
  if (runner) runner.hat();
  else headwear(look, ph);
  end();
  const blink = (time % 3.8 > 3.68 && !air) || ouch;
  const gaze = blink ? 0 : Math.floor(time * 0.86) % 4 === 2 && !air && !slide ? -5 : 5;
  (birdParts[gaze] ??= paintedPart(-18, -28, 57, 45, () => paintEyes(gaze)))();
  if (look.face && look.face !== 3) glasses(look.face);
  // The lower jaw opens on the back beat.
  group(16, 9, slide ? -0.18 : 0);
  if (!slide && !ouch) {
    group(0, 0, 0, 1, idle ? 0.33 : win ? 0.9 : 0.77 + 0.13 * wave);
    (birdParts.jaw ??= paintedPart(-6, -6, 32, 37, paintJaw))();
    end();
  }
  (birdParts.beak ??= paintedPart(-8, -17, 44, 28, paintBeak))();
  group(-2, 1, slide ? 1.24 : 0.29 + 0.13 * wave, 1, slide ? 0.63 : 1);
  (birdParts.wattle ??= paintedPart(-16, -10, 26, 46, paintWattle))();
  end();
  if (look.face === 3) {
    group(3, 4, -0.09);
    art(
      'M2 3 Q-8 -5 -16 2 Q-25 7 -28 -5 Q-35 11 -19 13 Q-4 15 2 8 Q12 16 25 11 Q35 6 30 -4 Q25 5 17 1 Q8 -6 2 3Z',
      '#432237',
      night,
      2.4,
    );
    line('M-14 4 L-6 3 M9 3 L16 4', '#966055', 2);
    end();
  }
  if (look.face === 9) {
    oval(12, -1, 13, 12, grad(-14, 10, '#ff6974', '#fa173f', '#a5002b'), ink, 2.9);
    oval(8, -6, 4.5, 3.2, paper);
  }
  end();
  end();
  // Front wing
  group(
    -7,
    0,
    slide ? 0.18 : win ? 1.72 : air ? 0.61 + 0.52 * sin(time * 26) : 0.13 + 0.48 * wave,
    1,
    slide ? 0.64 : 1,
  );
  wing(look.coat);
  if (look.coat >= 12) wingStars(look.coat, reduced ? 0 : time);
  end();
  end();
  end();
}
