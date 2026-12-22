import assert from 'node:assert/strict';
import test from 'node:test';
import { createStandings } from '../src/family/standings.ts';

function race(scores, phase = 'racing', round = 3) {
  const players = scores
    .map((score, i) => ({
      id: i + 1,
      name: ['Wing Crosby', 'Gravy Dave', 'Cran Barry'][i] ?? 'Turk ' + i,
      score,
      hp: 2,
      online: true,
    }))
    .sort((a, b) => b.score - a.score);
  for (const p of players) p.rank = 1 + players.findIndex((other) => other.score === p.score);
  return { players, phase, round, code: 'SPROUT' };
}

test('the TV tracks the point gap, a tie and a change of leader across live updates', () => {
  const update = createStandings();
  const first = update(race([2510, 2480, 2430]), 0, 0);
  assert.equal(first.title, 'Live scores');
  assert.equal(first.gap, '30 pts');
  assert.equal(first.caption, 'to tie');
  const tie = update(race([2510, 2510, 2430]), 0, 200);
  assert.equal(tie.title, 'Joint leaders');
  assert.equal(tie.gap, 'Tied!');
  const pass = race([2524, 2534, 2444]);
  const overtaking = update(pass, 0, 400);
  assert.equal(overtaking.title, 'Gravy Dave leads!');
  assert.equal(overtaking.gap, '10 pts');
  assert.equal(overtaking.caption, 'ahead');
  assert.equal(update(pass, 0, 3500).title, 'Live scores');
  assert.equal(update(race([10, 0], 'racing', 4), 0, 3600).title, 'Live scores');
});

test('a caught leader keeps first place and disconnected runners still count until caught', () => {
  const state = race([200, 141, 41]);
  state.players[0].hp = 0;
  state.players[1].online = false;
  const live = createStandings()(state, 0, 0);
  assert.equal(live.featured[0].id, 1);
  assert.equal(live.info, '2 running');
  assert.equal(live.rows[0].rank, 3);
});

test('countdowns and three-way ties show everyone together, including joint winners', () => {
  const update = createStandings();
  assert.equal(update(race([0, 0, 0]), 2.1, 0).title, 'Starting in 3…');
  for (const phase of ['racing', 'results']) {
    const tied = update(race([500, 500, 500, 490], phase), 0, 3100);
    assert.equal(tied.title, phase === 'results' ? 'Joint winners!' : 'Joint leaders');
    assert.equal(tied.featured.length, 0);
    assert.deepEqual(
      tied.rows.map((p) => p.rank),
      [1, 1, 1, 4],
    );
  }
});

test('the podium cuts no shared place in half and also works for one or two turkeys', () => {
  for (const [scores, n] of [
    [[6], 1],
    [[6, 4], 2],
    [[6, 6, 3], 2],
    [[6, 5, 4, 4], 2],
    [[6, 5, 4, 3], 3],
  ]) {
    const results = createStandings()(race(scores, 'results'), 0, 0);
    assert.equal(results.featured.length, n);
    assert.equal(results.info, 'Round 3');
    assert.equal(results.rows.length, scores.length - n);
    assert.equal(results.title, scores[0] === scores[1] ? 'Joint winners!' : 'Wing Crosby wins!');
  }
});
