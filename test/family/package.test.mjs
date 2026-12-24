import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { unzipSync } from 'fflate';
import { openGame, previewGame } from '../browser/game.mjs';
import { serve } from '../../dist/Family Race/host.cjs';

test('the host compresses QR images only for clients accepting gzip', async (t) => {
  const room = await serve({ port: 0 });
  t.after(() => room.close());
  const qr = (encoding) =>
    globalThis.fetch(room.joinURL + 'join.svg', {
      headers: { 'Accept-Encoding': encoding },
    });
  const compressed = await qr('gzip');
  const original = await qr('gzip;q=0, identity');
  assert.equal(compressed.headers.get('content-encoding'), 'gzip');
  assert.equal(compressed.headers.get('vary'), 'Accept-Encoding');
  assert.equal(original.headers.get('content-encoding'), null);
  assert.ok(
    Number(compressed.headers.get('content-length')) < Number(original.headers.get('content-length')),
  );
  assert.equal(await compressed.text(), await original.text());
});

// Extract both games outside the repository, without any project dependencies.
function extractDownload(t) {
  const files = unzipSync(readFileSync('dist/Dont-Get-Stuffed.zip'));
  const dir = mkdtempDisposableSync(join(tmpdir(), 'family-race-'));
  t.after(() => dir.remove());
  assert.ok(files['START HERE.txt']);
  assert.doesNotMatch(
    new globalThis.TextDecoder().decode(files['Single Player/index.html']),
    /cloudflareinsights|motivLink/,
  );
  assert.ok(!files['Single Player/CNAME']);
  for (const [name, bytes] of Object.entries(files)) {
    if (name.startsWith('Single Player/assets/'))
      assert.ok(readFileSync(name.replace('Single Player/', 'docs/')).equals(bytes), name);
    if (name.startsWith('Family Race/')) assert.ok(readFileSync('dist/' + name).equals(bytes), name);
    const path = join(dir.path, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
  }
  return dir.path;
}

async function startPackage(t, folder) {
  const child = spawn(process.execPath, ['host.cjs'], {
    cwd: folder,
    env: { DGS_IP: '127.0.0.1', DGS_PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exit = once(child, 'exit');
      child.kill();
      await exit;
    }
  });
  for await (const line of createInterface({ input: child.stdout })) {
    if (line.startsWith('Players on your Wi-Fi')) return line.split(' ').at(-1);
  }
  assert.fail('The standalone host did not print a player address.');
}

test(
  'the ZIP runs alone and a linked family finish credits the solo wallet once',
  { timeout: 45000 },
  async (t) => {
    const folder = extractDownload(t);
    const address = await startPackage(t, join(folder, 'Family Race'));
    const solo = await openGame(t, await previewGame(t, join(folder, 'Single Player')));
    const host = await solo.context().browser().newPage();
    await host.goto(address + 'host');
    await host.locator('#hostOnly').click();
    await host.locator('#raceCode').fill('SPROUT');
    await solo.locator('#shop').click();
    await solo.locator('#starLink').click();
    await solo.locator('#lobbyAddress').fill(address);
    const popup = solo.waitForEvent('popup');
    await solo.locator('#visitLobby').click();
    const guest = await popup;
    await guest.locator('#name').fill('Snowball');
    await guest.locator('#start').click();
    await guest.locator('#readyRace').click();
    await host.locator('#startRace').click();
    await guest.locator('#scoreLayer').waitFor();
    await guest.locator('.tvFinal').waitFor();
    const balance = () =>
      solo.evaluate(() => JSON.parse(globalThis.localStorage.getItem('dgs-endless-v1')).balance);
    await solo.waitForFunction(
      () => JSON.parse(globalThis.localStorage.getItem('dgs-endless-v1'))?.balance > 0,
    );
    assert.equal(await balance(), 6);
    await guest.reload();
    await guest.locator('.tvFinal').waitFor();
    const save = await guest.evaluate(() => {
      const key = 'dgs-visit-' + globalThis.location.hash.split('=')[1];
      return JSON.parse(globalThis.sessionStorage.getItem(key));
    });
    assert.equal(save.kids[0].score, 119);
    assert.equal(save.balance, 6);
    assert.equal(await balance(), 6);
  },
);
