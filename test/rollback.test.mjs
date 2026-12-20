import assert from 'node:assert/strict';
import test from 'node:test';
import { verifiedReleases } from '../scripts/pages-baseline.mjs';

const repo = 'owner/game';
const sha = (id) => String(id).padStart(40, '0');
function release(id, overrides = {}) {
  return {
    id,
    head_sha: sha(id),
    head_branch: 'gh-pages',
    head_repository: { full_name: repo },
    event: 'push',
    conclusion: 'success',
    updated_at: '2026-12-' + String(id).padStart(2, '0') + 'T12:00:00Z',
    ...overrides,
  };
}

const verified = [
  { name: 'Deploy the site', conclusion: 'success' },
  { name: 'Verify the live game', conclusion: 'success' },
];

test('a rollback skips failed releases and deployments that never passed live verification', () => {
  const runs = [
    release(7, { conclusion: 'failure' }),
    release(6, { conclusion: 'failure' }),
    release(5),
    release(4),
    release(3, { event: 'workflow_dispatch' }),
    release(2),
  ];
  const jobs = (id) => {
    if (id === 5) return [verified[0]];
    if (id === 4) return [verified[0], { name: 'Verify the live game', conclusion: 'skipped' }];
    return verified;
  };
  assert.deepEqual(verifiedReleases(repo, runs, jobs), { fallback: sha(3), previous: sha(2) });
});

test('only verified gh-pages runs in this repository can supply a fallback', () => {
  const runs = [
    release(8, { head_repository: { full_name: 'fork/game' } }),
    release(7, { head_branch: 'main' }),
    release(6, { event: 'pull_request' }),
    release(5, { head_sha: 'not-a-commit' }),
    release(4, { conclusion: 'cancelled' }),
  ];
  assert.throws(() => verifiedReleases(repo, runs, () => verified), /No verified Pages release/);
});

test('the latest successful completion wins, including a repeated deployment', () => {
  const runs = [release(3), release(2, { updated_at: '2026-12-05T12:00:00Z' })];
  assert.deepEqual(
    verifiedReleases(repo, runs, () => verified),
    { fallback: sha(2), previous: sha(3) },
  );
});

test('with one verified build, recovery uses its original parent for the save check', () => {
  assert.deepEqual(
    verifiedReleases(repo, [release(1)], () => verified),
    { fallback: sha(1), previous: 'HEAD^1' },
  );
});
