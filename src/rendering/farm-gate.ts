// The horizon and both gate leaves share the same threshold. The bird can pass
// behind the doors before they swing back and leave the chef on the snow.
import {
  art,
  box,
  c,
  end,
  grad,
  group,
  hollySprig,
  ink,
  lazySprite,
  line,
  night,
  oval,
  paint,
  shadow,
  sin,
  textAt,
  twinkle,
} from './canvas.ts';

function light(x: number, y: number, r: number, colour: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, colour.slice(0, 7) + '00');
  oval(x, y, r, r, g);
}
function rivet(x: number, y: number) {
  oval(x, y, 5.6, 5.6, '#824435', night, 2);
  oval(x - 1, y - 2, 3.8, 3.6, '#ffdc82');
}
function pillar() {
  box(-239, -356, 51, 365, 8, grad(-340, 10, '#b05a27', '#86401e', '#6a3128'), ink, 6);
  box(-236, -348, 27, 345, 4, grad(-305, -13, '#ef9f41', '#d06a2e', '#975027'));
  box(-198, -334, 8, 329, 4, '#ffb82e');
  line(
    'M-225 -277 Q-220 -236 -227 -190 M-218 -252 Q-216 -236 -220 -224 M-229 -56 Q-224 -81 -228 -99',
    '#a5582b',
    3,
  );
  for (const y of [-286, -62]) {
    box(-244, y, 60, 27, 5, '#314265', night, 4);
    box(-241, y + 2, 54, 5, 3, '#a3b7d0');
    rivet(-217, y + 14);
  }
  box(-251, -386, 77, 32, 6, '#d8752d', ink, 5);
  art(
    'M-258 -381 Q-269 -400 -244 -405 Q-226 -426 -202 -410 Q-161 -411 -166 -381 C-177 -360 -183 -375 -196 -376 Q-212 -360 -235 -375 Q-251 -364 -258 -381Z',
    grad(-416, -372, '#ffffff', '#fff8e6', '#abcafa'),
    '#23335a',
    4,
  );
  art(
    'M-264 10 Q-259 -11 -240 -7 Q-233 -32 -208 -19 Q-193 -19 -184 -6 Q-162 -7 -158 11 Q-213 24 -264 10Z',
    grad(-20, 13, '#fffcde', '#e8f4ff', '#a4ceff'),
    '#799ed0',
    2.2,
  );
}
function roof() {
  for (const s of [1, -1]) {
    group(0, 0, 0, s, 1);
    pillar();
    art('M-188 -244 L-188 -314 L-107 -329Z', '#87401f', ink, 5);
    line('M-181 -264 L-143 -307', '#ffa334', 5);
    end();
  }
  art(
    'M-212 -373 Q0 -454 212 -373 L212 -294 Q0 -351 -212 -294Z',
    grad(-424, -291, '#f3a339', '#a64624', '#76312a'),
    ink,
    6,
  );
  art(
    'M-190 -366 Q0 -433 190 -366 L190 -306 Q0 -354 -190 -306Z',
    grad(-400, -322, '#17805f', '#0c523e', '#093e39'),
    ink,
    5,
  );
  line('M-179 -357 Q0 -421 179 -357 L179 -319 Q0 -363 -179 -319Z', '#ffbf53', 3);
  art(
    'M-237 -380 Q-239 -395 -208 -400 Q-156 -426 -118 -423 Q-76 -442 -45 -433 Q-15 -450 21 -437 Q47 -446 75 -430 Q125 -438 148 -417 Q190 -419 226 -394 Q248 -386 230 -369 Q211 -358 190 -372 Q162 -361 154 -387 Q123 -381 116 -395 Q101 -375 87 -397 Q48 -390 35 -405 Q12 -395 -18 -403 Q-24 -386 -39 -403 Q-75 -394 -101 -396 Q-122 -382 -154 -384 Q-155 -358 -168 -378 Q-207 -350 -237 -380Z',
    grad(-443, -361, '#fffcdf', '#fffdfa', '#a2cdef'),
    '#233453',
    4.5,
  );
  line(
    'M-221 -382 Q-171 -407 -123 -408 M-103 -412 Q-36 -433 42 -420 M76 -414 Q162 -413 212 -385',
    '#fff',
    6,
  );
  const letters = 'FREE RANGE';
  for (let i = 0; i < letters.length; i++) {
    const x = (i - 4.5) * 31;
    group(x, -366 + x * x * 0.00082, x * 0.00164);
    textAt(letters[i], 0, 2, 45, '#ffe286', '#45212b', 5);
    end();
  }
  for (const s of [-1, 1]) {
    group(0, 0, 0, s, 1);
    line('M-214 -328 Q-146 -220 0 -315', '#193729', 12);
    for (let i = 0; i < 26; i++) {
      const k = i / 25;
      const x = -214 + 136 * k + 78 * k * k,
        y = -328 + 216 * k - 203 * k * k;
      group(x, y, 0.9 - 1.67 * k);
      for (const j of [1, -1]) {
        group(0, 0, 0, 1, j);
        art('M0 0L-9 -12L2 -9L-3 -19L15 -7L15 0Z', i % 2 ? '#178751' : '#116346', '#083e3d', 1.5);
        end();
      }
      end();
      if (i % 4 === 1) {
        light(x, y + 10, 25, '#ffb114db');
        oval(x, y + 10, 5.2, 6, '#fffbd6', '#ffad21', 1.8);
      }
    }
    hollySprig(-210, -342, 1.26);
    end();
  }
  group(0, -310);
  for (const s of [1, -1]) {
    group(0, 0, 0, s, 1);
    art('M0 1L17 42L22 30L39 30L9 -3Z', '#dc1231', ink, 3);
    art('M0 -3Q-41 -38 -42 -4Q-45 25 0 4Z', '#ed1934', ink, 4);
    line('M-33 -9 Q-32 -18 -13 -9', '#ff9269', 5);
    end();
  }
  box(-11, -12, 22, 24, 7, '#ff4825', ink, 3);
  end();
  for (const s of [-1, 1]) {
    const x = 214 * s;
    light(x, -225, 63, '#ffb41ac9');
    box(x - 18, -255, 36, 52, 6, grad(-256, -205, '#ffd327', '#fff9ae', '#ff9417'), night, 4);
    box(x - 4, -253, 8, 49, 2, '#fffed4');
    box(x - 22, -211, 44, 11, 5, '#463454', night, 4);
    group(x, -256);
    art('M-27 3 L0 -21 L27 3Z', '#ec4930', ink, 4);
    oval(0, -21, 6, 6, '#febc3f', ink, 3);
    end();
  }
}

