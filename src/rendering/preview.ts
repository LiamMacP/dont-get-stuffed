import { useContext, c, group, end, shadow, sin } from './canvas.ts';
import { reduced, timing } from '../session.ts';
import { gift, washing, starCookie, powerBadge, heartCarrot, bonusStar } from './props.ts';
import { Chase } from '../engine/chase.ts';
import { turkey } from './turkey.ts';
import { main, board } from '../ui/dom.ts';

export let previews: HTMLCanvasElement[] = [];

export function paintPreview() {
  for (const cv of previews) {
    if (cv.closest('[hidden]')) continue;
    useContext(cv.getContext('2d')!);
    c.clearRect(0, 0, cv.width, cv.height);
    const t = reduced ? 0.3 : timing.clock;
    if (cv.dataset.prop === 'gift') {
      group(90, 120, 0, 0.76);
      gift(0, 0, 0, Chase.gifts[3]);
      end();
    } else if (cv.dataset.prop === 'line') washing(90, 181, t, Chase.lines[0], 0.83, false);
    else if (cv.dataset.prop === 'cookie') {
      starCookie(50, 73, t, 1.36);
      starCookie(126, 55, t, 1.29, true);
    } else if (cv.dataset.prop === 'power') {
      powerBadge('magnet', 49, 74, 103);
      powerBadge('shield', 127, 56, 102);
    } else if (cv.dataset.prop === 'minute') {
      group(44, 71, 0, 0.68);
      heartCarrot(0, 0, t, 66);
      end();
      group(124, 58, 0, 0.52);
      bonusStar(0, 0, t);
      end();
    } else {
      shadow(119, 191, 110, 11);
      const p = Number(cv.dataset.bird);
      turkey(126, 190, 0.905, p, 0.65 * sin(t * 3 + (p % 4)), t + (p % 4) * 0.9, cv.dataset.pose);
    }
  }
  useContext(main);
}

export function preparePreviews(content: string) {
  if (content) {
    previews = [...board.querySelectorAll('canvas')];
    for (const cv of previews) {
      const cc = cv.getContext('2d')!;
      cc.lineCap = cc.lineJoin = 'round';
      if (cv.dataset.prop) cc.scale(2, 2);
      else cc.scale(1.82, 1.82);
    }
    paintPreview();
  } else previews = [];
}
