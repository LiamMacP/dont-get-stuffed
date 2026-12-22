import assert from 'node:assert/strict';
import test from 'node:test';
import { retryCheck } from '../scripts/retry-check.mjs';

function incident() {
  // GitHub cancelled the runner while installing Chromium for PR #52.
  const repo = { id: 12, owner: { login: 'owner' } };
  const run = {
    event: 'pull_request',
    path: '.github/workflows/ci.yml',
    head_repository: repo,
    head_branch: 'main',
    head_sha: 'current',
    run_attempt: 1,
    status: 'completed',
    conclusion: 'cancelled',
  };
  const job = { id: 7, name: 'Check PR into gh-pages', conclusion: 'cancelled' };
  const notes = [
    {
      path: '.github',
      annotation_level: 'failure',
      message: 'The job has exceeded the maximum execution time of 5m0s',
    },
    { path: '.github', annotation_level: 'failure', message: 'The operation was canceled.' },
  ];
  const pr = { state: 'open', head: { repo, sha: 'current' }, base: { ref: 'gh-pages' } };
  const branch = { commit: { sha: 'current' } };
  const writes = [];
  const responses = {
    'actions/runs/42': run,
    'actions/runs/42/attempts/1/jobs': { jobs: [job] },
    'check-runs/7/annotations?per_page=100': notes,
    'pulls?state=open&head=owner%3Amain': [pr],
    'branches/main': branch,
  };
  function retry() {
    return retryCheck(42, (path, method = 'GET') => {
      if (method !== 'GET') return writes.push([method, path]);
      assert.ok(Object.hasOwn(responses, path), path);
      return responses[path];
    });
  }
  return { run, job, pr, branch, notes, writes, retry };
}

test('a cancelled PR check with the runner timeout annotation gets one fresh attempt', () => {
  const { run, retry, writes } = incident();
  assert.equal(retry(), true);
  run.run_attempt = 2;
  assert.equal(retry(), false);
  assert.deepEqual(writes, [['POST', 'actions/runs/42/rerun']]);
});

test('explicit timeouts are retried on the current main push only', () => {
  const { run, job, branch, notes, writes, retry } = incident();
  run.event = 'push';
  job.name = 'Check main';
  run.conclusion = job.conclusion = 'timed_out';
  notes.length = 0;
  assert.equal(retry(), true);
  branch.commit.sha = 'newer';
  assert.equal(retry(), false);
  assert.equal(writes.length, 1);
});

test('manual cancellation, ordinary failures and completed successes stay final', () => {
  const { run, job, notes, writes, retry } = incident();
  notes.shift();
  assert.equal(retry(), false);
  run.conclusion = job.conclusion = 'failure';
  notes.push({ path: 'game.ts', annotation_level: 'failure', message: 'Test timed out' });
  assert.equal(retry(), false);
  run.conclusion = job.conclusion = 'success';
  assert.equal(retry(), false);
  assert.deepEqual(writes, []);
});

test('closed, updated and retargeted pull requests never restart old CI', () => {
  for (const change of [
    (p) => (p.state = 'closed'),
    (p) => (p.head.sha = 'newer'),
    (p) => (p.head.repo = { id: 92 }),
    (p) => (p.base.ref = 'main'),
  ]) {
    const { pr, writes, retry } = incident();
    change(pr);
    assert.equal(retry(), false);
    assert.deepEqual(writes, []);
  }
});

test('the retry workflow cannot rerun deployments or overlap a manual rerun', () => {
  const { run, retry, writes } = incident();
  run.status = 'in_progress';
  assert.equal(retry(), false);
  run.status = 'completed';
  run.path = '.github/workflows/pages.yml';
  assert.equal(retry(), false);
  assert.deepEqual(writes, []);
});
