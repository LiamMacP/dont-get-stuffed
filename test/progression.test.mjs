import assert from 'node:assert/strict';
import test from 'node:test';
import { Chase } from '../src/engine/chase.ts';
import { Medals } from '../src/progression/achievements.ts';
import { createScores } from '../src/progression/scores.ts';
import { Wardrobe } from '../src/progression/wardrobe.ts';

function savedGame(initial, source) {
  const values = new Map([['dgs-endless-v1', JSON.stringify(initial)]]);
  const storage = () => ({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  });
  return () => createScores({ storage, source });
}

test('a pre-shop score funds a purchase once and the outfit survives reload', () => {
  const load = savedGame(
    {
      kids: [{ name: 'Gobbles', player: 0, score: 350, metres: 100, cookies: 25, time: 11 }],
    },
    'local00001',
  );
  const scores = load();
  assert.equal(scores.balance, 25);
  assert.ok(scores.buy('toque'));
  const chef = Wardrobe.index({ coat: 0, face: 0, hat: 6, colour: 0 });
  scores.remember('Gobbles', chef);
  const restored = load();
  assert.equal(restored.look, chef);
  assert.equal(restored.balance, 5);
  assert.equal(restored.best(true, 'gobbles').score, 350);
  assert.equal(restored.buy('toque'), false);
});

test('rank, best and medals stay current across ties, other tabs and resets', () => {
  const load = savedGame({}, 'local00001');
  const a = load(),
    b = load();
  const run = Chase.newRun(Chase.course('SPROUT'), 0);
  const submit = (tab, name, score) =>
    tab.submit(true, name, { ...Chase.result(run), metres: score, score }, run.feats);
  assert.equal(submit(a, 'Éclair', 100).rank, 1);
  assert.equal(submit(a, 'Holly', 150).rank, 1);
  assert.equal(submit(a, 'Ivy', 100).rank, 2);
  assert.equal(submit(a, 'Pip', 20).rank, 4);
  assert.equal(a.rank(true, 90), 4);
  assert.deepEqual(
    a.rows(true).map((row) => row.name),
    ['Holly', 'Éclair', 'Ivy', 'Pip'],
  );
  assert.equal(a.progress('Éclair').runs, 1);
  assert.equal(submit(b, ' E\u0301clair ', 150).rank, 1);
  a.restore();
  assert.equal(a.best(true, 'éclair').score, 150);
  assert.equal(a.progress('Éclair').runs, 2);
  assert.deepEqual(
    a.rows(true).map((row) => row.score),
    [150, 150, 100, 20],
  );
  assert.equal(a.rank(true, 100), 3);
  assert.equal(a.rank(true, 0), 5);
  assert.equal(submit(a, 'Éclair', 75).best, 150);
  assert.equal(submit(a, 'Éclair', 200).best, 200);
  assert.equal(a.best(true, 'Éclair').score, 200);
  b.clearBoards();
  a.restore();
  assert.equal(a.best(true, 'Éclair'), undefined);
  assert.equal(a.progress('Éclair').runs, 4);
  b.clearGame();
  a.restore();
  assert.deepEqual(a.progress('Éclair'), {});
});

test('clearing legacy tables preserves both best runs and the highest duplicate once', () => {
  const score = (name, metres) => ({ name, player: 0, metres, score: metres, time: 10, cookies: 0 });
  const load = savedGame({
    kids: [score('Pip', 10), score('PIP', 200)],
    classic: [score('pip', 70)],
  });
  const scores = load();
  assert.equal(scores.best(true, 'Pip').score, 200);
  scores.clearBoards();
  const stats = load().progress('Pip');
  assert.equal(stats.runs, 2);
  assert.equal(stats.allMetres, 270);
});

test('an unchanged name and outfit skip writing the whole save', () => {
  let stored = null,
    writes = 0;
  const scores = createScores({
    storage: () => ({
      getItem: () => stored,
      setItem(_, value) {
        stored = value;
        writes++;
      },
    }),
  });
  scores.remember('Pip', 0);
  scores.remember(' Pip ', 0);
  assert.equal(writes, 1);
  scores.remember('Pip', 1);
  scores.remember('PIP', 1);
  assert.equal(writes, 3);
  assert.deepEqual(scores.recent, [{ name: 'PIP', player: 1 }]);
});

test('a round trip by Star pass preserves purchases and never duplicates biscuits', () => {
  const home = savedGame({ balance: 35 }, 'home000001')();
  const away = savedGame({ balance: 0 }, 'away000001')();
  const outbound = home.snapshot();
  assert.deepEqual(away.applySnapshot(outbound), { changed: true });
  assert.ok(away.buy('toque'));
  const returning = away.snapshot();
  assert.deepEqual(home.applySnapshot(returning), { changed: true });
  assert.deepEqual(home.applySnapshot(returning), { changed: false });
  assert.equal(home.balance, 15);
  assert.ok(home.owns('toque'));
  assert.ok(home.importStars('incomplete').error);
  assert.equal(home.balance, 15);
});

