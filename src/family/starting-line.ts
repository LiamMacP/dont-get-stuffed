import {
  fitPortrait,
  holly,
  lights,
  prepareThumbnail,
  paintThumbnail,
  paintTurkey,
  portraitsPending,
} from './art.ts';
import './starting-line.css';

import type { Runner } from './standings.ts';
import { whenIdleOn } from '../ui/screen.ts';
import { reduced, view } from '../session.ts';
import { dialogOpen, icon, village } from '../ui/dom.ts';

const portraits = new WeakMap<HTMLCanvasElement, { index: number; scale: number }>();

// The welcome message already contains the outfits of the other players.
// Prepare one at a time while the picker is open. A new roster may arrive
// before we finish, so the normal first paint still handles any missing looks.
let preparedLights: HTMLCanvasElement | undefined;
export function prepareStartingLine(picker: HTMLElement, players: readonly Runner[]) {
  whenIdleOn('setup', () => {
    preparedLights ??= lights();
  });
  if (reduced || view.steady || !players.length) return;
  let next = 0;
  function prepareNext() {
    if (!picker.isConnected || document.hidden) return;
    prepareThumbnail(players[next++].look);
    if (next === players.length) return;
    if (window.requestIdleCallback) window.requestIdleCallback(prepareNext);
    else requestAnimationFrame(prepareNext);
  }
  whenIdleOn('setup', prepareNext);
}

// The lobby replaces a row when its name or outfit changes. Read the
// current canvases on each idle frame and stop when show() clears the board.
function idle(rows: HTMLElement) {
  // This live collection follows edits, joins and removals without querying
  // the whole starting line again for every batch.
  const birds = rows.getElementsByTagName('canvas');
  let next = 0,
    batch = 0;
  function frame(now: number) {
    if (!rows.isConnected || !rows.childElementCount) {
      delete rows.dataset.animating;
      return;
    }
    if (now >= next && !document.hidden && !dialogOpen() && !portraitsPending()) {
      // Spread a full line over three refreshes. Each bird still moves at
      // the original cadence, with no backlog to paint after a slow frame.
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

// Either the grid or the font can change independently. Keep the last
// reported widths so fitting a name never forces another layout.
const widths = new WeakMap<Element, number>();
const fitNames = new ResizeObserver((entries) => {
  const rows = new Set<HTMLLIElement>();
  for (const { target, contentRect } of entries) {
    const row = target.closest('li');
    if (!row?.isConnected) continue;
    widths.set(target, contentRect.width);
    rows.add(row);
  }
  for (const row of rows) {
    const name = row.querySelector<HTMLElement>('.playerName')!;
    const available = widths.get(row);
    const text = widths.get(name);
    if (!available || !text) continue;
    const scale = (available * 0.94) / text;
    name.style.scale = scale < 1 ? String(scale) : '';
  }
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
  line.prepend(preparedLights ?? lights());
  preparedLights = undefined;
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
      const bird = { index: i, scale: 0 };
      portraits.set(canvas, bird);
      fitPortrait(canvas, 'lobby', (scale) => {
        bird.scale = scale;
        paintThumbnail(canvas, Number(canvas.dataset.bird), {
          index: bird.index,
          scale,
          animate: !reduced && !view.steady,
        });
      });
      fitNames.observe(row);
      fitNames.observe(row.querySelector('.playerName')!);
    }
  });
}
