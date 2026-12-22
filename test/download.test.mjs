import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { publishDownload } from '../scripts/publish-download.mjs';

const sha = '1'.repeat(40);
const zip = Buffer.from('the combined ZIP from Chromium checks');
function repository() {
  const state = {
    head: sha,
    latest: { tag_name: 'v0.5.0', target_commitish: '0'.repeat(40) },
    drafts: [],
    refs: [],
    writes: [],
  };
  async function api(path, method = 'GET', input) {
    if (method !== 'GET') state.writes.push(method + ' ' + path);
    if (path === 'branches/gh-pages') return { commit: { sha: state.head } };
    if (path === 'releases/latest') return state.latest;
    if (path === 'releases?per_page=100') return [state.latest, ...state.drafts];
    if (path === 'git/matching-refs/tags/v') return state.refs;
    if (method === 'POST' && path === 'releases') {
      assert.equal(input.draft, true);
      const draft = { ...input, id: 42, assets: [] };
      state.drafts.push(draft);
      return draft;
    }
    const draft = state.drafts.find((d) => d.id === 42);
    if (method === 'POST' && path === 'releases/42/assets?name=Dont-Get-Stuffed.zip') {
      assert.deepEqual(input, zip);
      const asset = {
        name: 'Dont-Get-Stuffed.zip',
        size: input.length,
        state: 'uploaded',
        digest: 'sha256:' + createHash('sha256').update(input).digest('hex'),
      };
      draft.assets.push(asset);
      return asset;
    }
    if (method === 'GET' && path === 'releases/42') return draft;
    if (method === 'PATCH' && path === 'releases/42') {
      assert.deepEqual(input, { draft: false, make_latest: 'true' });
      state.latest = { ...draft, draft: false };
      return state.latest;
    }
    assert.fail(method + ' ' + path);
  }
  const publish = (request = api) => publishDownload({ repo: 'owner/game', sha, zip, api: request });
  return { state, api, publish };
}

test('the tested ZIP becomes Latest once per verified commit, including after a rerun', async () => {
  const { state, publish } = repository();
  const release = await publish();
  assert.equal(release.tag_name, 'v0.5.1');
  assert.equal(release.target_commitish, sha);
  assert.match(release.body, /v0\.5\.1\/Dont-Get-Stuffed\.zip/);
  assert.ok(release.body.includes(release.assets[0].digest.slice(7)));
  assert.deepEqual(await publish(), release);
  assert.deepEqual(state.writes, [
    'POST releases',
    'POST releases/42/assets?name=Dont-Get-Stuffed.zip',
    'PATCH releases/42',
  ]);
});

test('a manual draft and an existing Git tag are both reserved', async () => {
  const { state, publish } = repository();
  state.latest.tag_name = 'v1.2.9';
  state.refs.push({ ref: 'refs/tags/v1.2.10' });
  state.drafts.push({ tag_name: 'v1.2.11', draft: true, target_commitish: sha, body: 'Manual release' });
  assert.equal((await publish()).tag_name, 'v1.2.12');
});

test('an interrupted upload or publication resumes the same unpublished draft', async () => {
  const { state, publish, api } = repository();
  for (const fail of ['releases/42/assets?name=Dont-Get-Stuffed.zip', 'releases/42']) {
    await assert.rejects(
      publish((path, method, input) => {
        if (method && path === fail) throw new Error('Interrupted');
        return api(path, method, input);
      }),
      /Interrupted/,
    );
    assert.equal(state.latest.tag_name, 'v0.5.0');
  }
  assert.equal((await publish()).tag_name, 'v0.5.1');
  assert.equal(state.drafts.length, 1);
  assert.equal(state.latest.assets.length, 1);
});

test('a mismatched upload leaves the working download untouched', async () => {
  const { state, publish, api } = repository();
  await assert.rejects(
    publish(async (...args) => {
      const result = await api(...args);
      if (args[0].includes('/assets?')) result.digest = 'sha256:wrong';
      return result;
    }),
    /does not match/,
  );
  assert.equal(state.latest.tag_name, 'v0.5.0');
  assert.ok(!state.writes.some((s) => s.startsWith('PATCH')));
});

test('an old deployment cannot take over Latest, even if the branch changes during upload', async () => {
  const { state, publish, api } = repository();
  state.head = '2'.repeat(40);
  await assert.rejects(publish(), /newer revision/);
  assert.deepEqual(state.writes, []);
  state.head = sha;
  await assert.rejects(
    publish(async (...args) => {
      const result = await api(...args);
      if (args[0].includes('/assets?')) state.head = '2'.repeat(40);
      return result;
    }),
    /newer revision/,
  );
  assert.equal(state.latest.tag_name, 'v0.5.0');
});

test('publication must actually switch Latest to the verified commit', async () => {
  const { publish, api } = repository();
  await assert.rejects(
    publish((path, method, input) => {
      if (method === 'PATCH') return {};
      return api(path, method, input);
    }),
    /Latest does not point/,
  );
});
