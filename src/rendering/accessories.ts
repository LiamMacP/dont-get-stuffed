import {
  group,
  art,
  grad,
  line,
  sin,
  oval,
  paper,
  end,
  ink,
  box,
  gold,
  starLens,
  twinkle,
  night,
  c,
  starPath,
} from './canvas.ts';

// The top two shelves. All pieces use the same joints as the base costume.
export function extraHat(style: number, colour: string, ph: number) {
  group(-5, -2, -0.09);
  switch (style) {
    case 9: // fried egg, slithering over its brim
      art(
        'M-45 1 C-60 -10 -38 -22 -28 -21 C-22 -42 -6 -34 9 -30 Q24 -36 29 -20 C57 -8 42 6 28 2 Q14 -5 7 5 Q-3 14 -11 6 Q-24 -1 -28 9 Q-39 28 -45 1Z',
        grad(-31, 13, '#fffef1', '#fff7cb', '#efa455'),
      );
      line('M-40 -9 Q-36 -16 -28 -15 M22 -14 Q33 -13 35 -7', '#fff', 4);
      group(-5, -22 + sin(ph) * 1.7);
      oval(0, 0, 20, 17, grad(-20, 15, '#fff75d', '#ffb10c', '#eb570d'), '#7a341c', 3);
      oval(-7, -7, 6.5, 4.2, '#fffac7', null, 0, -0.46);
      oval(4, -10, 2, 2, paper);
      end();
      break;
    case 10: // wizard
      art(
        'M-28 -2 Q-21 -17 -29 -33 L-51 -30 Q-28 -71 -9 -55 Q15 -44 27 -3Z',
        grad(-53, 0, '#af74ff', '#503dbc', '#291066'),
      );
      art('M-22 -18 L15 -24 L21 -11 L-23 -5Z', colour, ink, 2.4);
      box(-9, -21, 16, 13, 2, gold, ink, 2);
      art('M-43 6 Q-28 -8 13 -12 Q42 -15 45 -6 Q49 0 20 0 Q7 -1 -36 12 Q-50 13 -43 6Z', '#35257e');
      group(-50, -31, 0.13 * sin(ph), 0.58);
      art(starLens, gold, ink, 4);
      end();
      twinkle(-11, -39, 7, paper);
      twinkle(0, -30, 4, gold);
      twinkle(-26, -48, 4, gold);
      break;
    case 11: // shark with a curved dorsal fin and a mouthful of little teeth
      art('M-20 -25 Q-22 -49 -40 -56 Q-14 -59 -1 -34Z', grad(-54, -25, '#7acedf', '#1651a8'));
      art(
        'M-35 8 Q-47 -33 3 -43 C30 -52 57 -21 45 -10 Q15 -12 -9 0 L-25 14Z',
        grad(-44, 6, '#93f1ff', '#2389cc', '#174387'),
      );
      art(
        'M-32 11 Q-3 -21 48 -16 L43 -8 L38 -1 L32 -10 L26 0 L21 -7 L14 3 L9 -5 L4 5 L-4 0 L-8 10 L-17 6 L-20 17Z',
        paper,
        ink,
        2.6,
      );
      oval(20, -29, 8, 8, paper, ink, 2);
      oval(22, -28, 4, 6, ink);
      oval(23, -30, 1.4, 1.4, paper);
      line('M-20 -24 L-16 -13 M-13 -28 L-9 -17 M-6 -30 L-3 -20 M39 -23 L41 -22', '#123258', 2.8);
      break;
    case 12: // flying saucer
      line('M-26 -1 L-24 -16 M18 -1 L18 -14', night, 6);
      oval(0, -9, 31, 14, '#45308b', ink, 3);
      group(-4, -21, 0, 1, 1 + 0.035 * sin(ph));
      oval(0, -5, 28, 28, grad(-35, 17, '#c1ffff', '#44dcea', '#1c648c'), ink, 3.7);
      line('M-19 -15 Q-13 -29 2 -26', paper, 3.8);
      line('M7 -14 Q12 -22 18 -21', ink, 3);
      oval(18, -21, 4, 4, '#a2ff50', ink, 2);
      oval(0, -3, 16, 14, '#8ef738', ink, 2.6);
      for (const side of [-1, 1]) {
        oval(side * 7, -4, 3, 6, night, null, 0, side * 0.53);
        oval(side * 6, -6, 1, 1, paper);
      }
      end();
      oval(-3, -13, 46, 11, grad(-23, -2, '#fffaff', '#b3b6fa', '#6653cd'), ink, 3.2);
      for (let k = -2; k <= 2; k++)
        oval(
          16 * k - 3,
          -10 - 1.1 * k * k,
          4,
          3.2,
          (k + Math.floor(ph * 2)) % 2 ? gold : '#42ffae',
          ink,
          1.7,
        );
      break;
    case 13: // dragon
      for (const side of [1, -1]) {
        group(0, 0, 0, side, 1);
        art('M19 -21 Q48 -25 52 -46 L48 -5 L36 -11 L33 0 L17 -8Z', '#ec3650');
        line('M23 -16 L44 -31 L37 -17', '#ffad34', 3);
        art('M11 -31 Q26 -36 32 -58 Q38 -43 23 -22Z', grad(-54, -24, paper, gold, '#f16916'));
        end();
      }
      art(
        'M-35 4 Q-32 -36 -10 -41 Q14 -50 31 -21 Q59 -11 42 -3 L13 -3 L-19 9Z',
        grad(-42, 2, '#ff9363', '#ec3940', '#ab1134'),
      );
      art('M-11 -39 L-9 -54 L0 -41 L8 -53 L13 -37Z', gold);
      oval(1, -23, 10, 11, '#fff491', ink, 2.7);
      oval(4, -23, 2.6, 9, night);
      line('M-11 -37 L12 -28 M31 -13 L34 -12', ink, 4);
      art('M15 -4 L20 5 L25 -4 M33 -4 L37 3 L40 -4', paper, ink, 2.2);
      break;
    case 14: // mirrored disco ball
      oval(0, -24, 33, 33, grad(-55, 4, '#fef1ff', '#ff77de', '#724cfc', '#1adcec'), night, 3.8);
      line(
        'M-22 -47 Q-33 -26 -22 -3 M-8 -55 Q-16 -26 -8 6 M8 -55 Q16 -26 8 6 M22 -47 Q33 -26 22 -3 M-27 -41 Q0 -30 27 -41 M-32 -28 Q0 -18 32 -28 M-31 -16 Q0 -6 31 -16',
        '#4a317a',
        1.8,
      );
      art(
        'M-8 -53 L8 -53 L10 -38 L-10 -38Z M-26 -39 L-14 -36 L-14 -25 L-28 -28Z M13 -22 L26 -23 L24 -16 L13 -13Z',
        '#c9faff',
        null,
      );
      art('M-10 -35 L11 -35 L10 -24 L-10 -24Z M-30 -25 L-16 -23 L-15 -14 L-28 -18Z', '#f9ea78', null);
      art('M-38 3 Q-19 -12 35 -9 L38 1 Q14 -4 -35 12Z', grad(-10, 10, '#ffc1ff', '#dd2696', '#60055d'));
      twinkle(24, -42, 11 + 3 * sin(ph), paper);
      twinkle(-23, -18, 8 - 3 * sin(ph), paper);
      twinkle(0, -33, 6, paper);
      break;
  }
  end();
}
export function extraGlasses(style: number) {
  group(8, -5, -0.095);
  switch (style) {
    case 7:
      line('M-24 -2 Q-36 16 -22 26 Q-10 34 -12 15', night, 4.8);
      line('M-24 -2 Q-36 16 -22 26 Q-10 34 -12 15', gold, 2.4);
      oval(-8, 0, 16, 17, '#63d6f555', night, 7.4);
      oval(-8, 0, 16, 17, null, gold, 3.8);
      line('M-18 -4 Q-16 -11 -9 -11', paper, 3.1);
      oval(-24, 4, 4, 4, gold, ink, 2.25);
      break;
    case 8:
      line('M-37 -5 L-20 -2', night, 10);
      line('M-37 -5 L-20 -2', paper, 5);
      box(-26, -15, 58, 29, 5, paper, night, 3.6);
      box(-22, -11, 22, 21, 3, '#ff1b41', night, 1.8);
      box(6, -11, 22, 21, 3, '#0d9bea', night, 1.8);
      line('M-17 1 L-10 -7 M12 1 L19 -7', paper, 2.5);
      break;
    case 9:
      for (const x of [-7, 16]) {
        group(x, 0);
        art('M-8 -8 L-1 -24 L6 -8 Q-1 -13 -8 -8Z M-6 9 L0 21 L6 8Z', '#03e4fa', night, 1.8);
        end();
      }
      oval(-24, 13, 7, 7, '#ff4761', ink, 2);
      break;
    case 10: {
      line('M-18 21 Q-36 26 -36 10 L-39 -24 L-46 -41', night, 11);
      line('M-18 21 Q-36 26 -36 10 L-39 -24 L-46 -41', gold, 6);
      box(-55, -47, 18, 11, 3, '#fc3d45', ink, 3);
      line('M-36 -2 L-21 -2', night, 7);
      const frame =
        'M-23 -15 Q1 -22 28 -17 Q39 -15 32 3 Q29 17 15 11 L5 7 Q-10 21 -23 12 Q-32 5 -23 -15Z';
      art(frame, '#2aacf493', night, 9);
      line(frame, '#35ffc6', 4.2);
      line('M-20 -3 L-14 -10 M12 -5 L17 -11', paper, 3.1);
      break;
    }
    case 11:
      line('M-37 -5 L-21 -5', night, 10);
      art(
        'M-27 -15 Q5 -19 35 -14 L30 6 L12 14 L5 6 L-8 14 L-26 8Z',
        grad(-14, 13, '#13395e', '#332559', '#8818a3'),
        night,
        4,
      );
      line('M-23 -4 L31 -5', '#ff3c94', 8);
      line('M-22 -5 L31 -6', '#feede8', 2.2);
      line('M-18 -11 L-4 -12 M17 -11 L23 -11', '#55f4ff', 2);
      box(-32, -11, 8, 19, 2, '#35fcff', ink, 2.3);
      break;
    case 12:
      for (const s of [-1, 1]) {
        group(4, -2, 0, s, 1);
        art(
          'M-2 4 Q2 -21 39 -25 Q39 -6 30 -2 Q44 12 26 19 L1 7Z',
          grad(-26, 18, '#751fa9', '#ff42c8', '#632cd3'),
          night,
          3.1,
        );
        art('M4 -1 Q17 -12 26 -5 Q20 9 4 3Z', '#91fffa', night, 2.3);
        line('M9 -11 Q19 -18 31 -19 L26 -12 M20 11 L27 13', gold, 2.7);
        oval(30, -9, 2.3, 2.3, paper);
        end();
      }
      group(4, -8, 0, 0.55);
      art(starLens, gold, night, 3);
      end();
      break;
  }
  end();
}
function sprinkleIcing() {
  line('M-6 -63 L-2 -67 M4 -58 L8 -60', '#ff328d', 3.2);
  line('M2 -71 L6 -68 M-6 -56 L-3 -54', '#28c0ff', 3.4);
  line('M0 -62 L3 -65 M8 -53 L9 -49', '#ffce22', 3.2);
}
export function extraTail(coat: number) {
  switch (coat) {
    case 8:
      art('M-14 -57 Q-1 -48 15 -58 L15 -51 Q0 -41 -14 -50Z', '#e5ff98', null);
      for (const x of [-7, 1, 8]) oval(x, x === 1 ? -29 : -40, 2.25, 4.25, ink);
      break;
    case 9:
      art('M-11 -35 Q1 -29 12 -35 L10 -24 Q1 -19 -11 -23Z', '#2d1c21', null);
      line('M-7 -62 L7 -64', '#ffea94', 2.5);
      break;
    case 10:
      art(
        'M-14 -56 Q-10 -54 -9 -51 Q-6 -41 -3 -50 Q1 -56 3 -44 Q7 -35 8 -46 L15 -53 L15 -59Z',
        '#fff3e1',
        null,
      );
      sprinkleIcing();
      break;
    case 11:
      art('M0 -15 Q-18 -43 -8 -60 L-4 -51 Q-4 -67 5 -72 Q2 -58 10 -57 Q17 -38 0 -15Z', '#ffdd29', null);
      art('M0 -23 Q-7 -38 3 -52 L6 -43 L10 -49 Q9 -34 0 -23Z', '#fff4ae', null);
      break;
    case 12:
      art('M6 -73 C-12 -68 -1 -51 10 -59 C-1 -47 -16 -62 -7 -71 Q-1 -76 6 -73Z', '#fff5bf', null);
      twinkle(-5, -45, 5, '#bffdff');
      twinkle(5, -31, 4, '#ff98df');
      break;
    case 13:
      art('M-12 -55 L4 -77 L12 -68 L-8 -35Z', '#fffaaf', null);
      art('M0 -69 L10 -57 L0 -42 L-9 -56Z', '#04afab', '#823315', 2);
      art('M-5 -56 L0 -66 L5 -58 L0 -53Z', '#b4fff8', null);
      twinkle(-1, -34, 6, paper);
      break;
  }
}
export function wingPattern(coat: number) {
  if (coat === 8) for (const x of [-39, -23, -7]) oval(x, -2, 2.5, 5, ink, null, 0, 0.4);
  if (coat === 9)
    art(
      'M-50 -8 Q-36 2 -40 16 L-31 16 Q-26 4 -38 -14Z M-24 -16 Q-13 -7 -18 17 L-7 14 Q-1 0 -12 -14Z',
      '#332436',
      null,
    );
  if (coat === 10 || coat === 12) {
    line('M-42 -3 L-38 -6 M-13 0 L-16 -4', '#7cfcff', 3.7);
    line('M-35 5 L-31 9 M-26 -9 L-22 -6', '#ffea52', 3.5);
    line('M-23 5 L-20 8 M-11 -2 L-6 -4', '#fa2878', 3.2);
  }
  if (coat === 11) art('M-49 8 L-32 -8 L-34 -1 L-9 -6 L-35 11 L-32 4Z', '#ffec71', null);
  if (coat === 6 || coat === 7) wingStars(coat, 0);
}
export function wingStars(coat: number, t: number) {
  c.beginPath();
  for (const [x, y] of wingPoints) starPath(x, y, coat >= 12 ? 5 + 2 * sin(5 * t + x) : 4);
  c.fillStyle = coat === 7 ? gold : coat === 6 ? '#a7ffed' : paper;
  c.fill();
}
const wingPoints = [
  [-35, 1],
  [-10, -4],
  [-21, 11],
];
