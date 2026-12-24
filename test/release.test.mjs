import assert from 'node:assert/strict';
import test from 'node:test';
import { merge, prepare } from '../scripts/release.mjs';

function fixture() {
  const repo = 'owner/game';
  const pull = {
    number: 64,
    state: 'open',
    head: { repo: { full_name: repo }, ref: 'main', sha: 'tip' },
    base: { ref: 'gh-pages', sha: 'live' },
    mergeable: true,
  };
  const writes = [];
  const responses = {
    'branches/main': { commit: { sha: 'tip' } },
    'branches/gh-pages': { commit: { sha: 'live' } },
    'compare/live...tip?per_page=1': { ahead_by: 1 },
    'releases/latest': { target_commitish: 'live', html_url: 'download' },
    'pulls?state=open&base=gh-pages&head=owner:main': [],
    pulls: pull,
    'pulls/64': pull,
    'commits/tip/check-runs?filter=latest&per_page=100': {
      check_runs: ['Check main', 'Check PR into gh-pages'].map((name) => ({
        name,
        app: { slug: 'github-actions' },
        conclusion: 'success',
      })),
    },
    'pulls/64/merge': { merged: true, sha: 'deployed' },
  };
  function api(path, method = 'GET', data) {
    assert.ok(Object.hasOwn(responses, path), path);
    if (method !== 'GET') writes.push({ path, method, data });
    return responses[path];
  }
  const context = { api, repo, sha: 'tip', wait: async () => {} };
  return { pull, writes, responses, context };
}

test('release opens main into gh-pages and pins the merge to the checked commit', async () => {
  const { context, writes, responses } = fixture();
  const release = prepare(context);
  assert.deepEqual(release, { pr: 64, base: 'live' });
  assert.equal(writes[0].method, 'POST');
  assert.equal(writes[0].data.head, 'main');
  assert.equal(writes[0].data.base, 'gh-pages');
  const [main] = responses['commits/tip/check-runs?filter=latest&per_page=100'].check_runs;
  main.conclusion = null;
  context.wait = async () => {
    assert.equal(writes.length, 1);
    main.conclusion = 'success';
  };
  assert.equal(await merge({ ...context, ...release }), 'deployed');
  assert.equal(writes[1].path, 'pulls/64/merge');
  assert.equal(writes[1].method, 'PUT');
  assert.equal(writes[1].data.sha, 'tip');
  assert.equal(writes[1].data.merge_method, 'merge');
});

test('repeat release reports the existing download and flags an incomplete deployment', () => {
  const { context, responses, writes } = fixture();
  responses['compare/live...tip?per_page=1'].ahead_by = 0;
  assert.deepEqual(prepare(context), { published: 'download' });
  responses['releases/latest'].target_commitish = 'old';
  assert.throws(() => prepare(context), /last Pages run/);
  assert.deepEqual(writes, []);
});

test('release reuses the open PR and refuses a stale dispatch, draft or fork', () => {
  const { context, responses, pull, writes } = fixture();
  responses['pulls?state=open&base=gh-pages&head=owner:main'].push(pull);
  assert.equal(prepare(context).pr, 64);
  assert.throws(() => prepare({ ...context, sha: 'old' }), /main has moved/);
  pull.draft = true;
  assert.throws(() => prepare(context), /non-draft/);
  pull.draft = false;
  pull.head.repo.full_name = 'fork/game';
  assert.throws(() => prepare(context), /unchanged branches/);
  assert.deepEqual(writes, []);
});

test('a changed, conflicted or blocked release PR cannot merge', async () => {
  for (const change of [
    (pr) => (pr.head.sha = 'new'),
    (pr) => (pr.base.sha = 'new'),
    (pr) => (pr.base.ref = 'other'),
    (pr) => (pr.state = 'closed'),
    (pr) => (pr.mergeable = false),
    (pr) => (pr.mergeable = null),
  ]) {
    const { context, pull, writes } = fixture();
    change(pull);
    await assert.rejects(merge({ ...context, pr: 64, base: 'live' }), /unchanged|conflicts|blocked/);
    assert.deepEqual(writes, []);
  }
});

test('both GitHub Actions checks must succeed, even when the branches can merge', async () => {
  for (const index of [0, 1]) {
    for (const override of [{ conclusion: 'skipped' }, { conclusion: 'failure' }, { app: null }]) {
      const { context, responses, writes } = fixture();
      const checks = responses['commits/tip/check-runs?filter=latest&per_page=100'].check_runs;
      Object.assign(checks[index], override);
      await assert.rejects(merge({ ...context, pr: 64, base: 'live' }), /blocked/);
      assert.deepEqual(writes, []);
    }
  }
});
