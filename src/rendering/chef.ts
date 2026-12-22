import {
  group,
  art,
  ink,
  line,
  box,
  end,
  night,
  grad,
  sin,
  paintedPart,
  paper,
  oval,
  gold,
} from './canvas.ts';

function mitten(x: number, y: number, angle: number) {
  group(x, y, angle);
  art('M-18 -12 C-1 -27 24 -24 27 -8 Q31 7 16 12 L-7 17 Q-20 16 -18 -12Z', '#e52137');
  art('M-5 -13 Q2 -27 11 -26 Q19 -25 13 -14 L10 -8', '#f03645', ink, 3);
  line('M19 -9 Q26 -3 20 3', '#ff8666', 3.2);
  box(-24, -14, 12, 32, 4, '#ad1732', ink, 3);
  end();
}
export function carrot(x: number, y: number, angle: number) {
  group(x, y, angle);
  for (let i = -1; i <= 1; i++) {
    group(0, -57, i * 0.62);
    art(
      'M-2 3 C-10 -10 -21 -17 -13 -22 C-17 -34 -3 -44 3 -35 Q14 -36 11 -23 C21 -17 8 -9 2 4Z',
      i ? '#55b536' : '#9ed63b',
      night,
      3.2,
    );
    line('M0 -1 L-3 -23', '#227347', 2.8);
    end();
  }
  art(
    'M-21 -48 C-23 -68 22 -66 21 -47 Q17 -7 5 32 Q0 44 -5 33 Q-18 -13 -21 -48Z',
    grad(-59, 32, '#ffb323', '#ff7412', '#ed5312'),
    ink,
    3.8,
  );
  line('M-13 -45 Q-15 -53 -6 -55 M-12 -38 L-8 -19', '#ffe16d', 4.3);
  line('M19 -45 L6 -43 M-19 -33 L-8 -31 M15 -24 L6 -23 M-6 20 L1 21', '#ce480b', 2.7);
  end();
}
// The two modes share the same moving limbs and coat. Only the expression
// and the carrot depend on the mode.
function paintUniform() {
  return {
    boot: paintedPart(-20, -9, 56, 56, () => {
      box(-12, -4, 26, 45, 12, '#244066', night, 4);
      art('M-11 28 L11 26 Q29 26 29 41 L-11 41 Q-16 39 -11 28Z', '#522b2b', night, 3.5);
      line('M-10 37 L26 37', '#dd9851', 3.6);
    }),
    sleeve: paintedPart(-14, -16, 80, 38, () => box(-10, -12, 71, 30, 15, paper, night, 4)),
    mitt: paintedPart(40, -36, 72, 70, () => {
      mitten(75, 2, 0.14);
    }),
    coat: paintedPart(-100, -54, 170, 112, () => {
      art('M-46 -9 Q-73 -2 -92 -14 Q-86 2 -71 3 L-85 12 Q-61 14 -46 6Z', paper, night, 3);
      art(
        'M-39 -40 Q-56 -22 -51 29 Q-50 47 6 49 C56 52 63 18 48 -10 Q36 -42 18 -46Z',
        grad(-48, 48, '#fffefa', '#fff7df', '#b6cee5'),
        night,
        4,
      );
      line('M25 -20 Q43 0 30 41', '#6b7092', 2);
      for (let i = 0; i < 3; i++) oval(21 + i * 2, -4 + i * 16, 3.5, 3.5, gold, ink, 2);
    }),
    tie: paintedPart(-25, -45, 74, 40, () =>
      art(
        'M-21 -41 Q4 -26 38 -33 L31 -23 L44 -9 Q25 -8 23 -22 Q7 -9 0 -16 L13 -25 Q-13 -26 -21 -41Z',
        '#ee1d2f',
        ink,
        3,
      ),
    ),
    arm: paintedPart(-33, -41, 110, 79, () => {
      art('M6 -16 Q-14 -17 -21 -4 Q-26 20 7 21 L30 16 L27 -11Z', '#fff6e2', night, 4);
      mitten(40, 2, -0.3);
    }),
  };
}
let uniform: ReturnType<typeof paintUniform> | undefined;
const chefs = new Map<boolean, ReturnType<typeof paintChef>>();
function paintChef(kids: boolean) {
  return {
    ...(uniform ??= paintUniform()),
    snack: kids ? paintedPart(-48, -105, 96, 151, () => carrot(0, 0, 0)) : undefined,
    head: paintedPart(-82, -108, 158, 166, () => {
      art('M-38 -10 Q-42 -38 -9 -37 Q24 -41 38 -22 L40 2 Q55 26 34 38 Q2 51 -34 26Z', '#ffae75', ink, 4);
      art('M-41 -15 Q-48 17 -25 14 L-16 -25Z', ink);
      oval(-32, 6, 9, 11, '#ea8357', ink, 2.7);
      // Flour-dusted toque
      group(-4, -21, -0.19);
      art(
        'M-30 4 L-35 -18 C-72 -23 -59 -64 -29 -55 C-21 -76 7 -76 17 -59 C49 -69 68 -30 41 -21 L32 1Z',
        grad(-65, 1, '#fffdf2', '#fff9ec', '#9cb8e0'),
        night,
        4,
      );
      line(
        'M-36 -19 Q-28 -18 -24 -26 M-31 -54 Q-23 -42 -14 -43 M17 -58 Q18 -49 12 -44 M39 -22 Q28 -20 26 -27',
        '#8fa8cd',
        2.8,
      );
      art('M-36 -9 Q-6 -18 35 -11 L35 3 Q3 -5 -34 6Z', '#fff6dd', night, 3);
      end();
      // Eyes, moustache, nose
      oval(32, -6, 9, 12, paper, ink, 2.5);
      oval(12, -5, 12, 13, paper, ink, 2.5);
      oval(36, -5, 3.8, 4.5, night);
      oval(17, -4, 4.5, 5, night);
      line(
        kids ? 'M1 -19 Q9 -27 19 -21 M29 -21 Q34 -25 41 -18' : 'M-2 -20 Q8 -20 22 -12 M31 -12 L42 -22',
        ink,
        6,
      );
      if (kids) art('M1 22 Q18 27 36 20 Q21 48 1 22Z', ink, ink, 2);
      else oval(18, 27, 15, 7, ink);
      oval(19, 30, 9, 3, '#e74c65');
      art(
        'M26 7 Q41 -2 48 9 Q59 15 62 4 Q67 15 54 19 Q41 22 26 13 Q9 24 -9 17 Q-19 11 -13 3 Q-10 15 2 8 Q11 2 26 7Z',
        '#281723',
        night,
        2,
      );
      oval(28, 4, 14, 9.5, '#f56755', ink, 3);
      oval(31, 0.5, 5, 2.4, '#ffb488');
    }),
  };
}

export function prepareChef(kids: boolean) {
  if (!chefs.has(kids)) chefs.set(kids, paintChef(kids));
  return chefs.get(kids)!;
}

export function chef(x: number, y: number, ph: number, catching = false, kids = false) {
  const parts = prepareChef(kids);
  const swing = sin(ph),
    b = Math.abs(swing) * 8;
  group(x, y);
  for (const sign of [-1, 1]) {
    group(0, -46, -sign * 0.98 * swing);
    parts.boot();
    end();
  }
  group(0, -88 - b, catching ? 0.23 : 0.12);
  group(28, -24, -0.41 - 0.32 * swing);
  parts.sleeve();
  if (parts.snack) {
    group(81, -2, 0.77 + 0.28 * swing);
    parts.snack();
    end();
  }
  parts.mitt();
  end();
  parts.coat();
  group(9, -67, 0.05 * sin(ph * 2));
  parts.head();
  end();
  parts.tie();
  group(-30, -17, 0.1 + 0.86 * swing - (catching ? 0.45 : 0));
  parts.arm();
  end();
  end();
  end();
}
