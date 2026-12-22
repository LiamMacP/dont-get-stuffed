import { holly, lights, paintTurkey } from './art.ts';
import './starting-line.css';

declare const reduced: boolean;
declare const steady: boolean;
declare function icon(name: 'biscuit' | 'tick' | 'clock'): string;

const portraits = new WeakSet<HTMLCanvasElement>();

// The release replaces a row when its name or outfit changes. Read the
// current canvases on each idle frame and stop when show() clears the board.
function idle(rows: HTMLElement) {
  let last = 0;
  function frame(now: number) {
    if (!rows.isConnected || !rows.childElementCount) {
      delete rows.dataset.animating;
      return;
    }
    if (now - last >= 80 && !document.hidden && !document.querySelector('dialog[open]')) {
      rows.querySelectorAll('canvas').forEach((canvas, i) => {
        paintTurkey(canvas, Number(canvas.dataset.bird), now / 1000, i);
      });
      last = now;
    }
    requestAnimationFrame(frame);
  }
  rows.dataset.animating = 'true';
  requestAnimationFrame(frame);
}

// Keep every nickname, including "(you)", visible when the font loads,
// a player joins or the phone rotates. Scaling doesn't resize the grid.
const fitNames = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    const row = target.closest('li');
    if (!row?.isConnected) continue;
    const name = row.querySelector<HTMLElement>('.playerName')!;
    name.style.scale = String(Math.min(1, (row.clientWidth * 0.94) / name.offsetWidth));
  }
});

function mount(rows: HTMLElement, tv: boolean) {
  const board = document.getElementById('board')!;
  const line = document.createElement('section');
  line.className = 'startingLine';
  line.setAttribute('aria-label', 'Family lobby');
  line.style.setProperty('--village', 'url("' + document.getElementById('village')!.dataset.src + '")');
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
  if (!reduced && !steady && !rows.dataset.animating) idle(rows);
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
    if (!portraits.has(canvas)) {
      portraits.add(canvas);
      paintTurkey(canvas, Number(canvas.dataset.bird), 0.3, i);
      fitNames.observe(row);
      fitNames.observe(row.querySelector('.playerName')!);
    }
  });
}
