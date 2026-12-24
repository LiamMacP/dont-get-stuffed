import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { argv, env } from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';

function checkPull(pr, repo, sha, base) {
  if (
    pr.state !== 'open' ||
    pr.draft ||
    pr.head.repo?.full_name !== repo ||
    pr.head.ref !== 'main' ||
    pr.head.sha !== sha ||
    pr.base.ref !== 'gh-pages' ||
    pr.base.sha !== base
  )
    throw new Error('Expected an open, non-draft release PR with unchanged branches. Start a new run.');
}

export function prepare({ api, repo, sha }) {
  if (api('branches/main').commit.sha !== sha)
    throw new Error('main has moved. Start a new release from main.');
  const base = api('branches/gh-pages').commit.sha;
  if (api('compare/' + base + '...' + sha + '?per_page=1').ahead_by === 0) {
    const latest = api('releases/latest');
    if (latest.target_commitish !== base)
      throw new Error(
        'gh-pages already contains main. Check the last Pages run and retry it if needed.',
      );
    return { published: latest.html_url };
  }
  const owner = repo.split('/')[0];
  const [existing] = api('pulls?state=open&base=gh-pages&head=' + owner + ':main');
  const pr =
    existing ??
    api('pulls', 'POST', {
      title: 'chore(release): publish the latest game from main',
      head: 'main',
      base: 'gh-pages',
      body:
        'Release the solo site and combined download after both required checks pass. ' +
        'Pages verifies live gameplay and saved scores before publishing the ZIP.',
    });
  checkPull(pr, repo, sha, base);
  return { pr: pr.number, base };
}

export async function merge({ api, repo, sha, pr, base, wait = delay }) {
  // Allow time for GitHub to record the required checks, including a concurrent main build.
  for (let attempt = 0; attempt < 36; attempt++) {
    const pull = api('pulls/' + pr);
    checkPull(pull, repo, sha, base);
    if (pull.mergeable === false) throw new Error('The release PR has conflicts.');
    const { check_runs: checks } = api('commits/' + sha + '/check-runs?filter=latest&per_page=100');
    const passed = (name) =>
      checks.find((check) => check.name === name && check.app?.slug === 'github-actions')?.conclusion ===
      'success';
    if (passed('Check main') && passed('Check PR into gh-pages') && pull.mergeable === true) {
      const merged = api('pulls/' + pr + '/merge', 'PUT', {
        sha,
        merge_method: 'merge',
        commit_title: 'chore(release): publish main at ' + sha.slice(0, 7) + ' (#' + pr + ')',
      });
      if (!merged.merged) throw new Error('GitHub did not merge the release PR.');
      return merged.sha;
    }
    await wait(10000);
  }
  throw new Error('Release PR #' + pr + ' is still blocked. Check its required checks and discussions.');
}

if (import.meta.main) {
  const repo = env.GITHUB_REPOSITORY;
  const sha = env.GITHUB_SHA;
  function api(path, method = 'GET', data) {
    const args = ['api', 'repos/' + repo + '/' + path, '--method', method];
    if (data) args.push('--input', '-');
    return JSON.parse(
      execFileSync('gh', args, {
        input: JSON.stringify(data),
        encoding: 'utf8',
        maxBuffer: 8 * 1024 * 1024,
      }),
    );
  }
  const summary = (line) => appendFileSync(env.GITHUB_STEP_SUMMARY, line + '\n');
  if (argv[2] === 'prepare') {
    const { pr, base, published } = prepare({ repo, sha, api });
    if (published) summary('Already released. [View the latest download](' + published + ')');
    else {
      summary('[Release PR #' + pr + '](https://github.com/' + repo + '/pull/' + pr + ')');
      appendFileSync(env.GITHUB_OUTPUT, 'pr=' + pr + '\nbase=' + base + '\n');
    }
  } else if (argv[2] === 'merge') {
    const merged = await merge({ repo, sha, api, pr: env.PR, base: env.BASE });
    appendFileSync(env.GITHUB_OUTPUT, 'merged=' + merged + '\n');
  } else throw new Error('Expected prepare or merge.');
}
