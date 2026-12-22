import { holly, lights, paintThumbnail, paintTurkey } from './art.ts';
import './starting-line.css';

import { reduced, view } from '../session.ts';
import { icon, village } from '../ui/dom.ts';

const portraits = new WeakMap<HTMLCanvasElement, { index: number; scale: number }>();

// The canvas uses object-fit: contain. Match its shorter dimension to the
// display, rounding up in quarter steps so small resizes reuse the bitmap.
const fitPortraits = new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) {
    const canvas = target as HTMLCanvasElement;
    const portrait = portraits.get(canvas)!;
    const fit = Math.min(contentRect.width / 260, contentRect.height / 248);
    const scale = Math.min(2, Math.ceil(fit * devicePixelRatio * 4) / 4);
    if (!scale || portrait.scale === scale) continue;
    portrait.scale = scale;
    paintThumbnail(canvas, Number(canvas.dataset.bird), {
      index: portrait.index,
      scale,
      animate: !reduced && !view.steady,
    });
  }
});

// The lobby replaces a row when its name or outfit changes. Read the
// current canvases on each idle frame and stop when show() clears the board.
function idle(rows: HTMLElement) {
  let next = 0,
    batch = 0;
  function frame(now: number) {
    if (!rows.isConnected || !rows.childElementCount) {
      delete rows.dataset.animating;
      return;
    }
    if (now >= next && !document.hidden && !document.querySelector('dialog[open]')) {
      // Spread a full line over three refreshes. Each bird still moves at
      // the original cadence, with no backlog to paint after a slow frame.
      const birds = rows.querySelectorAll('canvas');
      const batches = Math.ceil(birds.length / 4);
      const interval = 80 / batches;
      for (let i = batch % batches; i < birds.length; i += batches) {
        const canvas = birds[i];
        const scale = portraits.get(canvas)?.scale;
        if (scale) paintTurkey(canvas, Number(canvas.dataset.bird), now / 1000, i, scale);
      }
      batch = (batch + 1) % batches;
      next = (now - next > interval ? now : next) + interval;
    }
    requestAnimationFrame(frame);
  }
  rows.dataset.animating = 'true';
  requestAnimationFrame(frame);
}

// Keep every nickname, including "(you)", visible when the font loads,
// a player joins or the phone rotates. Scaling doesn't resize the grid.
const fitNames = new ResizeObserver((entries) => {
  const sizes = new Map<HTMLElement, number>();
  for (const { target } of entries) {
    const row = target.closest('li');
    if (!row?.isConnected) continue;
    const name = row.querySelector<HTMLElement>('.playerName')!;
    sizes.set(name, (row.clientWidth * 0.94) / name.offsetWidth);
  }
  for (const [name, scale] of sizes) name.style.scale = scale < 1 ? String(scale) : '';
});

function mount(rows: HTMLElement, tv: boolean) {
  const board = document.getElementById('board')!;
  const line = document.createElement('section');
  line.className = 'startingLine';
  line.setAttribute('aria-label', 'Family lobby');
  line.style.setProperty('--village', 'url("' + village.src + '")');
  line.innerHTML =
    '<header><h1>Family Race</h1><div class="lineSummary">' +
    icon('biscuit') +
    '<span role="status"></span></div></header>' +
    '<footer><div class="lineControls"></div></footer>';
  const summary = line.querySelector('.lineSummary')!;
  summary.prepend(document.getElementById('raceInfo')!);
  const footer = line.querySelector('footer')!;
  const controls = line.querySelector<HTMLElement>('.lineControls')!;
  const invitation = board.querySelector('.invitation');
  if (invitation) {
    invitation.querySelector('span')!.textContent = 'Scan on the same Wi-Fi or visit';
    const details = document.createElement('div');
    details.className = 'joinInfo';
    details.innerHTML = '<div class="lineFull">Full house!<span>All 12 turkeys are here.</span></div>';
    details.append(...invitation.querySelectorAll(':scope > :not(img)'));
    invitation.append(details);
    footer.prepend(invitation);
  }
  // Move the live elements once. The original board continues updating
  // these IDs, handling validation, clicks, host changes and removals.
  const headline = document.getElementById('raceHeadline')!;
  headline.hidden = true;
  controls.hidden = tv;
  controls.append(headline, ...board.querySelectorAll('#raceTip, .raceActions, .hostChoice'));
  rows.setAttribute('aria-label', 'Turkeys on the starting line');
  line.insertBefore(rows, footer);
  line.prepend(lights());
  if (tv) footer.append(holly(), holly());
  board.replaceChildren(line);
  return line;
}

export function updateStartingLine(tv: boolean) {
  const rows = document.getElementById('raceRows')!;
  const line = rows.closest<HTMLElement>('.startingLine') ?? mount(rows, tv);
  const count = rows.childElementCount;
  const ready = rows.querySelectorAll('.onDeck').length;
  const alone = count === 1 && rows.querySelector('[data-state="Host"]');
  const status = line.querySelector('.lineSummary span[role="status"]')!;
  const message = !count
    ? 'Waiting for players'
    : alone
      ? 'Invite another turkey'
      : ready === count
        ? 'Everyone’s ready!'
        : ready + ' of ' + count + ' ready';
  if (status.textContent !== message) status.textContent = message;

  const wide = count > 5 ? Math.ceil(count / 2) : count;
  const tall = count >= 5 ? 3 : Math.min(2, count);
  line.classList.toggle('lineEmpty', !count);
  line.classList.toggle('lineFullRoom', count === 12);
  line.classList.toggle('lineCrowded', count > 5);
  if (!count) return;
  if (!reduced && !view.steady && !rows.dataset.animating) idle(rows);
  rows.style.setProperty('--wide', String(wide));
  rows.style.setProperty('--tall', String(tall));
  rows.style.setProperty('--tiers', String(Math.ceil(count / tall)));
  Array.from(rows.children).forEach((row, i) => {
    // A short final row faces its own centre, including the pair in a 3 + 2 line.
    const facesLeft = (cols: number) => {
      const column = i % cols;
      const rowSize = Math.min(cols, count - (i - column));
      return column >= rowSize / 2;
    };
    row.classList.toggle('faceLeft', facesLeft(wide));
    row.classList.toggle('faceLeftTall', facesLeft(tall));
    const state = row.querySelector<HTMLElement>('.raceState')!;
    if (!state.firstElementChild && state.dataset.state !== 'Offline') {
      state.insertAdjacentHTML('afterbegin', icon(row.classList.contains('onDeck') ? 'tick' : 'clock'));
    }
    const canvas = row.querySelector('canvas')!;
    const portrait = portraits.get(canvas);
    if (portrait) portrait.index = i;
    else {
      portraits.set(canvas, { index: i, scale: 0 });
      fitPortraits.observe(canvas);
      fitNames.observe(row);
      fitNames.observe(row.querySelector('.playerName')!);
    }
  });
}
