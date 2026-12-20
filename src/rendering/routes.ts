import {
  lazySprite,
  group,
  art,
  ink,
  line,
  end,
  box,
  c,
  oval,
  grad,
  hollySprig,
  gold,
  paper,
  TAU,
  starLens,
  twinkle,
  F,
  shadow,
  sin,
  PI,
  mod,
  clamp,
} from './canvas.ts';
import { type Span, type Obstacle } from '../engine/course.ts';
import { Chase } from '../engine/chase.ts';
import { giftBox } from './props.ts';
import { reduced, view, game } from '../session.ts';

// The foreground props have bright ink and snow shadows. The distant
// landmarks use the village's blue shadows and pass behind the fence.
export const RouteArt = (() => {
  // Match the maximum chase buffer scale.
  const prop = (w: number, h: number, draw: () => void) => lazySprite(w, h, draw, 1.4);
  const blue = '#202851',
    mint = '#29b580',
    red = '#e3233d',
    cream = '#fff5dc';
  function ribbon(x: number, y: number, scale = 1) {
    group(x, y, 0, scale);
    for (const sign of [-1, 1]) {
      group(0, 0, 0, sign, 1);
      art('M0 1L18 28L20 18L33 16L8 -1Z', '#b70b31', ink, 2.7);
      art('M0 1Q-32 -25 -32 -5Q-33 16 0 4Z', red, ink, 2.8);
      line('M-25 -6Q-19 -10 -8 -2', '#ff9673', 3);
      end();
    }
    box(-7, -7, 14, 15, 5, '#ff3a39', ink, 3);
    end();
  }
  const pudding = prop(110, 112, () => {
    c.translate(55, 56);
    oval(0, 0, 45, 45, grad(-45, 45, '#f39a46', '#a34429', '#592236'), ink, 4);
    for (const [x, y] of [
      [-31, 4],
      [-17, 24],
      [1, 13],
      [21, 27],
      [30, 4],
      [-5, 35],
    ]) {
      oval(x, y, 5, 6, '#502039');
      oval(x - 1.4, y - 2, 2, 2, '#ffba5d');
    }
    art(
      'M-45 -6Q-42 -46 -3 -46Q35 -50 45 -12Q49 9 36 6C25 6 33 -8 22 -7C11 -7 18 14 5 15C-8 17 -2 -3 -15 -4C-21 -4 -21 9 -34 9Q-46 8 -45 -6Z',
      grad(-28, 12, '#fffdf0', '#ffe7af'),
      ink,
      3.4,
    );
    line('M-34 -12Q-29 -29 -11 -31', '#fff', 6);
    hollySprig(0, -28, 1.23);
  });
  const train = prop(194, 120, () => {
    c.translate(97, 116);
    box(-88, -40, 176, 23, 8, '#d71e34', ink, 4);
    box(-75, -73, 85, 42, 10, grad(-73, -37, '#51ecc8', '#08947d', '#105d65'), ink, 4);
    box(-78, -76, 17, 50, 8, gold, ink, 3);
    box(-49, -91, 19, 21, 4, red, ink, 3);
    box(-56, -103, 34, 13, 4, gold, ink, 3);
    box(3, -91, 72, 60, 5, red, ink, 4);
    box(14, -78, 48, 30, 5, '#8eeaf8', ink, 3);
    line('M22 -57L34 -72M42 -59L51 -70', paper, 4);
    box(-6, -102, 91, 15, 7, '#038265', ink, 4);
    art(
      'M-7 -99Q-8 -111 15 -110L71 -110Q86 -111 86 -100Q74 -96 64 -100Q55 -90 38 -101L8 -98Z',
      paper,
      ink,
      2.3,
    );
    oval(-83, -54, 9, 11, '#ffed8a', ink, 3);
    hollySprig(39, -33, 0.86);
  });
  const wheel = prop(40, 40, () => {
    c.translate(20, 20);
    oval(0, 0, 17, 17, blue, ink, 3);
    oval(0, 0, 12, 12, red, cream, 2);
    line('M-10 0H10M0 -10V10', cream, 2.4);
    oval(0, 0, 4, 4, gold, ink, 2);
  });
  const bell = prop(84, 101, () => {
    c.translate(42, 12);
    oval(0, 72, 10, 11, '#e07522', ink, 3);
    art(
      'M-31 59Q-22 54 -23 29Q-22 4 0 4Q22 4 23 29Q23 51 31 59L37 68Q0 78 -37 68Z',
      grad(3, 71, '#fff588', '#ffb615', '#f48113'),
      ink,
      4,
    );
    line('M-14 33Q-13 20 -6 17', '#fffcdc', 6);
    line('M-31 58Q0 65 31 58 M-25 51Q0 56 25 51', '#974019', 3);
    ribbon(0, 0, 0.83);
  });
  const bells = prop(338, 248, () => {
    c.translate(169, 243);
    for (const sign of [-1, 1]) {
      const x = sign * 154;
      box(x - 6, -220, 12, 216, 5, '#1b7568', ink, 3);
      oval(x, -5, 16, 6, paper);
      oval(x, -221, 10, 10, gold, ink, 3);
    }
    line('M-154 -213 Q0 -154 154 -213', ink, 15);
    line('M-154 -213 Q0 -154 154 -213', mint, 9);
    for (let i = -4; i <= 4; i++) {
      const y = -183 - i * i * 1.72;
      oval(i * 36, y + 4, 5, 6, i % 2 ? red : gold, ink, 2);
    }
  });
  // Use the actual posts from the course. Paint stripes and bows once
  // per size, with a different silhouette for each slide length.
  function hangingArt(
    type: 'arch' | 'baubles',
    top: number,
    height: number,
    paint: (shape: Span) => void,
  ) {
    const area = Chase.routes.find((area) => area.type === type);
    if (!area || !('spans' in area)) throw new Error('Missing hanging obstacle');
    return area.spans.map((shape) => {
      const width = 2 * shape.post + 54;
      const art = prop(width, height, () => {
        c.translate(width / 2, -top);
        paint(shape);
      });
      return () => c.drawImage(art(), -width / 2, top, width, height);
    });
  }
  function peppermint(x: number, y: number) {
    group(x, y);
    oval(0, 0, 19, 19, cream, ink, 3);
    for (let i = 0; i < 6; i++) {
      group(0, 0, (i * TAU) / 6);
      art('M0 0 Q-4 -10 0 -17 Q6 -17 9 -14 Q1 -11 0 0Z', red, null);
      end();
    }
    oval(-6, -8, 5, 2, '#fff9dfaf', null, 0, -0.5);
    end();
  }
  const arches = hangingArt('arch', -239, 245, ({ count, post }) => {
    const width = (2 * post) / count;
    for (let i = 0; i < count; i++) {
      const w = width / 2,
        y = count === 3 && i === 1 ? -178 : -165;
      group(-post + w + i * width, 0);
      const d = 'M' + -w + ' -12 V' + (y + 38) + ' q0 -38 38 -38 H' + (w - 38) + ' q38 0 38 38 V-12';
      line(d, ink, 34);
      line(d, paper, 26);
      c.setLineDash([18, 21]);
      c.lineCap = 'butt';
      line(d, (i + count) % 2 ? red : '#09996b', 26);
      c.setLineDash([]);
      c.lineCap = 'round';
      if (count === 2) {
        hollySprig(0, y - 16, 1.12);
        peppermint(0, y + 33);
      } else {
        ribbon(0, y - 18, count === 1 ? 1.24 : 0.89);
        group(0, y + 36, 0, count === 1 ? 1.12 : 0.93);
        art(starLens, gold, ink, 3);
        end();
      }
      end();
    }
    for (let i = 0; i <= count; i++) {
      const x = -post + i * width;
      box(x - 19, -22, 38, 20, 6, mint, ink, 3.5);
      oval(x, -4, 23, 5, '#e3efff');
      if (i && i < count) peppermint(x, -141);
      else hollySprig(x + (i ? -10 : 10), -148, 0.82);
    }
  });
  // Icing, ribbons, snow caps and reflections are baked once at startup.
  // Only the whole biscuit and the suspended ornaments move during play.
  const gingerbread = prop(148, 158, () => {
    c.translate(74, 151);
    const dough =
      'M-24 -85 C-56 -117 -20 -146 1 -142 C35 -144 53 -109 25 -85 L46 -93 C67 -98 75 -71 56 -62 L32 -52 L48 -27 C64 -4 35 10 21 -5 L0 -27 L-21 -6 C-39 11 -62 -10 -50 -27 L-32 -52 L-54 -62 C-74 -70 -67 -98 -46 -93Z';
    group(0, 3);
    art(dough, '#964620', ink, 5);
    end();
    art(dough, grad(-142, 0, '#ffbe60', '#dc7627', '#ed9638'), ink, 4);
    const icing = '#fff8e7';
    line(
      'M-30 -110 Q-22 -140 8 -136 Q28 -132 32 -114 M-43 -88 Q-39 -79 -50 -79 L-47 -68 M43 -88 Q39 -79 50 -79 L47 -68 M-41 -29 Q-32 -32 -34 -23 Q-24 -28 -25 -16 M41 -29 Q32 -32 34 -23 Q24 -28 25 -16',
      icing,
      4.6,
    );
    for (const sign of [-1, 1]) {
      oval(sign * 13, -112, 4, 6, ink);
      oval(sign * 13 - 1, -114, 1.3, 1.8, icing);
      oval(sign * 22, -103, 6, 3.2, '#ec6440');
    }
    line('M-11 -102 Q1 -87 12 -102', icing, 4.1);
    group(0, -79, -0.1, 0.72);
    art('M0 0 Q-38 -27 -30 0 Q-37 28 0 0 Q36 28 31 0 Q36 -29 0 0Z', '#00b078', ink, 4);
    oval(0, 0, 9, 9, '#67df9e', ink, 3);
    end();
    for (const y of [-60, -43]) {
      oval(0, y, 6, 6, red, ink, 2);
      oval(-2, y - 2, 2.2, 1.8, cream);
    }
  });
  const sleigh = prop(246, 144, () => {
    c.translate(123, 139);
    const rails = 'M-48 -39L-62 -6 M44 -39L53 -6 M-89 -30C-122 -43 -123 -4 -82 -5H89L108 -13';
    line(rails, ink, 13);
    line(rails, gold, 7);
    group(36, -54, 0.13, 0.76);
    giftBox(2, true);
    end();
    group(-27, -53, -0.24, 0.65);
    giftBox(1, true);
    end();
    group(70, -102, 0.37, 0.93);
    line('M0 13V-10 C0 -34 29 -26 24 -9', ink, 15);
    line('M0 13V-10 C0 -34 29 -26 24 -9', paper, 10);
    line('M-4 -1L4 -7 M2 -14L-3 -20 M11 -26L12 -19 M20 -14L29 -15', red, 4);
    end();
    art(
      'M-94 -81Q-76 -75 -68 -57H55Q78 -60 71 -87Q103 -88 98 -65L88 -29Q81 -18 54 -18H-57Q-87 -19 -94 -81Z',
      grad(-80, -15, '#ff6348', '#df1b33', '#8e1033'),
      ink,
      4,
    );
    const trim = 'M-87 -70C-114 -61 -108 -98 -85 -83Q-76 -78 -68 -59H54Q73 -61 73 -84Q97 -98 99 -76';
    line(trim, ink, 13);
    line(trim, gold, 7);
    line('M-65 -31H62', '#ff9147', 4);
    hollySprig(0, -44, 1.3);
  });
  function ornament(fill: string, shade: string) {
    return prop(90, 116, () => {
      c.translate(45, 65);
      oval(0, -46, 8, 11, null, ink, 6);
      oval(0, -46, 8, 11, null, gold, 2.8);
      box(-12, -45, 24, 15, 4, gold, ink, 3);
      oval(0, 0, 39, 41, grad(-40, 41, fill, shade, '#611c57'), ink, 4);
      line('M-37 -6Q0 12 37 -6 M-35 10Q0 28 35 10', gold, 4);
      line('M-28 -13Q-26 -25 -14 -28', '#ffffffce', 6);
      for (let i = -1; i <= 1; i++) twinkle(i * 22, 10 - i * i * 3, 5, '#fff');
      hollySprig(0, -39, 0.78);
    });
  }
  const baubleArt = [
    ornament('#ff9270', '#e81a4f'),
    ornament('#b48cff', '#5e37bd'),
    ornament('#6df8db', '#198481'),
    ornament('#fff386', '#f88912'),
  ];
  // All four garlands and the sign share the same pair of poles.
  // Store just the painted strip across the top of each opening.
  const stripedPole = prop(52, 252, () => {
    c.translate(26, 246);
    line('M0 -8 V-220', ink, 22);
    line('M0 -8 V-220', paper, 15);
    for (let y = -22; y > -216; y -= 27) {
      group(0, y);
      line('M-4 4 L4 -4', red, 7.3);
      end();
    }
    oval(0, -224, 14, 14, gold, ink, 3);
    oval(-4, -229, 5, 4, '#fff6b0');
    oval(0, -5, 23, 6, '#e9faff');
  });
  function poles(x: number) {
    c.drawImage(stripedPole(), -x - 26, -246, 52, 252);
    c.drawImage(stripedPole(), x - 26, -246, 52, 252);
  }
  const garlands = hangingArt('baubles', -246, 74, ({ post, count }) => {
    const d = 'M' + -post + ' -218Q0 -186 ' + post + ' -218';
    line(d, ink, 23);
    line(d, '#096047', 16);
    line(d, '#3caf71', 6);
    const pieces = count + 2;
    for (let j = -pieces; j <= pieces; j++) {
      const x = (j * (post - 20)) / pieces,
        y = -202 - 16 * (x / post) ** 2;
      if (j % 2) hollySprig(x, y, 1);
      else oval(x, y, 6, 7, '#fff5ae', ink, 2);
    }
  });
  const post = lazySprite(314, 176, () => {
    c.translate(157, 257);
    box(-142, -213, 284, 105, 13, '#77312a', ink, 5);
    box(-138, -207, 276, 88, 10, grad(-210, -115, '#179879', '#05645e', '#154759'), gold, 4);
    art(
      'M-144 -211Q-151 -236 -113 -228Q-87 -239 -55 -225Q-24 -239 4 -226Q35 -232 55 -223Q81 -237 108 -226Q151 -232 145 -211Q114 -195 90 -208L1 -206Q-11 -194 -32 -208L-105 -206Q-127 -191 -144 -211Z',
      '#f6feff',
      ink,
      3,
    );
    // The route announcement names the North Pole. A large slide symbol
    // stays legible as the sign rushes past.
    for (const side of [-1, 1]) {
      twinkle(side * 86, -162, 17, gold);
      twinkle(side * 112, -177, 7, cream);
    }
    const slide = 'M-38 -189L0 -173L38 -189M-38 -160L0 -144L38 -160';
    line(slide, '#093d48', 21);
    line(slide, cream, 13);
    hollySprig(0, -212, 1.47);
    ribbon(0, -113, 0.82);
  });
  function draw(o: Obstacle, x: number, t: number, dist: number, scale: number) {
    group(x, F, 0, scale);
    const turn = reduced ? 0 : -dist / 175;
    if (o.type === 'pudding' || o.type === 'gingerbread') {
      const { count, gap, scale: unit } = o.shape;
      for (let i = 0; i < count; i++) {
        group((i - (count - 1) / 2) * gap, 0, 0, unit);
        if (o.type === 'pudding') {
          shadow(0, -1, 55);
          const roll = turn - i * 0.65;
          group(0, -48 + 1.5 * sin(roll * 2), roll);
          c.drawImage(pudding(), -55, -56, 110, 112);
          end();
        } else {
          shadow(0, -1, 65);
          group(0, 0, reduced ? 0 : 0.053 * sin(t * 6 + i * 2));
          c.drawImage(gingerbread(), -74, -151, 148, 158);
          end();
        }
        end();
      }
    } else if (o.type === 'train') {
      shadow(0, -1, 103);
      c.drawImage(train(), -97, -116, 194, 120);
      for (let j = -1; j <= 1; j++) {
        group(j * 54, -18, turn * 2.3);
        c.drawImage(wheel(), -20, -20, 40, 40);
        end();
      }
    } else if (o.type === 'bells') {
      c.drawImage(bells(), -169, -243, 338, 248);
      for (let i = -1; i <= 1; i++) {
        group(96 * i, -177 - i * i * 13, reduced ? 0 : 0.15 * sin(t * 6 + i));
        c.drawImage(bell(), -42, -12, 84, 101);
        end();
      }
    } else if (o.type === 'sleigh') {
      shadow(0, -1, 117);
      c.drawImage(sleigh(), -123, -139, 246, 144);
    } else if (o.type === 'baubles') {
      const { count, post } = o.shape;
      poles(post);
      garlands[count - 1]();
      const gap = count === 1 ? 0 : (2 * (post - 69)) / (count - 1);
      for (let i = 0; i < count; i++) {
        const dx = (i - (count - 1) / 2) * gap;
        const size = count === 1 ? 1.13 : count === 4 ? 0.93 : 1;
        const sway = reduced || view.steady ? 0 : 0.095 * sin(t * 4.3 + i);
        group(dx, -201 - 16 * (dx / post) ** 2, sway, size);
        c.drawImage(baubleArt[(i + count + 1) % 4](), -45, -13, 90, 116);
        end();
      }
    } else if (o.type === 'post') {
      poles(133);
      c.drawImage(post(), -157, -257, 314, 176);
    } else if (o.type === 'arch') arches[o.shape.count - 1]();
    end();
  }
  function pine(x: number, s: number) {
    group(x, 0, 0, s);
    box(-10, -75, 20, 78, 3, '#483053');
    for (let i = 0; i < 3; i++) {
      group(0, -30 - 53 * i, 0, 1 - i * 0.19);
      art(
        'M0 -139 Q-41 -49 -89 -6Q-58 3 -34 -9Q-7 11 23 -3Q50 12 89 -6Q31 -48 0 -139Z',
        grad(-125, 7, '#166675', '#0c365a'),
        blue,
        4,
      );
      art(
        'M0 -139Q-31 -71 -69 -32Q-51 -23 -31 -43Q-11 -26 0 -57Q25 -18 43 -37L64 -32Q24 -99 0 -139Z',
        grad(-120, -29, '#fff2ed', '#81b5ec'),
        blue,
        2.5,
      );
      for (let j = -2; j <= 2; j++)
        oval(j * 23, -19 + 5 * sin(j + i), 4.8, 5.2, j % 2 ? '#ffe8a3' : '#ff7679');
      end();
    }
    end();
  }
  function lamp(x: number) {
    group(x, 0);
    box(-6, -191, 12, 190, 3, '#2b3560', blue, 3);
    const g = c.createRadialGradient(0, -196, 6, 0, -196, 76);
    g.addColorStop(0, '#fff6a5b0');
    g.addColorStop(1, '#ffc25200');
    oval(0, -196, 76, 76, g);
    art('M-24 -218L24 -218L15 -166L-15 -166Z', grad(-212, -168, '#fffacc', '#ffbb41'), blue, 5);
    line('M0 -219V-166', blue, 3);
    art('M-35 -217Q0 -279 35 -217Z', '#d8edff', blue, 4);
    ribbon(0, -146, 0.8);
    end();
  }
  function house(x: number, s: number) {
    group(x, -9, 0, s);
    box(36, -205, 29, 75, 4, '#865167', blue, 3);
    box(-75, -135, 150, 132, 5, '#a34f42', blue, 4);
    art('M-96 -122L0 -216L96 -122Z', '#874668', blue, 4);
    line('M-97 -124L0 -215L97 -124', '#f2f5ff', 18);
    for (let i = -3; i <= 3; i++) oval(i * 24, -127, 6, 10, i % 2 ? '#ff8d88' : '#ffeb9a', blue, 2);
    for (let i = -1; i <= 1; i++) box(i * 44 - 13, -95, 26, 38, 5, '#ffda84', blue, 4);
    group(0, -160, 0, 0.9);
    art(starLens, gold, blue, 3);
    end();
    end();
  }
  function sweet(x: number, h: number, colour: string, lean: number) {
    group(x, -6, lean);
    line('M0 0V-156', '#accce9', 12);
    group(0, -h, 0, 1.08);
    oval(0, 0, 52, 52, '#fff5ed', blue, 4);
    for (let i = 0; i < 6; i++) {
      group(0, 0, (i * TAU) / 6);
      art('M0 0Q7 -42 32 -38Q45 -26 48 -12Q19 -29 0 0Z', colour, null);
      end();
    }
    line('M-38 -18Q-29 -38 -10 -40', '#fff', 4);
    end();
    end();
  }
  function bakery(x: number, s: number) {
    group(x, 0, 0, s);
    box(-72, -141, 144, 144, 6, '#a55234', blue, 4);
    art('M-97 -130L0 -239L97 -130Z', '#bf6c41', blue, 4);
    line('M-96 -132L0 -235L95 -132', '#fff3e8', 19);
    line('M-74 -132 Q-56 -99 -38 -132 Q-19 -99 0 -132 Q19 -99 38 -132 Q56 -99 74 -132', '#fff7e2', 7);
    for (let i = 0; i < 6; i++) {
      group(0, -165, (i * PI) / 3);
      line('M0 0V-17', cream, 5);
      end();
    }
    box(-23, -83, 46, 90, 18, '#245665', cream, 6);
    for (const side of [-1, 1]) {
      box(side * 49 - 13, -87, 26, 43, 8, '#ffc95e', cream, 5);
      for (let i = 0; i < 3; i++)
        oval(side * (21 + i * 27), -184 + i * 29, 9, 9, [red, '#4bd49b', gold][i], blue, 2);
    }
    end();
  }
  function mail(x: number, s: number) {
    group(x, 0, 0, s);
    box(-13, -133, 26, 140, 4, '#be273d', blue, 3);
    for (let j = 0; j < 4; j++) {
      group(0, -15 - j * 30);
      line('M-7 4 L7 -5', cream, 9);
      end();
    }
    box(-53, -170, 112, 76, 18, '#a72d44', blue, 4);
    box(-59, -171, 56, 78, 16, '#e44646', blue, 3);
    box(-50, -145, 38, 8, 4, blue);
    line('M29 -134V-207', blue, 8);
    box(27, -212, 40, 23, 3, gold, blue, 3);
    line('M-50 -168 Q-32 -180 -6 -168 T47 -168', '#fff7ee', 13);
    box(8, -145, 36, 27, 3, cream, blue, 2);
    line('M10 -141L26 -129L43 -141', blue, 2.8);
    end();
  }
  function skis(x: number) {
    group(x, -19, 0.17);
    for (const side of [-1, 1]) {
      group(0, 0, side * 0.31);
      line('M0 0V-183Q0 -209 17 -208', blue, 26);
      line('M0 0V-183Q0 -209 17 -208', side === 1 ? '#dc414e' : '#338eac', 17);
      line('M-6 -143H6M-6 -158H6', cream, 6);
      end();
    }
    ribbon(0, -72, 1.28);
    end();
  }
  // These distant decorations never exceed 82% of their design size.
  const landmark = (w: number, h: number, draw: () => void) => lazySprite(w, h, draw, 1);
  const scenery = [
    landmark(370, 275, () => {
      c.translate(186, 273);
      pine(-108, 0.69);
      pine(92, 0.8);
      pine(-24, 1.06);
    }),
    landmark(382, 275, () => {
      c.translate(191, 271);
      lamp(-115);
      lamp(115);
      line('M-115 -157Q0 -73 115 -157', blue, 5);
      for (let i = -3; i <= 3; i++)
        oval(29 * i, -111 - i * i * 2.6, 6, 9, i % 2 ? '#ffac65' : '#fff3ba', blue, 2);
      oval(-7, -46, 42, 45, '#b3daff', blue, 3);
      oval(-6, -109, 32, 31, '#e5f3ff', blue, 3);
      box(-36, -150, 60, 16, 7, '#204566', blue, 3);
      box(-28, -177, 44, 33, 6, '#204566', blue, 3);
      oval(0, -114, 3, 4, blue);
      oval(16, -114, 3, 4, blue);
      art('M5 -105L41 -102L4 -96Z', '#ff9034', blue, 2);
      box(-39, -89, 69, 15, 6, '#f35b58', blue, 3);
    }),
    landmark(380, 254, () => {
      c.translate(190, 252);
      house(96, 0.82);
      house(-69, 1.02);
    }),
    landmark(370, 281, () => {
      c.translate(185, 278);
      sweet(-81, 145, '#ce4062', -0.15);
      sweet(72, 151, '#18a48c', 0.21);
      sweet(-7, 202, '#d32c50', 0.08);
    }),
    landmark(401, 269, () => {
      c.translate(200, 265);
      bakery(-98, 0.76);
      bakery(64, 1);
      sweet(-34, 96, '#f05780', -0.12);
    }),
    landmark(382, 284, () => {
      // Tree decorations keep the playable bauble row easy to pick out.
      c.translate(191, 278);
      pine(-119, 0.79);
      pine(103, 0.88);
      pine(-5, 1.1);
      group(-5, -244, 0, 1.12);
      art(starLens, gold, blue, 3);
      end();
      for (const [x, y, k] of [
        [-21, -173, 0],
        [24, -128, 3],
        [-48, -97, 1],
        [51, -80, 2],
        [-109, -124, 3],
        [111, -136, 0],
      ]) {
        group(x, y, 0, 0.41);
        c.drawImage(baubleArt[k](), -45, -13, 90, 116);
        end();
      }
    }),
    landmark(390, 268, () => {
      c.translate(195, 264);
      house(96, 0.89);
      pine(-102, 1.03);
      skis(-27);
    }),
    landmark(375, 284, () => {
      c.translate(187, 280);
      pine(-89, 0.99);
      mail(53, 1.13);
      mail(-44, 0.73);
    }),
  ];
  // Alternate groups with quieter gaps and smaller landmarks further back.
  const depths = [1, 0.68, 0.86, 0.72, 1.05, 0.65],
    spacing = [0, -33, 85, 0, 35, -55];
  function district(scroll: number, width: number) {
    if (!game.run || game.run.practice) return;
    const step = 558,
      pan = scroll * 0.165,
      phase = mod(pan, step);
    const age = game.run.time - game.run.entered;
    const fade = view.steady
      ? 1
      : game.run.fork
        ? game.run.fork.time - game.run.time
        : game.run.entered
          ? age
          : 1;
    let index = Math.floor(pan / step);
    for (let x = 90 - phase; x < width + 233; x += step, index++) {
      const j = index % depths.length,
        depth = depths[j];
      const art = scenery[j === 1 || j === 5 ? 0 : game.run.route]();
      const w = art.width * 0.78 * depth,
        h = art.height * 0.78 * depth;
      c.globalAlpha = (0.48 + 0.38 * depth) * clamp(fade / 0.66, 0, 1);
      c.drawImage(art, x + spacing[j] - w / 2, 529 - h, w, h);
    }
    c.globalAlpha = 1;
  }
  return { draw, district };
})();
