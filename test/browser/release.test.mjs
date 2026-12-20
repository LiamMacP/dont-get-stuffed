import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { waitForRelease } from '../live/assets.mjs';

test('the release check waits for fresh HTML and rejects missing or stale nested assets', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'test-pages-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'assets'));
  writeFileSync(join(root, 'CNAME'), 'example.test');
  writeFileSync(join(root, '.nojekyll'), '');
  writeFileSync(join(root, 'index.html'), 'new game');
  writeFileSync(join(root, 'assets/game.js'), 'new bundle');

  let stale = true;
  let assetStatus = 404;
  let bundle = 'old bundle';
  const server = createServer((request, response) => {
    if (request.url === '/') {
      response.end(stale ? 'old game' : 'new game');
      stale = false;
    } else if (request.url === '/assets/game.js') {
      response.writeHead(assetStatus);
      response.end(bundle);
    } else response.writeHead(404).end();
  });
  server.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  const check = () => waitForRelease(url, { root, retries: 1, interval: 1 });
  await assert.rejects(check(), /game\.js.*404/);
  assetStatus = 200;
  await assert.rejects(check(), /game\.js.*differs/);
  bundle = 'new bundle';
  stale = true;
  assert.equal(await check(), 2);
});
