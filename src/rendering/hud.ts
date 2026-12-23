import {
  c,
  textAt,
  paper,
  night,
  sin,
  PI,
  clamp,
  group,
  end,
  gold,
  timeLabel,
  W,
  useContext,
  line,
  oval,
} from './canvas.ts';
import { ESCAPE_METRES } from '../engine/course.ts';
import { type RunStats, Chase } from '../engine/chase.ts';
import { reduced, view, game, timing } from '../session.ts';
import { heart, powerBadge, starCookie } from './props.ts';
import { scene, $ } from '../ui/dom.ts';

function countingDown(r: RunStats) {
  return r.goal === 'escape' && r.metres >= ESCAPE_METRES - 150;
}
function escapeLabel(r: RunStats) {
  if (!countingDown(r)) return timeLabel(r.time) + '  ·  5 km goal';
  return r.metres >= ESCAPE_METRES ? 'Gate reached!' : ESCAPE_METRES - r.metres + ' m to gate';
}

function createHud(layer: HTMLCanvasElement, scores: HTMLCanvasElement) {
  // Bound both measurements to their last value. The font can change
  // when the browser finishes loading it or the device rotates.
  function labelWidth() {
    let text: string,
      font: string | null,
      width = 0;
    document.fonts.addEventListener('loadingdone', () => {
      font = null;
    });
    return (value: string) => {
      if (text !== value || font !== c.font) {
        text = value;
        font = c.font;
        width = c.measureText(value).width;
      }
      return width;
    };
  }
  const nameWidth = labelWidth(),
    totalWidth = labelWidth();
  function drawName(
    str: string,
    x: number,
    y: number,
    size: number,
    max: number,
    align: CanvasTextAlign = 'left',
  ) {
    c.font = '400 ' + size + 'px Lilita,sans-serif';
    const scaled = Math.min(size, (size * max) / (nameWidth(str) + 1));
    textAt(str, x, y, scaled, paper, night, 5, align);
  }
  function meter(r: RunStats) {
    const sinceHeal = r.time - r.healedAt;
    for (let i = 0; i < Chase.HP; i++) {
      const pulse =
        i === r.hp - 1 && !reduced && sinceHeal < 0.62 ? 0.46 * sin((sinceHeal * PI) / 0.62) : 0;
      heart(21 + i * 47, 73, i < r.hp, 1.02 + pulse);
    }
    if (sinceHeal < 1.65) {
      c.globalAlpha = clamp((1.65 - sinceHeal) * 3, 0, 1);
      textAt('+1 HEART!', 159, 74, 35, '#92ffcf', night, 6, 'left');
      c.globalAlpha = 1;
    } else {
      if (r.shield) powerBadge('shield', 184, 73, 56);
      if (powerSeconds > 0 && r.power) {
        const x = r.shield ? 242 : 184;
        powerBadge(r.power, x, 73, 56);
        textAt(powerSeconds + 's', x + 28, 73, 29, paper, night, 5, 'left');
      }
    }
  }
  function phoneHud(r: RunStats, top: number, keepPlayer: boolean) {
    group(0, view.topInset + 36);
    if (!keepPlayer) {
      group(56, 0, 0, 1.95);
      drawName(game.nickname, 0, 22, 42, 413);
      meter(r);
      end();
    }
    const pace = (Math.floor(r.pace * 10) / 10).toFixed(1) + '×';
    textAt(
      r.goal === 'escape' ? escapeLabel(r) : pace + '  ·  ' + timeLabel(r.time),
      56,
      top + 99,
      56,
      r.pace >= 2 ? '#ffe479' : '#89f6d0',
      night,
      8,
      'left',
      'Nunito',
    );
    const total = '× ' + r.cookies;
    textAt(total, 1383, top + 99, 56, paper, night, 8, 'right', 'Nunito');
    starCookie(1320 - totalWidth(total), top + 96, timing.clock, 1.35);
    if (best)
      textAt(
        r.score > best ? 'New record!' : 'Best  ' + best + ' pts',
        720,
        top + 190,
        47,
        paper,
        night,
        8,
        'center',
        'Nunito',
      );
    end();
  }
  // Near top speed the distance changes about 30 times a second. Only
  // redraw the shallow strip with the distance and points at that rate.
  const hudContext = layer.getContext('2d')!,
    scoreContext = scores.getContext('2d')!;
  function fitStrip(ctx: CanvasRenderingContext2D, top: number, height: number) {
    const canvas = ctx.canvas;
    const scale = scene.height / view.height;
    const offset = Math.floor(top * scale);
    const rows = Math.ceil((top + height) * scale) - offset;
    if (canvas.width !== scene.width) canvas.width = scene.width;
    if (canvas.height !== rows) canvas.height = rows;
    canvas.style.top = (100 * offset) / scene.height + '%';
    canvas.style.height = (100 * rows) / scene.height + '%';
    ctx.setTransform(scene.width / W, 0, 0, scale, 0, -offset);
    ctx.lineCap = ctx.lineJoin = 'round';
  }
  function drawScore(r: RunStats, phoneY: number, tall: boolean, sy: number) {
    useContext(scoreContext);
    c.clearRect(0, 0, W + 1, view.height);
    if (view.phoneZoom > 1) {
      textAt(r.metres + ' m', 55, phoneY, 112, paper, night, 11, 'left');
      textAt(r.score + ' pts', 1385, phoneY, 96, gold, night, 10, 'right');
      return;
    }
    group(720, sy + (tall ? 77 : 60), 0, tall ? 1.26 : 1);
    textAt(r.metres + ' m', 0, 0, 61, paper, night, 8);
    end();
    group(view.phoneWide ? view.scoreEdge : 1174, sy + 49, 0, tall ? 1.18 : 1);
    textAt(r.score + ' pts', 0, 0, 40, gold, night, 5, 'right');
    end();
  }
  let hudDirty = true;
  function invalidate() {
    hudDirty = true;
  }
  document.fonts.addEventListener('loadingdone', invalidate);
  let playerName: string,
    points: number,
    cookies: number,
    record: boolean,
    goal: RunStats['goal'],
    best: number,
    hp: number,
    shield: boolean,
    power: RunStats['power'],
    powerSeconds: number,
    second: number,
    pace: number,
    healing: boolean;
  function draw(r: RunStats, target = game.bestToBeat) {
    const seconds = Math.floor(r.time),
      speed = Math.floor(r.pace * 10);
    const left = Math.max(0, Math.ceil((r.powerEndTick - r.ticks) * Chase.STEP));
    const pulse = r.time - r.healedAt < 1.65;
    const samePlayer =
      !hudDirty &&
      !healing &&
      !pulse &&
      playerName === game.nickname &&
      hp === r.hp &&
      shield === r.shield &&
      power === r.power &&
      left === powerSeconds;
    const isRecord = target > 0 && r.score > target;
    const sameScore = !hudDirty && points === r.score && cookies === r.cookies;
    const sameDetails =
      samePlayer &&
      goal === r.goal &&
      best === target &&
      second === seconds &&
      pace === speed &&
      cookies === r.cookies &&
      record === isRecord &&
      (!countingDown(r) || sameScore);
    if (sameDetails && sameScore) return;
    const tallPhone = view.phoneZoom > 1 && view.height > 2300;
    const phoneTop = tallPhone ? 339 : 269;
    const tall = view.height >= 1200;
    const sy = tall ? Math.min(138, view.padY * 0.23 + 12) : 0;
    const y = view.topInset + 36 + phoneTop;
    if (hudDirty) {
      const size = view.phoneZoom > 1 ? view.topInset + (tallPhone ? 610 : 540) : tall ? 340 : 176;
      fitStrip(hudContext, 0, size);
      if (view.phoneZoom > 1) fitStrip(scoreContext, y - 80, 160);
      else fitStrip(scoreContext, sy, tall ? 140 : 112);
      hudDirty = false;
    }
    playerName = game.nickname;
    points = r.score;
    cookies = r.cookies;
    record = isRecord;
    goal = r.goal;
    best = target;
    hp = r.hp;
    shield = r.shield;
    power = r.power;
    powerSeconds = left;
    second = seconds;
    pace = speed;
    healing = pulse;
    // Only tall phones leave a gap at y=270 between the hearts and the score.
    const keepPlayer = tallPhone && samePlayer;
    const prev = c;
    try {
      if (!sameScore) drawScore(r, y, tall, sy);
      if (sameDetails) return;
      useContext(hudContext);
      c.clearRect(0, keepPlayer ? view.topInset + 270 : 0, W + 1, view.height);
      if (view.phoneZoom > 1) phoneHud(r, phoneTop, keepPlayer);
      else wideHud(r, tall, sy);
    } finally {
      useContext(prev);
    }
  }
  function wideHud(r: RunStats, tall: boolean, sy: number) {
    group(0, sy);
    group(view.phoneWide ? view.nameEdge : 34, view.phoneWide ? 22 : 32, 0, tall ? 1.22 : 1);
    drawName(game.nickname, 0, 19, 41, 300);
    meter(r);
    end();
    group(720, tall ? 77 : 60, 0, tall ? 1.26 : 1);
    const shade = r.pace >= 2 ? '#ffc64a' : '#89f6d0';
    if (r.goal === 'escape') {
      textAt(escapeLabel(r), 0, 63, 30, '#ffe479', night, 5, 'center', 'Nunito');
    } else {
      group(-114, 63);
      line('M-11 -9 L-3 0 L-11 9 M2 -9 L10 0 L2 9', night, 10);
      line('M-11 -9 L-3 0 L-11 9 M2 -9 L10 0 L2 9', shade, 5.5);
      end();
      textAt((Math.floor(r.pace * 10) / 10).toFixed(1) + '×', -49, 63, 32, shade, night, 5);
      oval(13, 63, 3, 3, paper);
      textAt(timeLabel(r.time), 79, 63, 29, paper, night, 5, 'center', 'Nunito');
    }
    end();
    const right = view.phoneWide ? view.scoreEdge : 1174;
    group(right, 49, 0, tall ? 1.18 : 1);
    const total = '× ' + r.cookies;
    textAt(total, 0, 55, 28, paper, night, 4, 'right', 'Nunito');
    starCookie(-28 - totalWidth(total), 53, timing.clock, 0.7);
    end();
    if (best) {
      const label = r.score > best ? 'New record!' : 'Record  ' + best + ' pts';
      textAt(label, right, 145, 24, paper, night, 5, 'right', 'Nunito');
    }
    end();
  }
  function show(visible: boolean) {
    // Keep the hidden strips prepared before a countdown. Resizing,
    // changing fonts and leaving a race all invalidate them independently.
    if (!visible || !layer.hidden) invalidate();
    scores.hidden = layer.hidden = !visible;
  }
  return { draw, show, invalidate };
}
export const hud = createHud($('hudLayer'), $('scoreLayer'));
