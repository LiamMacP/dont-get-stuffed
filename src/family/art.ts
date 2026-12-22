// These drawings use the canvas helpers in the packaged game's classic script.
declare let c: CanvasRenderingContext2D;
declare function sprite(w: number, h: number, draw: () => void): HTMLCanvasElement;
declare function hollySprig(x: number, y: number, scale: number): void;
declare function twinkle(x: number, y: number, size: number, colour?: string): void;
declare function turkey(
  x: number,
  y: number,
  scale: number,
  look: number,
  phase: number,
  time: number,
  pose: 'idle',
): void;

export function paintTurkey(canvas: HTMLCanvasElement, look: number, time?: number, index = 0) {
  const previous = c;
  try {
    if (canvas.width !== 520) {
      canvas.width = 520;
      canvas.height = 496;
    }
    c = canvas.getContext('2d')!;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.lineCap = c.lineJoin = 'round';
    c.clearRect(0, 0, 260, 248);
    if (time === undefined) turkey(138, 230, 1, look, 0.35, 0.3, 'idle');
    else turkey(150, 242, 1.12, look, time * 1.3 + index * 1.2, time + index * 0.75, 'idle');
  } finally {
    c = previous;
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