test('leaving early keeps newly earned medals without banking a score, run or biscuits', () => {
  const load = savedGame({}, 'local00001');
  const scores = load();
  const watch = Medals.watch(scores.progress('Gobbles'));
  const run = Chase.newRun(Chase.course('SPROUT'), 0);
  Object.assign(run, { metres: 5000, cookies: 12, score: 5120 });
  watch.check(run);
  scores.keepMedals('Gobbles', watch.won);
  const restored = load();
  const stats = restored.progress('Gobbles');
  assert.ok(Medals.list(stats).some((m) => m.title === 'Catch Me in January'));
  assert.equal(stats.runs ?? 0, 0);
  assert.equal(stats.allMetres ?? 0, 0);
  assert.equal(restored.balance, 0);
  assert.deepEqual(restored.rows(true), []);
});

test('personal bests are per mode and clearing the boards keeps purchases and progress', () => {
  const load = savedGame({}, 'local00001');
  const scores = load();
  const run = Chase.newRun(Chase.course('SPROUT'), 0);
  function submit(kids, name, cookies) {
    const result = { ...Chase.result(run), metres: 100, time: 12, cookies, score: 100 + 10 * cookies };
    return scores.submit(kids, name, result, run.feats);
  }
  submit(true, 'Gobbles', 20);
  assert.equal(submit(true, ' gobbles ', 3).improved, false);
  submit(false, 'Gobbles', 6);
  assert.equal(scores.rows(true).length, 1);
  assert.equal(scores.best(true, 'Gobbles').score, 300);
  assert.equal(scores.best(false, 'Gobbles').score, 160);
  assert.equal(scores.balance, 29);
  assert.ok(scores.buy('toque'));
  assert.ok(scores.clearBoards());

  const restored = load();
  assert.deepEqual(restored.rows(true), []);
  assert.deepEqual(restored.rows(false), []);
  assert.equal(restored.progress('Gobbles').runs, 3);
  assert.equal(restored.balance, 9);
  assert.ok(restored.owns('toque'));
  assert.ok(restored.clearGame());
  const fresh = load();
  assert.equal(fresh.balance, 0);
  assert.equal(fresh.owns('toque'), false);
  assert.deepEqual(fresh.profiles, []);
});

test('Escape has separate records for each mode and shares medals and biscuits with Endless', () => {
  const load = savedGame(
    { kids: [{ name: 'Gobbles', player: 0, metres: 100, time: 11, cookies: 3, score: 130 }] },
    'local00001',
  );
  const scores = load();
  const run = Chase.newRun(Chase.course('SPROUT'), 0, false, 'escape');
  const result = {
    ...Chase.result(run),
    metres: 5000,
    cookies: 10,
    time: 206.47,
    score: 5100,
    escaped: true,
  };
  scores.submit(true, 'Gobbles', result, run.feats);
  scores.submit(false, 'Gobbles', { ...result, cookies: 13, score: 5130 }, run.feats);
  const restored = load();
  assert.equal(restored.best(true, 'Gobbles').score, 130);
  assert.equal(restored.best(true, 'Gobbles', 'escape').score, 5100);
  assert.equal(restored.best(false, 'Gobbles', 'escape').score, 5130);
  assert.equal(restored.rank(true, 5000, 'escape'), 2);
  assert.deepEqual(restored.rows(false), []);
  restored.clearBoards();
  assert.deepEqual(load().rows(true, 'escape'), []);
  assert.deepEqual(load().rows(false, 'escape'), []);
  assert.equal(load().progress('Gobbles').runs, 3);
  assert.equal(load().balance, 26);
});

test('blocked browser storage still allows session scores and a portable Star pass', () => {
  const scores = createScores({
    source: 'local00001',
    storage: () => {
      throw new Error('Storage unavailable');
    },
  });
  const run = Chase.newRun(Chase.course('SPROUT'), 0);
  for (let t = 0; t < 1200 && !run.ended; t++) Chase.tick(run, () => {});
  scores.submit(true, 'Gobbles', Chase.result(run), run.feats);
  assert.equal(scores.saved, false);
  assert.equal(scores.best(true, 'Gobbles').score, 119);
  const restored = savedGame({}, 'away000001')();
  assert.deepEqual(restored.importStars(scores.starPass()), { changed: true });
  assert.equal(restored.balance, 6);
});
