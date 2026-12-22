import { c, useContext, sprite, hollySprig, twinkle } from '../rendering/canvas.ts';
import { turkey } from '../rendering/turkey.ts';

// Reuse small stills from the starting line for live scores and rematches.
const thumbnails = new Map<number, HTMLCanvasElement>();
function rememberTurkey(canvas: HTMLCanvasElement, look: number) {
  if (thumbnails.has(look)) return;
  if (thumbnails.size === 12) thumbnails.delete(thumbnails.keys().next().value!);
  thumbnails.set(
    look,
    sprite(260, 248, () => c.drawImage(canvas, 0, 0, 260, 248), 1),
  );
}

export function finishTurkey(look: number, winner: boolean, featured: boolean) {
  const still = !featured && !winner && thumbnails.get(look);
  const bird = sprite(
    260,
    248,
    () =>
      still
        ? c.drawImage(still, 0, 0)
        : turkey(144, 239, 1.09, look, 0.28, 0.36, winner ? 'win' : 'idle'),
    featured ? 3 : 1,
  );
  bird.setAttribute('aria-hidden', 'true');
  return bird;
}

export function winnerStars() {
  const stars = sprite(460, 360, () => {
    const rays = c.createRadialGradient(230, 222, 6, 230, 222, 212);
    rays.addColorStop(0, '#ffe870c9');
    rays.addColorStop(0.66, '#ffdb8442');
    rays.addColorStop(1, '#fff0ae00');
    c.fillStyle = rays;
    c.save();
    c.translate(230, 222);
    for (let i = 0; i < 21; i++) {
      c.rotate((2 * Math.PI) / 21);
      c.beginPath();
      c.moveTo(-4, 2);
      c.lineTo(-20, -221);
      c.lineTo(10, -221);
      c.lineTo(3, 2);
      c.fill();
    }
    c.restore();
    for (const [x, y, size] of [
      [72, 130, 11],
      [110, 68, 7],
      [158, 86, 13],
      [335, 60, 11],
      [377, 159, 14],
      [413, 207, 7],
      [100, 215, 6],
      [358, 253, 6],
      [73, 264, 13],
      [330, 91, 5],
      [145, 37, 6],
      [391, 115, 5],
      [120, 100, 4],
      [100, 177, 5],
    ])
      twinkle(x, y, size, size > 7 ? '#ffdd53' : '#fffbe4');
  });
  stars.className = 'winnerStars';
  stars.setAttribute('aria-hidden', 'true');
  return stars;
}

export function paintTurkey(
  canvas: HTMLCanvasElement,
  look: number,
  time?: number,
  index = 0,
  scale = 2,
) {
  const previous = c;
  try {
    if (canvas.width !== 260 * scale || canvas.height !== 248 * scale) {
      canvas.width = 260 * scale;
      canvas.height = 248 * scale;
    }
    useContext(canvas.getContext('2d')!);
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.lineCap = c.lineJoin = 'round';
    c.clearRect(0, 0, 260, 248);
    if (time === undefined) turkey(138, 230, 1, look, 0.35, 0.3, 'idle');
    else turkey(150, 242, 1.12, look, time * 1.3 + index * 1.2, time + index * 0.75, 'idle');
  } finally {
    useContext(previous);
  }
}

export function paintThumbnail(
  canvas: HTMLCanvasElement,
  look: number,
  portrait?: { index: number; scale: number; animate: boolean },
) {
  const still = thumbnails.get(look);
  const scale = portrait?.scale ?? 1;
  // Animated portraits get a fresh full-resolution frame on the next cycle.
  // A still lobby needs the full detail immediately, including after a resize.
  if (still && (!portrait || portrait.animate)) {
    canvas.width = 260 * scale;
    canvas.height = 248 * scale;
    canvas.getContext('2d')!.drawImage(still, 0, 0, canvas.width, canvas.height);
  } else {
    paintTurkey(canvas, look, portrait ? 0.3 : undefined, portrait?.index, scale);
    rememberTurkey(canvas, look);
  }
}

export function lights() {
  return sprite(1000, 90, () => {
    const bulbs = ['#ffda36', '#ff5251', '#65efbd', '#ffda36', '#73caff', '#ff6f77'];
    for (const side of [0, 1]) {
      c.save();
      if (side) {
        c.translate(1000, 0);
        c.scale(-1, 1);
      }
      c.beginPath();
      c.moveTo(-36, -32);
      c.quadraticCurveTo(119, 126, 274, -32);
      c.lineWidth = 5;
      c.strokeStyle = '#071532';
      c.stroke();
      c.lineWidth = 1.4;
      c.strokeStyle = '#306667';
      c.stroke();
      for (let j = 1; j < 10; j++) {
        const t = (j + 0.6) / 10;
        c.save();
        c.translate(-36 + 310 * t, -32 + 316 * t * (1 - t));
        c.rotate((0.5 - t) * 0.92);
        const colour = bulbs[(j + side * 2) % bulbs.length];
        const glow = c.createRadialGradient(0, 13, 2, 0, 13, 21);
        glow.addColorStop(0, colour + 'bd');
        glow.addColorStop(1, colour + '00');
        c.fillStyle = glow;
        c.fillRect(-24, -12, 48, 50);
        c.fillStyle = '#091a32';
        c.fillRect(-4, -1, 8, 9);
        c.beginPath();
        c.ellipse(0, 12, 5.1, 7.6, 0, 0, Math.PI * 2);
        c.fillStyle = colour;
        c.fill();
        c.fillStyle = '#fffbd4';
        c.beginPath();
        c.ellipse(-1.6, 10, 1.45, 3, 0.28, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      twinkle(273, 48, 8, '#ffcf44');
      twinkle(254, 67, 3);
      twinkle(286, 25, 3);
      c.restore();
    }
  });
}

export function holly() {
  return sprite(160, 70, () => {
    c.translate(80, 38);
    c.strokeStyle = '#86b7ea';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-72, 4);
    c.quadraticCurveTo(-31, 2, -17, -2);
    c.moveTo(24, -4);
    c.quadraticCurveTo(43, -4, 72, 0);
    c.stroke();
    twinkle(-52, -8, 3, '#ffe483');
    twinkle(41, 6, 4, '#efffff');
    hollySprig(0, 0, 1.28);
  });
}
