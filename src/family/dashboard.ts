import { createStandings, type Race, type Runner } from './standings.ts';
import { updateStartingLine } from './starting-line.ts';
import { mountPodium } from './snow-podium.ts';
import { paintTurkey } from './art.ts';
import './dashboard.css';

// The release loads the game first, then the Family Race client as classic scripts.
// Reuse its screen lifecycle, artwork and equipped turkey renderer.
declare function show(screen: 'lobby', html: string, announcement: string): void;
declare function icon(name: 'heart'): string;

type Render = (
  race: Race,
  player: number | null,
  address: string,
  countdown: number,
  director?: boolean,
) => void;
type Options = { tv: boolean };
type Factory = (options: Options) => Render;

function text(el: Element, value: string) {
  if (el.textContent !== value) el.textContent = value;
}

function runnerRow() {
  const row = document.createElement('li');
  row.innerHTML =
    '<span class="tvRank"></span><canvas aria-hidden="true"></canvas>' +
    '<span class="tvName"></span><span class="tvState"></span><strong></strong>';
  const [rank, bird, name, state, score] = row.children;
  let look: number | undefined;
  let status = '';
  function update(player: Runner, featured: boolean) {
    if (look !== player.look) {
      paintTurkey(bird as HTMLCanvasElement, player.look);
      look = player.look;
    }
    text(rank, String(player.rank));
    text(name, (featured ? player.rank + '.\u00a0' : '') + player.name);
    text(score, player.score + ' pts');
    row.classList.toggle('tvFirst', player.rank === 1);
    row.classList.toggle('tvLongScore', player.score >= 100000);
    row.classList.toggle('tvLongName', player.name.length > 10);
    row.classList.toggle('tvCaught', !player.hp);
    const next = !player.online
      ? 'Offline'
      : !player.hp
        ? 'Caught'
        : player.hp + (player.hp === 1 ? ' heart' : ' hearts');
    if (status !== next) {
      status = next;
      if (player.online && player.hp) state.innerHTML = icon('heart').repeat(player.hp);
      else state.textContent = status;
      state.setAttribute('aria-label', status);
    }
  }
  return { row, update };
}

function mountDisplay() {
  show(
    'lobby',
    '<section class="tvScores" aria-label="Family leaderboard">' +
      '<header><span></span><h1 aria-live="polite"></h1><span></span></header>' +
      '<div class="tvFeature"><ol aria-label="Leaders"></ol>' +
      '<div class="tvGap"><b></b><small></small></div></div>' +
      '<ol class="tvTable" aria-label="Standings"></ol></section>',
    'Family Race',
  );
  document.getElementById('sound')!.hidden = true;
  const root = document.querySelector<HTMLElement>('.tvScores')!;
  const [info, title, course] = root.querySelector('header')!.children;
  const feature = root.querySelector<HTMLElement>('.tvFeature')!;
  const gap = root.querySelector<HTMLElement>('.tvGap')!;
  const leaders = feature.querySelector('ol')!;
  const table = root.querySelector<HTMLOListElement>('.tvTable')!;
  const entries = new Map<number, ReturnType<typeof runnerRow>>();
  const standings = createStandings();

  // Move existing rows between the table and the spotlight on a pass. The
  // five updates per second normally only change the score text.
  function place(list: HTMLOListElement, players: Runner[]) {
    players.forEach((player, index) => {
      let entry = entries.get(player.id);
      if (!entry) {
        entry = runnerRow();
        entries.set(player.id, entry);
      }
      entry.update(player, list === leaders);
      entry.row.classList.toggle('tvColumn', list === table && index === Math.ceil(players.length / 2));
      if (list.children[index] !== entry.row) list.insertBefore(entry.row, list.children[index] ?? null);
    });
  }

  return (race: Race, countdown: number) => {
    const view = standings(race, countdown, performance.now());
    text(info, view.info);
    text(title, view.title);
    text(course, race.code);
    text(gap.children[0], view.gap);
    text(gap.children[1], view.caption);
    const packed = view.rows.length > 4;
    gap.classList.toggle('tvLongGap', view.gap.length > 7);
    root.classList.toggle('tvPacked', packed);
    title.classList.toggle('tvLongTitle', view.title.length > 16);
    feature.hidden = !view.featured.length;
    gap.hidden = view.featured.length !== 2;
    table.hidden = !view.rows.length;
    const lines = packed ? Math.ceil(view.rows.length / 2) : view.rows.length;
    if (table.style.getPropertyValue('--lines') !== String(lines))
      table.style.setProperty('--lines', String(lines));

    for (const [id, entry] of entries) {
      if (!race.players.some((p) => p.id === id)) {
        entry.row.remove();
        entries.delete(id);
      }
    }
    place(leaders, view.featured);
    place(table, view.rows);
  };
}

// Let the lobby bind the controls for each phase. The TV is read-only.
export default function withRaceDisplay(original: Factory, options: Options): Render {
  let render = original(options);
  let display: ReturnType<typeof mountDisplay> | undefined;
  let results: ReturnType<typeof mountPodium> | undefined;
  return (race, player, address, countdown, director) => {
    if (race.phase === 'results') {
      if (!results || !document.querySelector('.tvFinal')) {
        display = undefined;
        render(race, player, address, countdown, director);
        results = mountPodium(options.tv);
      }
      results(race, player);
      return;
    }
    if (options.tv && race.phase === 'racing') {
      results = undefined;
      display ??= mountDisplay();
      display(race, countdown);
      return;
    }
    if (display || results) {
      render = original(options);
      display = undefined;
      results = undefined;
    }
    render(race, player, address, countdown, director);
    if (race.phase === 'waiting') updateStartingLine(options.tv);
  };
}
