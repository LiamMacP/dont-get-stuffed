import { execFileSync } from 'node:child_process';
import { env } from 'node:process';

const unsuccessful = ['timed_out', 'cancelled', 'failure'];

function timedOut(run, job, api) {
  if (!unsuccessful.includes(job.conclusion)) return false;
  if (run.conclusion === 'timed_out' || job.conclusion === 'timed_out') return true;
  // The runner reports a job time limit as "cancelled" too. GitHub adds
  // this annotation for a timeout, but not a manual or superseded run.
  const annotations = api('check-runs/' + job.id + '/annotations?per_page=100');
  return annotations.some(
    (note) =>
      note.path === '.github' &&
      note.annotation_level === 'failure' &&
      note.message.startsWith('The job has exceeded the maximum execution time of '),
  );
}

function currentRevision(run, job, api) {
  if (run.event === 'push') {
    return (
      run.head_branch === 'main' &&
      job.name === 'Check main' &&
      api('branches/main').commit.sha === run.head_sha
    );
  }
  if (run.event !== 'pull_request' || !run.head_repository) return false;
  const head = run.head_repository.owner.login + ':' + run.head_branch;
  // A completed run can have an empty pull_requests array, especially for forks.
  const pulls = api('pulls?state=open&head=' + encodeURIComponent(head));
  return pulls.some(
    (pr) =>
      pr.state === 'open' &&
      pr.head.repo?.id === run.head_repository.id &&
      pr.head.sha === run.head_sha &&
      job.name === 'Check PR into ' + pr.base.ref,
  );
}

export function retryCheck(id, api) {
  const path = 'actions/runs/' + id;
  const run = api(path);
  if (
    run.path !== '.github/workflows/ci.yml' ||
    run.status !== 'completed' ||
    run.run_attempt !== 1 ||
    !unsuccessful.includes(run.conclusion)
  )
    return false;
  const { jobs } = api(path + '/attempts/1/jobs');
  if (jobs.length !== 1 || !timedOut(run, jobs[0], api) || !currentRevision(run, jobs[0], api))
    return false;
  api(path + '/rerun', 'POST');
  return true;
}

if (import.meta.main) {
  const retry = retryCheck(env.CI_RUN_ID, (path, method = 'GET') => {
    const result = execFileSync(
      'gh',
      ['api', '--method', method, 'repos/' + env.GITHUB_REPOSITORY + '/' + path],
      { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
    );
    return result ? JSON.parse(result) : null;
  });
  globalThis.console.log(
    retry
      ? 'Requested a fresh CI run for the timed-out revision.'
      : 'No current first-attempt timeout to retry.',
  );
}
