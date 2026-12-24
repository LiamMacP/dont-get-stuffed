import { AudioGame } from '../audio/sound.ts';
import { Chase } from '../engine/chase.ts';
import { caughtByHost } from '../play.ts';
import { bankResult, resetTrack } from '../round.ts';
import { game, reduced, Scores, seed, timing, view } from '../session.ts';
import { $, action, audioPanel, classicGate, findElement, icon, stage } from '../ui/dom.ts';
import { resetNotices } from '../ui/notices.ts';
import { home, show, whenIdleOn } from '../ui/screen.ts';
import { showSetup, turkeyNames } from '../ui/setup.ts';
import { showPass, starButton } from '../ui/star-pass.ts';
import { cancelRoster, prepareThumbnail, queueRoster } from './art.ts';
import { prepareStartingLine } from './starting-line.ts';
import { connection } from './connection.ts';
import { createLobby } from './lobby.ts';
import { prepareResults } from './snow-podium.ts';
import type { Message } from './protocol.ts';
import { raceTick, inputHistoryTicks, replay, type Input } from './replay.ts';
import { closestRival, type Race, type Runner } from './standings.ts';
import { visitLobby } from './visit.ts';

type Seat = { key?: string; kids?: boolean; banked?: number };

export function startFamily() {
  const host = location.pathname === '/host';
  const tv = ['/live', '/dashboard'].includes(location.pathname);
  if (!tv) AudioGame.prepare();
  const ticket = !host && !tv && /^#visit=([a-z0-9]{20})$/.exec(location.hash)?.[1];
  const storage = host ? 'dgs-host' : ticket ? 'dgs-seat-' + ticket : 'dgs-guest';
  let seat: Seat = {};
  try {
    if (!tv) seat = JSON.parse(sessionStorage.getItem(storage) || '{}') || {};
  } catch {}
  function save() {
    try {
      sessionStorage.setItem(storage, JSON.stringify(seat));
    } catch {}
  }

  document.title =
    'Don’t Get Stuffed! · ' + (tv ? 'Live scores' : host ? 'Host a family race' : 'Join a family race');
  stage.classList.add('family');
  const banner = document.createElement('div');
  banner.id = 'linkStatus';
  banner.setAttribute('role', 'status');
  banner.hidden = true;
  stage.append(banner);
  let timer = 0;
  function status(text: string, persistent = false) {
    clearTimeout(timer);
    banner.hidden = !text;
    banner.textContent = text;
    if (text && !persistent) timer = window.setTimeout(() => status(''), 3800);
  }
  const ticker = document.createElement('div');
  ticker.id = 'raceTicker';
  ticker.hidden = true;
  ticker.innerHTML = '<b></b><span></span>';
  $('touch').append(ticker);

  let me: number | null = null,
    address = '',
    board: Race,
    round = 0;
  let director = false,
    editing = false,
    playing = false;
  let passStatus = ticket ? 'Linking your Star pass…' : '';
  const players = new Map<number, Runner>();
  const path = tv ? '/display' : host ? '/host-socket' : '/race';
  const link = connection(
    path,
    () => seat.key,
    receive,
    (text) => {
      status(text, true);
      const button = document.querySelector<HTMLButtonElement>('#start');
      if (button) button.disabled = !link.online();
    },
  );
  const { send } = link;
  const elapsed = () => link.now() - board.startAt;
  // A disconnect can strand a move just sent as well as a release made
  // while offline. The host's ordered log tells us how many it received.
  const recentLimit = 32;
  const maxCatchUpSeconds = 0.25;
  let recent: Input[] = [],
    inputCount = 0;
  function resumeRace(message: Extract<Message, { type: 'welcome' }>) {
    // Only a reconnect echoes the hello time. Never retry an input
    // rejected by the host or carry it into another seat or round.
    const { log } = message;
    if (message.echo === undefined || !log || !playing) return false;
    if (message.key !== seat.key || message.me !== me || !players.get(me)?.hp) return false;
    if (board.phase !== 'racing' || board.round !== round || game.run?.code !== board.code) return false;

    const first = inputCount - recent.length;
    if (log.length < first || log.length > inputCount) return false;
    // If the accepted moves disagree, the host's replay takes precedence.
    for (let i = first; i < log.length; i++) {
      const [tick, action] = recent[i - first];
      if (tick !== log[i][0] || action !== log[i][1]) return false;
    }
    const now = raceTick(elapsed());
    const oldest = now - inputHistoryTicks;
    for (const [tick, action] of recent.slice(log.length - first)) {
      if (tick < oldest || tick < (log.at(-1)?.[0] ?? 0)) continue;
      send({ type: 'input', round, tick, action });
      log.push([tick, action]);
    }
    // A brief outage leaves the local simulation running. Keep the controls,
    // camera and notices if one normal catch-up frame can cover the gap.
    return (
      log.length === inputCount &&
      game.screen === 'play' &&
      Math.abs(now - game.run.ticks) <= raceTick(maxCatchUpSeconds * 1000)
    );
  }
  const remaining = () => Math.max(0, -elapsed() / 1000);
  const hostOnly = () => send({ type: me ? 'edit' : 'join', dashboard: true });
  const render = createLobby({
    host,
    tv,
    send,
    hostOnly,
    edit() {
      if (board.phase !== 'waiting' || players.get(me!)?.ready) return;
      editing = true;
      showSetup();
    },
  });

  function picker(choose: (look: number) => void) {
    $('explain').hidden = true;
    $('courseCode').value = '';
    const start = document.querySelector<HTMLButtonElement>('#start')!;
    start.disabled = !link.online();
    if (board?.phase === 'waiting') prepareStartingLine(start, board.players);
    start.innerHTML =
      editing && !director
        ? icon('tick') + 'Save changes'
        : icon('flag') + (host && !editing ? 'Host &amp; race' : 'Join race');
    if (host && !editing) {
      start.insertAdjacentHTML('afterend', action('hostOnly', 'Host only', 'trophy', 'small'));
      $('hostOnly').onclick = hostOnly;
    } else {
      start.insertAdjacentHTML('beforebegin', starButton());
      $('starLink').onclick = () => showPass();
      $('starLink').addEventListener('packed', (event) => {
        const look = (event as CustomEvent<number | null>).detail;
        if (look != null) choose(look);
      });
    }
  }
  function adopt(player: Runner) {
    game.nickname = player.name;
    game.hat = player.look;
    game.kids = seat.kids !== false;
    game.classicPlayer = game.kids ? null : Scores.id(player.name);
  }
  function lobby() {
    playing = false;
    ticker.hidden = true;
    game.run = null;
    render(board, me, address, remaining(), director);
  }
  function showRank(player: Runner) {
    const other = closestRival(board.players, player);
    const place = '#' + player.rank + ' / ' + board.players.length;
    const gap = other && Math.abs(other.score - player.score);
    const rival = other
      ? other.name +
        (gap ? ' · ' + gap + (other.score > player.score ? ' ahead' : ' behind') : ' · tied')
      : '';
    if (ticker.firstChild!.textContent !== place) ticker.firstChild!.textContent = place;
    if (ticker.lastChild!.textContent !== rival) ticker.lastChild!.textContent = rival;
    if (ticker.hidden) ticker.hidden = false;
  }
  function begin(player: Runner, log: Input[] = []) {
    if (audioPanel.open) audioPanel.close();
    round = board.round;
    recent = log.slice(-recentLimit);
    inputCount = log.length;
    playing = true;
    game.bestToBeat = 0;
    const run = resetTrack(game.hat, Chase.course(board.code, game.kids)!, false);
    replay(run, log).advance(raceTick(elapsed()));
    if (run.ended) return lobby();
    timing.count = remaining() * 0.67;
    show(timing.count > 0 ? 'count' : 'play', '', 'Round ' + round + ' on course ' + board.code);
    if (timing.count > 0) AudioGame.sfx('tick');
    showRank(player);
  }
  function refresh(log?: Input[]) {
    cancelRoster();
    if (tv) return lobby();
    if (me === null) return;
    const player = players.get(me);
    if (editing && board.phase === 'waiting' && (director || (player && !player.ready))) return;
    editing = false;
    if (player && (log || round !== board.round)) adopt(player);
    if (board.phase === 'racing' && player?.hp) {
      if (round !== board.round || log) begin(player, log);
      else showRank(player);
      return;
    }
    if (playing && board.phase !== 'waiting') {
      if (!document.hidden && player && !player.hp) caughtByHost();
      if (board.phase === 'results') {
        const final = board;
        whenIdleOn('end', () => {
          if (board === final) prepareResults(final, me);
        });
      }
      return;
    }
    if (board.phase === 'waiting') {
      round = 0;
      game.record = null;
      resetNotices();
    }
    lobby();
  }
  function receive(message: Message) {
    switch (message.type) {
      case 'welcome':
      case 'board': {
        const waiting = board?.phase === 'waiting' && game.screen === 'lobby';
        board = message.board;
        players.clear();
        for (const p of board.players) players.set(p.id, p);
        // Apply every snapshot to the model, but lay out only the latest
        // roster in a burst. A welcome, ready change or race start wins immediately.
        if (message.type === 'board' && waiting && board.phase === 'waiting') {
          queueRoster(() => {
            if (game.screen === 'lobby') refresh();
          });
          return;
        }
        if (message.type === 'board') return refresh();
        if (resumeRace(message)) return refresh();
        me = message.me ?? null;
        address = message.joinURL;
        director = !!message.dashboard;
        if (me && seat.key !== message.key) {
          seat = { key: message.key, kids: game.kids };
          save();
        }
        if (message.saved) {
          if (!banner.hidden) status('');
          editing = false;
          if (!director) {
            Scores.remember(game.nickname, game.hat);
            seat.kids = game.kids;
            save();
          }
        }
        if (me === null && !tv) {
          seat = {};
          save();
          if (game.screen !== 'setup' || editing) {
            editing = playing = false;
            ticker.hidden = true;
            game.run = null;
            if (!Scores.recent.length) {
              game.nickname = turkeyNames('');
              game.hat = Scores.look ?? seed() % 720;
            }
            showSetup();
          }
        }
        return refresh(message.log ?? []);
      }
      case 'readyList': {
        if (board?.phase !== 'waiting' || board.round !== message.round) return;
        const ready = new Set(message.ids);
        for (const player of board.players) player.ready = ready.has(player.id);
        return refresh();
      }
      case 'standings':
        if (board?.phase !== 'racing' || board.round !== message.round || (!me && !tv)) return;
        for (const [index, [id, hp, score, rank, biscuits]] of message.rows.entries()) {
          const player = players.get(id);
          if (!player) return;
          Object.assign(player, { hp, score, rank, biscuits });
          board.players[index] = player;
        }
        return refresh();
      case 'finish':
        if (me && seat.banked !== board.round) {
          bankResult(message.result, message.feats);
          seat.banked = board.round;
          save();
        }
        return;
      case 'left':
        me = null;
        seat = {};
        save();
        editing = playing = director = false;
        ticker.hidden = true;
        classicGate.close();
        home();
        showSetup();
        return;
      case 'error': {
        const start = document.querySelector<HTMLButtonElement>('#start');
        if (start) start.disabled = false;
        status(message.message);
      }
    }
  }

  game.family = {
    get playing() {
      return playing;
    },
    get editing() {
      return editing;
    },
    get passStatus() {
      return passStatus;
    },
    picker,
    remaining,
    join() {
      if (!link.online()) return status('Waiting for the host…', true);
      const start = document.querySelector<HTMLButtonElement>('#start')!;
      // Block repeat submissions immediately. Let the disabled filter
      // replace the pressed colour on the next frame, off the click path.
      start.classList.add('pressed');
      start.disabled = true;
      send({ type: editing ? 'edit' : 'join', name: game.nickname, look: game.hat });
      requestAnimationFrame(() => start.classList.remove('pressed'));
      // The player may have changed outfits while the picker was open.
      if (!reduced && !view.steady) {
        const look = game.hat;
        whenIdleOn('setup', () => prepareThumbnail(look));
      }
    },
    cancelEdit() {
      editing = false;
      const player = players.get(me!);
      if (player) adopt(player);
      status('');
      lobby();
    },
    input(action) {
      if (!playing || game.screen !== 'play' || !game.run || game.run.ended) return;
      const tick = game.run.ticks;
      if (recent.length === recentLimit) recent.shift();
      recent.push([tick, action]);
      inputCount++;
      if (link.online()) send({ type: 'input', round, tick, action });
    },
    delta: () =>
      Math.max(0, Math.min(maxCatchUpSeconds, elapsed() / 1000 - game.run!.time - timing.acc)),
    finish() {
      if (!players.get(me!)?.hp) lobby();
    },
  };
  show('lobby');
  if (ticket)
    visitLobby(ticket, link.connect, (text) => {
      passStatus = text || 'Linked. Your biscuits and outfits are saved in the original game.';
      if (text) status(text);
      const label = findElement('passStatus');
      if (label) label.textContent = passStatus;
    });
  else link.connect();
}
