import { $, icon } from './dom.ts';
import { Medals } from '../progression/achievements.ts';
import { type Run, Chase } from '../engine/chase.ts';
import { Scores, game } from '../session.ts';

// Between the two action pads in landscape and just above them in portrait.
// Only change the DOM on a new notice. Route choices take priority and the
// queue uses chase time so pauses never eat a medal or skip a fork.
const trailNews = $('trailNews');
let notices: {
  watch: ReturnType<typeof Medals.watch>;
  next: number;
  until: number;
  kind: string;
  displayedAt: number;
  powerAt: number;
} | null = null;
export function resetNotices() {
  notices = null;
}
export function awardedIds() {
  return notices?.watch.won.map((m) => m.id) ?? [];
}
export function startNotices(r: Run) {
  trailNews.hidden = true;
  trailNews.replaceChildren();
  notices = r.practice
    ? null
    : {
        watch: Medals.watch(
          Scores.progress(game.nickname),
          Scores.best(r.kids, game.nickname, r.goal)?.score,
        ),
        next: 0,
        until: 0,
        kind: '',
        displayedAt: -1,
        powerAt: r.powerAt,
      };
}
export function savePins() {
  if (game.run && !game.run.practice && !game.record)
    Scores.keepMedals(game.nickname, notices?.watch.won);
}
export function updateNotices(r: Run) {
  const n = notices;
  if (!n) return;
  n.watch.check(r);
  if (Chase.finishing(r)) return;
  if (r.fork && r.fork.time - r.time <= 2.18) {
    if (n.kind === 'fork') return;
    if (n.kind === 'prize' && r.time - n.displayedAt < 0.9) n.next--;
    n.kind = 'fork';
    n.until = r.fork.time;
    const high = Chase.routes[r.fork.high].name,
      low = Chase.routes[r.fork.low].name;
    trailNews.innerHTML =
      '<div class="routeFork"><span>' +
      icon('up') +
      high +
      icon(r.fork.topPower) +
      '</span>' +
      '<span>' +
      icon('down') +
      low +
      icon(r.fork.bottomPower) +
      '</span></div>';
    $('announce').textContent =
      'Jump for ' +
      high +
      ' and a ' +
      r.fork.topPower +
      ', or stay low for ' +
      low +
      ' and a ' +
      r.fork.bottomPower +
      '.';
    trailNews.hidden = false;
    return;
  }
  if (n.kind === 'fork') {
    n.kind = 'arrival';
    n.until = r.time + 1.24;
    trailNews.innerHTML = '<div class="arrival">' + icon('flag') + Chase.routes[r.route].name + '</div>';
    return;
  }
  if (n.powerAt !== r.powerAt) {
    n.powerAt = r.powerAt;
    n.kind = 'power';
    n.until = r.time + 1.5;
    trailNews.innerHTML =
      '<div class="arrival">' +
      icon(r.power) +
      (r.power === 'shield' ? 'Shield · 1 hit' : 'Magnet · 8s') +
      '</div>';
    trailNews.hidden = false;
    return;
  }
  if (r.time < n.until) return;
  if (n.next < n.watch.won.length) {
    const medal = n.watch.won[n.next++];
    n.kind = 'prize';
    n.until = r.time + 2.05;
    n.displayedAt = r.time;
    trailNews.innerHTML =
      '<div class="medalFlash">' +
      icon('rosette') +
      '<div><small>New medal!</small><strong>' +
      medal.title +
      '</strong></div></div>';
    trailNews.hidden = false;
  } else if (n.kind) {
    n.kind = '';
    trailNews.hidden = true;
    trailNews.replaceChildren();
  }
}
