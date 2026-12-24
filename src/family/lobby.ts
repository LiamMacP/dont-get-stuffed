import './lobby.css';
import { Chase } from '../engine/chase.ts';
import { game } from '../session.ts';
import { $, action, board, findElement, icon, portrait, safe, soundButton, stage } from '../ui/dom.ts';
import { prepareCountdown, show } from '../ui/screen.ts';
import { showPass, starButton } from '../ui/star-pass.ts';
import { paintThumbnail } from './art.ts';
import withRaceDisplay, { text } from './dashboard.ts';
import type { Command } from './protocol.ts';
import type { Race, Runner } from './standings.ts';

type Options = {
  host: boolean;
  tv: boolean;
  send: (message: Command) => void;
  edit: () => void;
  hostOnly: () => void;
};

function invitation(address: string, host: boolean) {
  const url = new URL(address);
  const link = host
    ? '<a id="tvLink" href="' +
      safe(url.origin) +
      '/live" target="_blank" rel="noopener"><span>' +
      icon('trophy') +
      ' TV leaderboard</span><strong>' +
      safe(url.host) +
      '/live</strong></a>'
    : '';
  return (
    '<aside class="invitation"><b>Join the race</b><img width="176" height="176" src="/join.svg" alt="Scan to join this family race"><span>Scan on the same Wi-Fi</span><strong>' +
    safe(url.host) +
    '</strong>' +
    link +
    '</aside>'
  );
}

function controls(phase: Race['phase'], host: boolean, director: boolean) {
  if (phase === 'results' && host)
    return (
      '<div class="raceActions">' +
      action('repeatRace', 'Same course', 'rematch', 'small') +
      action('freshRace', 'New course', 'dice') +
      '</div>'
    );
  if (phase !== 'waiting') return '';
  const edit = action(
    'editRunner',
    director ? 'Join as a player' : 'Change turkey',
    director ? 'flag' : 'pencil',
    'editRunner',
  );
  if (!host) return '<div class="raceActions">' + edit + action('readyRace', 'Ready', 'tick') + '</div>';
  return (
    '<div class="raceActions"><label>Course code<input id="raceCode" placeholder="Random" maxlength="12" autocomplete="off" spellcheck="false"></label>' +
    action('startRace', 'Start race', 'flag') +
    '</div><div class="hostChoice">' +
    edit +
    (director ? '' : action('hostOnly', 'Host only', 'trophy', 'editRunner')) +
    '</div>'
  );
}

