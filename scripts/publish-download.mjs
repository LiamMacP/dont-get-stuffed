import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { argv, env } from 'node:process';

const filename = 'Dont-Get-Stuffed.zip';
const site = 'https://stuffed.northernsoftware.co.uk/';

// Reserve existing tags (even those without a release) and other people's drafts.
function nextVersion(latest, refs, releases) {
  const match = /^(v\d+\.\d+\.)(\d+)$/.exec(latest.tag_name);
  if (!match) throw new Error('Expected Latest to have a vMAJOR.MINOR.PATCH tag.');
  const used = new Set(releases.map((r) => r.tag_name));
  for (const { ref } of refs) used.add(ref.slice('refs/tags/'.length));
  let patch = Number(match[2]);
  let tag;
  do {
    tag = match[1] + ++patch;
  } while (used.has(tag));
  return tag;
}

export async function publishDownload({ repo, sha, zip, api }) {
  const digest = createHash('sha256').update(zip).digest('hex');
  const marker = '<!-- pages-download ' + sha + ' -->';
  async function checkBranch() {
    if ((await api('branches/gh-pages')).commit.sha !== sha)
      throw new Error('A newer revision is on gh-pages. Do not publish this download.');
  }
  function checkAsset(release) {
    const [asset] = release.assets;
    if (
      release.assets.length !== 1 ||
      asset.name !== filename ||
      asset.state !== 'uploaded' ||
      asset.size !== zip.length ||
      asset.digest !== 'sha256:' + digest
    )
      throw new Error('The uploaded ZIP does not match the tested download.');
  }

  await checkBranch();
  const latest = await api('releases/latest');
  if (latest.target_commitish === sha) {
    checkAsset(latest);
    return latest;
  }

  // A failed upload or interrupted publish can leave a draft. Only resume
  // our own draft for this revision, never replace a published asset.
  const releases = await api('releases?per_page=100');
  const refs = await api('git/matching-refs/tags/v');
  let draft = releases.find((r) => r.draft && r.target_commitish === sha && r.body?.includes(marker));
  if (!draft) {
    const tag = nextVersion(latest, refs, releases);
    const link = 'https://github.com/' + repo + '/releases/download/' + tag + '/' + filename;
    draft = await api('releases', 'POST', {
      tag_name: tag,
      target_commitish: sha,
      draft: true,
      name: "Don't Get Stuffed! · " + tag,
      body: [
        '**[Play solo](' + site + ')** · **[Download both modes](' + link + ')**',
        'Single Player and Family Race use the same engine as the verified site.',
        'To update Family Race, stop the old host, extract the ZIP and run `node host.cjs --open` in the `Family Race` folder. Refresh the players’ tabs.',
        '[Changes since ' +
          latest.tag_name +
          '](https://github.com/' +
          repo +
          '/compare/' +
          latest.tag_name +
          '...' +
          tag +
          ')',
        '**SHA-256 for `' + filename + '`**\n\n`' + digest + '`',
        marker,
      ].join('\n\n'),
    });
  }
  if (refs.some((r) => r.ref === 'refs/tags/' + draft.tag_name))
    throw new Error('The draft tag is already in use.');
  const path = 'releases/' + draft.id;
  if (!draft.assets.length) await api(path + '/assets?name=' + filename, 'POST', zip);
  const ready = await api(path);
  if (!ready.draft || ready.target_commitish !== sha || ready.tag_name !== draft.tag_name)
    throw new Error('The release draft changed during upload.');
  checkAsset(ready);
  await checkBranch();
  await api(path, 'PATCH', { draft: false, make_latest: 'true' });
  const published = await api('releases/latest');
  if (published.id !== draft.id || published.target_commitish !== sha)
    throw new Error('Latest does not point to the verified deployment.');
  checkAsset(published);
  return published;
}

if (import.meta.main) {
  const repo = env.GITHUB_REPOSITORY;
  const sha = env.GITHUB_SHA;
  async function api(path, method = 'GET', data) {
    const upload = data instanceof Uint8Array;
    const origin = upload ? 'https://uploads.github.com' : 'https://api.github.com';
    const response = await globalThis.fetch(origin + '/repos/' + repo + '/' + path, {
      method,
      redirect: 'error',
      signal: globalThis.AbortSignal.timeout(60000),
      headers: {
        Authorization: 'Bearer ' + env.GH_TOKEN,
        'Content-Type': upload ? 'application/zip' : 'application/json',
        'User-Agent': 'dont-get-stuffed-pages',
      },
      body: upload ? data : JSON.stringify(data),
    });
    if (!response.ok) throw new Error(method + ' ' + path + ' failed with HTTP ' + response.status);
    return response.json();
  }
  const release = await publishDownload({ repo, sha, zip: readFileSync(argv[2]), api });
  appendFileSync(
    env.GITHUB_STEP_SUMMARY,
    'Verified download for ' + sha + ' · [' + release.tag_name + '](' + release.html_url + ')\n',
  );
}
