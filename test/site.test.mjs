import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { hash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { execPath } from 'node:process';
import test from 'node:test';
import { URL } from 'node:url';
import { build } from 'vite';

const site = new URL('https://site.test/games/stuffed/');

function checkFile(referrer, path) {
  const url = new URL(path, new URL(referrer, site));
  assert.ok(url.href.startsWith(site.href), 'URL leaves the hosted folder: ' + path);
  const relative = url.pathname.slice(site.pathname.length);
  const file = join('docs', relative);
  assert.ok(statSync(file, { throwIfNoEntry: false })?.isFile(), referrer + ' links to missing ' + file);
  return relative;
}

const html = readFileSync('docs/index.html', 'utf8').replace(/<!--[\s\S]*?-->/g, '');

test('the published game loads a valid JavaScript module', () => {
  const active = html.replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, '');
  const script = active.match(/<script\b[^>]*type="module"[^>]*src="([^"]+)"/);
  assert.ok(script, 'Missing game module');
  const file = checkFile('index.html', script[1]);
  assert.match(file, /\.js$/);
  execFileSync(execPath, ['--check', join('docs', file)]);
});

test('the published game works in a subdirectory, including deferred art and fonts', () => {
  for (const [, path] of html.matchAll(/\s(?:data-src|src|srcset|href)\s*=\s*["']([^"'#:\s]+)["']/gi)) {
    const file = checkFile('index.html', path);
    if (file.endsWith('.css')) {
      const css = readFileSync(join('docs', file), 'utf8');
      for (const [, url] of css.matchAll(/url\(["']?([^"'#:\s)]+)["']?\)/g)) checkFile(file, url);
    }
    if (file.endsWith('.webmanifest')) {
      const manifest = JSON.parse(readFileSync(join('docs', file), 'utf8'));
      for (const icon of manifest.icons) checkFile(file, icon.src);
    }
  }
});

function files(root) {
  return readdirSync(root, { recursive: true }).filter((name) => statSync(join(root, name)).isFile());
}

test('docs matches a fresh Vite build and the public files', async () => {
  // Check the committed game without changing the working tree.
  const result = await build({ logLevel: 'error', build: { write: false } });
  const expected = new Map(files('public').map((name) => [name, readFileSync(join('public', name))]));
  for (const bundle of [result].flat()) {
    for (const asset of bundle.output) {
      const bytes = Buffer.from(asset.type === 'chunk' ? asset.code : asset.source);
      expected.set(join(asset.fileName), bytes);
    }
  }
  const message = 'Run npm run build to refresh docs/';
  assert.deepEqual(new Set(files('docs')), new Set(expected.keys()), message);
  for (const [name, bytes] of expected) {
    assert.ok(readFileSync(join('docs', name)).equals(bytes), message + ' (' + name + ')');
  }
});

test('fingerprinted public assets match their SHA-256 prefixes', () => {
  for (const name of readdirSync('docs')) {
    const match = name.match(/-([a-f0-9]{12})\./);
    if (!match) continue;
    const digest = hash('sha256', readFileSync(join('docs', name)));
    assert.equal(digest.slice(0, 12), match[1], name);
  }
});
