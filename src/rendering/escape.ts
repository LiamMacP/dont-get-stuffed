import { Chase, type Run } from '../engine/chase.ts';
import { ESCAPE_METRES, GATE_APPROACH, METRE } from '../engine/course.ts';
import { reduced, timing, view } from '../session.ts';
import { $ } from '../ui/dom.ts';
import { c, clamp, end, F, grad, group, mobileX, oval, shadow, sin, twinkle, W, X } from './canvas.ts';
import { chef } from './chef.ts';
import { entrance } from './farm-gate.ts';
import { backdrop, snowfall } from './scenery.ts';
import { turkey } from './turkey.ts';

export const sprintSpeed = reduced ? 1 : 0.435;
export const closingTime = reduced ? 0.72 : 1.55;

function smooth(value: number) {
  const p = clamp(value, 0, 1);
  return p * p * (3 - 2 * p);
}

function skid(age: number) {
  for (let i = 0; i < 17; i++) {
    const p = (age - (i % 5) * 0.046) / 0.43;
    if (p < 0 || p > 1) continue;
    const x = i % 2 ? 22 + (33 + 5 * (i % 6)) * p : -8 - (42 + 5 * (i % 8)) * p;
    const h = 3 + (i % 6) * 3.6;
    const radius = (1 - p) * (4 + (i % 4) * 2.6);
    c.globalAlpha = (1 - p) * 0.94;
    oval(x, -4 * h * p * (1 - p), radius * 1.3, radius, i % 3 ? '#fffefa' : '#e0f3ff');
  }
}

export function drawEscape(
  r: Run,
  extra: number,
  cookX: number,
  drawTrack: (r: Run, dist: number, extra: number) => void,
) {
  const field = $('field');
  const zoom = view.phoneZoom;
  const origin = zoom > 1 ? mobileX : X;
  const after = r.ended ? timing.endClock : 0;
  const time = r.time + extra + after;
  const remaining = Math.max(0, ESCAPE_METRES * METRE - Chase.distance(r.time + extra));
  const travel = 1 - remaining / ((ESCAPE_METRES - GATE_APPROACH) * METRE);
  // Time relative to crossing the threshold, including the door swing after the score freezes.
  const crossing = after - remaining / (Chase.speed(r.time) * sprintSpeed);
  const sprint = clamp((travel - 0.4) / 0.6, 0, 1);
  const { pan, dist } = timing.camera(r, extra, view.steady || sprint > 0);
  const size = clamp((F + view.padY - 174) / 445, 0.65, 1.23);
  const gateX = W - 24 - 305 * size;
  const reveal = reduced ? 1 : smooth((travel - 0.08) / 0.16);
  const open = smooth((travel - 0.22) / 0.28) - smooth((after - 0.46) / 0.53);
  const phase = r.stepPhase + r.stepRate * extra + after * 13;

  group(0, view.padY);
  backdrop(pan, view.steady ? 0 : time);
  c.globalAlpha = reveal;
  c.fillStyle = grad(F - 545, F + 120, '#ffc27700', '#ffbc7e44', '#ffe18600');
  c.fillRect(0, F - 545, W, 665);
  entrance(field, gateX, F, size, open, time, true);
  c.globalAlpha = 1;
  if (r.track.length) {
    group(origin, F, 0, zoom);
    c.translate(-X, -F);
    drawTrack(r, dist, extra);
    end();
  }

  // Stop with a sliver of snow between the chef's outstretched hand and the doors.
  const chefBase = origin + (cookX - X) * zoom;
  const chefScale = zoom > 1 ? zoom * 0.81 : 1;
  const stop = gateX - 303 * size - 174 * chefScale;
  const cx = chefBase + (stop - chefBase) * smooth((travel - 0.47) / 0.49);
  const braking = smooth((travel - 0.87) / 0.09);
  const tilt = braking * (reduced ? -0.14 : -0.21 + 0.115 * smooth((crossing + 0.08) / 0.38));
  shadow(cx, F, 108 * chefScale);
  group(cx, F + 5 * chefScale * braking, tilt, chefScale);
  chef(0, 0, braking > 0 ? Math.asin(sin(phase * 0.74) * (1 - braking)) : phase * 0.74, false, r.kids);
  end();
  if (!reduced && braking > 0) {
    group(cx, F, 0, chefScale);
    skid(0.405 + crossing);
    end();
  }

  // Draw the doors behind the runner on approach, then in front as they close.
  if (!r.ended) {
    c.globalAlpha = reveal;
    entrance(field, gateX, F, size, open, time, false);
    c.globalAlpha = 1;
  }
  const opacity = 1 - smooth((after - 0.39) / 0.28);
  if (opacity > 0) {
    const depth = smooth(after / 0.68);
    const hop = reduced ? 0 : Math.max(0, 1 - ((crossing + 0.03) / 0.38) ** 2) * 87 * size;
    const air = Math.max(0, r.y + r.vy * extra);
    const pose = r.ended ? 'win' : hop > 0 || air > 0 ? 'jump' : 'run';
    const scale = zoom * (1 - depth * 0.68);
    const runnerX = origin + (gateX - origin) * sprint * sprint * (2 - sprint);
    const tx = runnerX + 90 * size * (1 - (1 - clamp(after / 0.65, 0, 1)) ** 3);
    const floor = F - depth * 95 * size;
    c.globalAlpha = opacity;
    shadow(tx, floor, 100 * scale, 10 * scale);
    turkey(
      tx,
      floor - air * zoom - hop,
      (view.phoneWide ? 1.14 : 1.04) * scale,
      r.player,
      phase,
      time,
      pose,
      r.flash,
      r.vy,
    );
    c.globalAlpha = 1;
  }
  if (r.ended) {
    entrance(field, gateX, F, size, open, time, false);
    if (!reduced && after > 0.75) {
      const age = after - 0.75;
      c.globalAlpha = clamp(1.6 - age * 2, 0, 1);
      for (let i = 0; i < 18; i++) {
        const angle = i * 2.4,
          radius = age * (100 + 45 * (i % 4));
        twinkle(
          gateX + Math.cos(angle) * radius,
          F - size * 90 + Math.sin(angle) * radius + age * age * 90,
          5 + (i % 5),
          '#fffcac',
        );
      }
    }
  }
  end();
  if (!view.steady) snowfall(time, view.height, pan);
}
