import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { env } from 'node:process';

export function verifiedReleases(repo, runs, jobsForRun) {
  const revisions = [];
  // A rerun can finish after a more recent push. Use completion order.
  for (const run of runs.toSorted((a, b) => b.updated_at.localeCompare(a.updated_at))) {
    if (
      run.conclusion !== 'success' ||
      run.head_branch !== 'gh-pages' ||
      run.head_repository?.full_name !== repo ||
      !['push', 'workflow_dispatch'].includes(run.event) ||
      !/^[0-9a-f]{40}$/.test(run.head_sha)
    )
      continue;
    const jobs = jobsForRun(run.id);
    const passed = (name) => jobs.some((job) => job.name === name && job.conclusion === 'success');
    // A successful publish alone doesn't tell us whether the game worked.
    if (passed('Deploy the site') && passed('Verify the live game')) revisions.push(run.head_sha);
    if (revisions.length === 2) break;
  }
  if (!revisions.length) throw new Error('No verified Pages release found. Stopping before publishing.');
  // The first verified build used its first parent for the save compatibility check.
  return { fallback: revisions[0], previous: revisions[1] ?? 'HEAD^1' };
}

if (import.meta.main) {
  const repo = env.GITHUB_REPOSITORY;
  const api = (path) =>
    JSON.parse(
      execFileSync('gh', ['api', 'repos/' + repo + '/' + path], {
        encoding: 'utf8',
        maxBuffer: 8 * 1024 * 1024,
      }),
    );
  if (api('branches/gh-pages').commit.sha !== env.GITHUB_SHA) {
    throw new Error('This run no longer targets the tip of gh-pages. Deploy the latest revision.');
  }
  const runs = api('actions/workflows/pages.yml/runs?branch=gh-pages&status=success&per_page=100');
  const { fallback, previous } = verifiedReleases(
    repo,
    runs.workflow_runs,
    (id) => api('actions/runs/' + id + '/jobs?filter=latest').jobs,
  );
  appendFileSync(env.GITHUB_OUTPUT, 'fallback=' + fallback + '\nprevious=' + previous + '\n');
}