// The sign, garlands and pillars never move. Keep the two pulsing lamps
// separate, and don't bake fallback lettering into the shared bitmap.
const roofArt = lazySprite(
  560,
  472,
  () => {
    c.translate(280, 448);
    roof();
  },
  1.5,
);

function leaf(angle: number, sign: number) {
  group(188 * sign, -1, 0, -sign, 1);
  const depth = 0.00112 * sin(angle);
  const width = Math.cos(angle);
  const point = (u: number, v: number): [number, number] => {
    const z = 1 / (1 - depth * u);
    return [u * width * z, -86 + (v + 86) * z];
  };
  const board = (
    x: number,
    y: number,
    w: number,
    h: number,
    col: string | CanvasGradient,
    edge = ink,
    stroke = 3,
  ) => {
    c.beginPath();
    c.moveTo(...point(x, y));
    c.lineTo(...point(x + w, y));
    c.lineTo(...point(x + w, y + h));
    c.lineTo(...point(x, y + h));
    c.closePath();
    paint(col, edge, stroke);
  };
  const rail = (x1: number, y1: number, x2: number, y2: number, width: number, clr: string) => {
    const a = point(x1, y1),
      b = point(x2, y2);
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    paint(null, clr, width);
  };
  if (Math.abs(width) < 0.055) {
    rail(0, -169, 0, 0, 14, ink);
    rail(0, -169, 0, 0, 8, '#da702d');
    end();
    return;
  }
  board(0, -158, 188, 155, '#743825', ink, 5);
  const planks = ['#ff613c', '#fb7950'].map((top) => grad(-171, -6, top, '#c52c21', '#8b1d24'));
  for (let i = 0; i < 7; i++) {
    const x = i * 26.9,
      top = -159 - 12 * sin(i * 0.49);
    board(x, top, 26.9, -top - 4, planks[i % 2], '#661729', 2.8);
    rail(x + 5, top + 6, x + 5, -9, 2, '#ff8550');
  }
  for (const [y1, y2] of [
    [-145, -21],
    [-21, -145],
  ]) {
    rail(13, y1, 175, y2, 23, '#5f1d20');
    rail(13, y1, 175, y2, 16, '#ffcd6a');
    rail(13, y1 - 4, 175, y2 - 4, 5, '#fff1ba');
  }
  for (const y of [-166, -26]) {
    board(0, y, 188, 23, '#f59842', ink, 4);
    rail(4, y + 5, 184, y + 5, 4, '#ffdf8e');
    board(-5, y + 3, 57, 17, '#273351', night, 3);
    for (const x of [6, 37]) {
      const [a, b] = point(x, y + 11);
      rivet(a, b);
    }
  }
  board(168, -164, 19, 159, '#cc4f24', ink, 3.5);
  rail(5, -167, 183, -167, 14, '#a9cdf0');
  rail(4, -172, 184, -172, 11, '#fffbe9');
  end();
}
export function entrance(
  field: HTMLImageElement,
  x: number,
  y: number,
  scale: number,
  open: number,
  t: number,
  behind: boolean,
) {
  if (!c.globalAlpha) return;
  group(x, y, 0, scale);
  if (behind) {
    shadow(2, 11, 361, 28, 0.36);
    c.save();
    c.beginPath();
    c.rect(-196, -365, 392, 367);
    c.clip();
    c.fillStyle = grad(-350, 0, '#327ad6', '#ffcc6b', '#7bc363');
    c.fillRect(-200, -365, 400, 369);
    if (field.complete && field.naturalWidth)
      c.drawImage(
        field,
        field.naturalWidth * 0.588,
        field.naturalHeight * 0.166,
        field.naturalWidth * 0.357,
        field.naturalHeight * 0.79,
        -196,
        -354,
        392,
        363,
      );
    light(-10, -222, 158, '#ffdf636e');
    c.restore();
    const lightPath = grad(-5, 116, '#fff2a4d0', '#ffde8538', '#ffdc7400');
    art('M-191 0 L193 0 L222 118 L-452 118Z', lightPath, null);
    // During the fade the individual translucent strokes overlap.
    if (c.globalAlpha < 1 || document.fonts.status === 'loading') roof();
    else c.drawImage(roofArt(), -280, -448, 560, 472);
    const glow = 33 + 3 * sin(t * 4);
    light(-214, -225, glow, '#ffed6680');
    light(214, -225, glow, '#ffed6680');
    if (open > 0.15)
      for (let i = 0; i < 10; i++) {
        const k = (i * 0.31 + t * 0.3) % 1;
        twinkle(-163 + ((i * 97) % 326), -23 - 234 * k, 4 + 3 * sin(k * 3.14), '#fffbd9');
      }
  } else {
    for (const s of [-1, 1]) leaf(open * 2.08, s);
  }
  end();
}
