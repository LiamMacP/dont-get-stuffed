export type Runner = {
  id: number;
  name: string;
  look: number;
  host: boolean;
  ready: boolean;
  online: boolean;
  hp: number;
  score: number;
  rank: number;
  biscuits: number;
};
export type Race = {
  phase: 'waiting' | 'racing' | 'results';
  code: string;
  round: number;
  startAt: number;
  waiting: number;
  players: Runner[];
};

// Prefer the runner in front when the gaps on both sides are equal.
export function closestRival(players: Runner[], player: Runner) {
  const index = players.indexOf(player);
  const ahead = players[index - 1],
    behind = players[index + 1];
  return ahead && (!behind || ahead.score - player.score <= player.score - behind.score)
    ? ahead
    : behind;
}

// Use the host's order and shared places, even when a caught turkey is still winning.
function podium(players: Runner[]) {
  if (players[1]?.rank === 1) return 2;
  let count = Math.min(3, players.length);
  while (count && players[count]?.rank === players[count - 1].rank) count--;
  return count;
}

export function createStandings() {
  let round = -1;
  let leader: number | undefined;
  let passUntil = 0;
  return (race: Race, countdown: number, now: number) => {
    const { players } = race;
    const [first, second, third] = players;
    const final = race.phase === 'results';
    const starting = !final && countdown > 0;
    const tied = second?.rank === 1;
    if (round !== race.round || starting) {
      round = race.round;
      leader = undefined;
      passUntil = 0;
    }
    // The client mutates its rows on compact updates. Remember the last outright
    // leader by ID so a tie followed by a pass is still recognised.
    if (tied) passUntil = 0;
    else if (first && !final && !starting) {
      if (leader !== undefined && leader !== first.id) passUntil = now + 2400;
      leader = first.id;
    }

    const running = players.filter((player) => player.hp > 0).length;
    const info = final ? 'Round ' + round : running + ' running';
    let title = 'Live scores';
    if (starting) title = 'Starting in ' + Math.ceil(countdown) + '…';
    else if (tied) title = final ? 'Joint winners!' : 'Joint leaders';
    else if (first && final) title = first.name + ' wins!';
    else if (first && now < passUntil) title = first.name + ' leads!';

    // A third joint leader cannot be represented fairly by the two-up view.
    const count =
      starting || third?.rank === 1 ? 0 : final ? podium(players) : Math.min(2, players.length);
    const delta = second ? first.score - second.score : 0;
    const gap = tied ? 'Tied!' : delta + (delta === 1 ? ' pt' : ' pts');
    const caption = tied ? 'for first' : now < passUntil || !second?.hp ? 'ahead' : 'to tie';
    return { title, info, gap, caption, featured: players.slice(0, count), rows: players.slice(count) };
  };
}
