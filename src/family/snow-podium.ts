import { formatCount, icon } from '../ui/dom.ts';
import { finishTurkey, winnerStars } from './art.ts';
import { createStandings, type Race, type Runner } from './standings.ts';
import './snow-podium.css';

// Allow an especially wide nickname, course or score to shrink within its
// own column. Watch both widths so the result survives a font load or rotation.
const fit = new ResizeObserver((entries) => {
  // Measure all columns before writing styles. Both observers for a field
  // can fire in the same frame when the results first appear.
  const sizes = new Map<HTMLElement, number>();
  for (const { target } of entries) {
    const field = target.closest<HTMLElement>('.finishField');
    if (!field?.isConnected) continue;
    const text = field.firstElementChild as HTMLElement;
    if (sizes.has(text)) continue;
    const width = text.offsetWidth;
    if (width) sizes.set(text, field.clientWidth / width);
  }
  for (const [text, scale] of sizes) text.style.scale = scale < 1 ? String(scale) : '';
});

function field(kind: string, value: string) {
  const el = document.createElement('span');
  el.className = 'finishField ' + kind;
  const text = document.createElement('span');
  text.textContent = value;
  el.append(text);
  fit.observe(el);
  fit.observe(text);
  return el;
}

function place(runner: Runner, featured: boolean, mine: boolean) {
  const winner = runner.rank === 1;
  const row = document.createElement('li');
  row.dataset.rank = String(runner.rank);
  row.classList.toggle('tvFirst', winner);
  row.classList.toggle('mine', mine);
  const bird = finishTurkey(runner.look, winner, featured);
  const rank = document.createElement('span');
  rank.className = 'finishRank';
  rank.textContent = String(runner.rank);
  const name = field('finishName', runner.name + (mine ? ' (you)' : ''));
  const points = field('finishPoints', formatCount(runner.score) + ' pts');
  const biscuits = field('tvState', String(runner.biscuits));
  biscuits.setAttribute('aria-label', runner.biscuits + ' biscuits');
  biscuits.firstElementChild!.insertAdjacentHTML('afterbegin', icon('biscuit'));

  if (featured) {
    const portrait = document.createElement('div');
    portrait.className = 'finishPortrait';
    if (winner) portrait.append(winnerStars());
    portrait.append(bird);
    const podium = document.createElement('div');
    podium.className = 'finishStep';
    podium.append(rank, name, points, biscuits);
    row.append(portrait, podium);
  } else {
    row.append(rank, bird, name, points, biscuits);
  }
  return row;
}

function resultRows(race: Race, player: number | null) {
  const view = createStandings()(race, 0, performance.now());
  const count = view.rows.length;
  const columns = count > 6 ? 3 : count > 1 ? 2 : 1;
  const lines = Math.ceil(count / columns) || 1;
  const pairs = Math.ceil(count / 2) || 1;
  const featured = view.featured.map((p) => place(p, true, p.id === player));
  const rows = view.rows.map((p, i) => {
    const row = place(p, false, p.id === player);
    row.classList.toggle('firstRow', i % lines === 0);
    row.classList.toggle('firstPair', i % pairs === 0);
    return row;
  });
  return { player, info: view.info, title: view.title, featured, rows, columns, lines, pairs };
}

// The final board often arrives during the catch animation. Build its rows
// offscreen then, and only reuse them for that exact snapshot and seat.
const prepared = new WeakMap<Race, ReturnType<typeof resultRows>>();
export function prepareResults(race: Race, player: number | null) {
  prepared.set(race, resultRows(race, player));
}

// Keep the original client's connected buttons and Star pass. The TV has
// neither. New board messages may arrive while somebody is using a control.
export function mountPodium(tv: boolean) {
  const board = document.getElementById('board')!;
  const root = document.createElement('section');
  root.className = 'tvFinal';
  root.setAttribute('aria-label', 'Race results');
  root.innerHTML =
    '<header><span></span><h1 aria-live="polite"></h1></header>' +
    '<ol class="tvFeature" aria-label="Podium"></ol>' +
    '<ol class="tvTable" aria-label="Standings"></ol>';
  const header = root.querySelector('header')!;
  const title = field('finishTitle', '');
  const course = field('finishCourse', '');
  header.querySelector('h1')!.append(title);
  header.append(course);
  const podium = root.querySelector<HTMLOListElement>('.tvFeature')!;
  const table = root.querySelector<HTMLOListElement>('.tvTable')!;
  if (!tv) {
    const footer = document.createElement('footer');
    const actions = board.querySelector('.raceActions');
    const pass = board.querySelector('#starLink');
    footer.append(actions ?? board.querySelector('#raceTip')!);
    if (pass) footer.append(pass);
    root.append(footer);
  }
  board.replaceChildren(root);
  let previous = '';

  return (race: Race, player: number | null) => {
    // A reconnect changes online status, but shouldn't repaint the birds or
    // announce the winner again when the final places haven't changed.
    const result = JSON.stringify([
      race.round,
      race.code,
      player,
      race.players.map((p) => [p.id, p.name, p.look, p.rank, p.score, p.biscuits]),
    ]);
    if (result === previous) return;
    previous = result;
    const saved = prepared.get(race);
    prepared.delete(race);
    const view = saved?.player === player ? saved : resultRows(race, player);
    header.firstElementChild!.textContent = view.info;
    title.firstElementChild!.textContent = view.title;
    course.firstElementChild!.textContent = race.code;
    root.classList.toggle('finishCrowded', view.rows.length > 6);
    podium.hidden = !view.featured.length;
    table.hidden = !view.rows.length;
    table.style.setProperty('--columns', String(view.columns));
    table.style.setProperty('--rows', String(view.lines));
    table.style.setProperty('--pairs', String(view.pairs));
    table.style.setProperty('--count', String(view.rows.length));
    podium.replaceChildren(...view.featured);
    table.replaceChildren(...view.rows);
  };
}