export function createLobby({ host, tv, send, edit, hostOnly }: Options) {
  let draft = '',
    draftRound = -1;
  function createPanel() {
    let current = '';
    const rows = new Map<number, HTMLLIElement>();
    function mount(race: Race, address: string, director: boolean) {
      rows.clear();
      stage.classList.toggle('television', tv || director);
      stage.classList.toggle('director', director);
      const waiting = race.phase === 'waiting',
        results = race.phase === 'results';
      const title = waiting ? 'Family lobby' : results ? 'Race results!' : 'Live scores';
      const sharing = waiting && (host || tv);
      show(
        'lobby',
        '<h1>' +
          title +
          '</h1><div class="raceLayout">' +
          (sharing ? invitation(address, host) : '') +
          '<section class="raceList"><div class="raceHeading"><b class="champion"><span id="raceHeadline"></span></b><span id="raceInfo"></span></div>' +
          '<ol id="raceRows" aria-label="Family leaderboard"></ol><p id="raceTip" role="status"></p>' +
          (tv ? '' : controls(race.phase, host, director)) +
          (!tv && !director && results ? starButton() : '') +
          '</section></div>',
        title,
      );
      if (waiting && !tv && !director) prepareCountdown('lobby');
      board.dataset.phase = race.phase;
      board.classList.toggle('sharing', sharing);
      soundButton.hidden = tv || (director && race.phase === 'racing');
      findElement('starLink')?.addEventListener('click', () => showPass());
      findElement('editRunner')?.addEventListener('click', edit);
      findElement('hostOnly')?.addEventListener('click', hostOnly);
      findElement('freshRace')?.addEventListener('click', () => send({ type: 'next' }));
      findElement('repeatRace')?.addEventListener('click', () => send({ type: 'next', replay: true }));
      const field = board.querySelector<HTMLInputElement>('#raceCode');
      if (field) {
        field.value = draftRound === race.round ? draft : race.code;
        field.oninput = () => {
          draftRound = race.round;
          draft = field.value;
          field.setCustomValidity('');
        };
        field.onkeydown = (e) => {
          if (e.key === 'Enter') $('startRace').click();
        };
        $('startRace').onclick = () => {
          const code = field.value.trim();
          if (code && !Chase.course(code)) {
            field.setCustomValidity('Use 1 to 8 letters or numbers.');
            field.reportValidity();
            return;
          }
          send({ type: 'start', code });
        };
      }
    }

    function row(player: Runner, mine: boolean, waiting: boolean) {
      const li = document.createElement('li');
      li.dataset.name = player.name;
      li.classList.toggle('mine', mine);
      li.innerHTML =
        '<span class="place"></span>' +
        portrait(player.look) +
        '<span class="playerName"></span><span class="raceState"></span><strong></strong>';
      li.children[2].textContent = player.name + (mine ? ' (you)' : '');
      if (!waiting) paintThumbnail(li.querySelector('canvas')!, player.look);
      if (waiting && host && !player.host) {
        const remove = document.createElement('button');
        remove.setAttribute('aria-label', 'Remove ' + player.name);
        remove.innerHTML = icon('close');
        remove.onclick = () => send({ type: 'remove', id: player.id });
        li.append(remove);
      }
      return li;
    }

    function roster(race: Race, me: number | null) {
      const list = $('raceRows');
      const { players, phase } = race;
      const waiting = phase === 'waiting';
      for (const [id, li] of rows) {
        if (players.some((p) => p.id === id)) continue;
        li.remove();
        rows.delete(id);
      }
      if (list.dataset.count !== String(players.length)) {
        list.dataset.count = String(players.length);
        list.classList.toggle('packed', players.length > 6);
        list.style.setProperty('--lines', String(Math.ceil(players.length / 2)));
      }
      for (const [index, p] of players.entries()) {
        let li = rows.get(p.id);
        if (
          !li ||
          li.dataset.name !== p.name ||
          Number(li.querySelector('canvas')!.dataset.bird) !== p.look
        ) {
          li?.remove();
          li = row(p, p.id === me, waiting);
          rows.set(p.id, li);
        }
        if (li !== list.children[index]) list.insertBefore(li, list.children[index] ?? null);
        const [place, , , state, points] = li.children;
        const status = !p.online
          ? 'Offline'
          : waiting
            ? p.host
              ? 'Host'
              : p.ready
                ? 'Ready'
                : 'Choosing'
            : p.hp
              ? String(p.hp)
              : 'Caught';
        if (state.getAttribute('data-state') !== status) {
          state.setAttribute('data-state', status);
          if (!waiting && p.hp && p.online) {
            state.innerHTML = icon('heart').repeat(p.hp);
            state.setAttribute('aria-label', p.hp + ' hearts');
          } else {
            state.textContent = status;
            state.removeAttribute('aria-label');
          }
        }
        li.classList.toggle('onDeck', waiting && (p.ready || p.host) && p.online);
        li.classList.toggle('caught', !waiting && !p.hp);
        li.classList.toggle('leader', !waiting && p.rank === 1 && players.at(-1)?.score !== p.score);
        text(place, String(waiting ? index + 1 : p.rank));
        if (!waiting) text(points, p.score + ' pts');
      }
    }

    return (race: Race, me: number | null, address: string, countdown: number, director = false) => {
      const { players, phase, round } = race;
      const key = phase + round + director;
      if (game.screen !== 'lobby' || current !== key) {
        mount(race, address, director);
        current = key;
      }
      const mine = players.find((p) => p.id === me);
      const tip = $('raceTip');
      text($('raceInfo'), phase === 'waiting' ? 'Round ' + (round + 1) : race.code);
      if (phase === 'results') {
        tip.textContent = mine
          ? 'Waiting for the host to set up the next race.'
          : 'You’re in for the next race!';
        return;
      }
      roster(race, me);
      if (phase === 'waiting') {
        const start = board.querySelector<HTMLButtonElement>('#startRace');
        if (start)
          start.disabled =
            !players.some((p) => !p.host) || players.some((p) => !p.online || (!p.host && !p.ready));
        if (!tv) $('editRunner').hidden = !!mine?.ready || (director && players.length === 12);
        if (!host && mine) {
          const ready = $('readyRace');
          if (ready.getAttribute('aria-pressed') !== String(mine.ready)) {
            ready.innerHTML =
              icon(mine.ready ? 'tick' : 'play') + (mine.ready ? 'Unready' : 'I’m ready');
            ready.setAttribute('aria-pressed', String(mine.ready));
            ready.onclick = () => send({ type: 'ready', value: !mine.ready });
          }
          text(
            tip,
            mine.ready ? 'Waiting for the host to start.' : 'Jump the gifts. Slide under the washing.',
          );
        }
      } else {
        const active = players.filter((p) => p.hp > 0).length;
        const leaders = players.filter((p) => p.rank === 1).length;
        const headline =
          countdown > 0
            ? 'Starting in ' + Math.ceil(countdown) + '…'
            : active === 1
              ? 'Last turkey running!'
              : active + ' still running';
        text($('raceHeadline'), headline);
        const message = mine
          ? 'You scored ' + mine.score + ' points. Cheer on the flock!'
          : !director
            ? 'You’re in for the next race!'
            : countdown > 0
              ? 'On your marks, get set, gobble!'
              : players.length === 1
                ? players[0].name + ' is giving the chef a workout!'
                : leaders > 1
                  ? leaders + ' turkeys tied for first!'
                  : players[0].name + ' leads by ' + (players[0].score - players[1].score) + ' pts';
        text(tip, message);
      }
    };
  }
  return withRaceDisplay(createPanel, { tv });
}
