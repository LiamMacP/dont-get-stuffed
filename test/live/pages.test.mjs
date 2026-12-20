import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { env } from 'node:process';
import test, { before } from 'node:test';
import { URL } from 'node:url';
import { waitForRelease } from './assets.mjs';
import { checkScore, openGame, playChase, previewGame } from '../browser/game.mjs';

const site = 'https://' + readFileSync('docs/CNAME', 'utf8').trim() + '/';

before(async (t) => {
  const count = await waitForRelease(site);
  t.diagnostic(count + ' files on ' + site + ' match the release.');
});

test('live Kids mode in desktop Chromium saves a complete SPROUT chase', async (t) => {
  const page = await openGame(t, site);
  await playChase(page);
});

test('live Classic mode in iPhone WebKit accepts touch controls and saves the chase', async (t) => {
  const page = await openGame(t, site, { mobile: true });
  await playChase(page, { mobile: true });
});

test('the live leaderboard reads a score saved by the previous Pages release', async (t) => {
  // CI supplies the verified predecessor, which can be older than the first parent after a rollback.
  const ref = env.PREVIOUS_RELEASE || 'origin/gh-pages^1';
  const dir = mkdtempSync(join(tmpdir(), 'previous-game-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const archive = join(dir, 'previous.tar');
  execFileSync('git', ['archive', '--output', archive, ref, 'docs']);
  execFileSync('tar', ['-xf', archive, '-C', dir]);
  const previous = await openGame(t, await previewGame(t, join(dir, 'docs')));
  await playChase(previous);

  // Move only this test player's local storage from the preview to the live origin.
  const { origins } = await previous.context().storageState();
  const { localStorage } = origins.find((entry) => entry.origin === new URL(previous.url()).origin);
  const storageState = { cookies: [], origins: [{ origin: new URL(site).origin, localStorage }] };
  const page = await openGame(t, site, { storageState });
  await checkScore(page);
});
