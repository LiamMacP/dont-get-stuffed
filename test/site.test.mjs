import assert from 'node:assert/strict';
import { hash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { Script } from 'node:vm';

// Load the game rules up to the start of the canvas code.
const [rules] = readFileSync('src/game.js', 'utf8').split('// actors.js');
const { Chase, Medals } = new Script(rules + '\n({ Chase, Medals })', { filename: 'src/game.js' }).runInNewContext();

function checkFile(referrer, path) {
  // Resolve URLs from the preview's repository root or the published docs/ root.
  const root = referrer.startsWith('docs/') ? 'docs/' : '';
  const base = new URL(referrer.slice(root.length), 'https://site.test/');
  const url = new URL(path, base);
  assert.equal(url.origin, base.origin, `Expected a local asset in ${referrer}`);
  const file = root + url.pathname.slice(1);
  assert.ok(statSync(file, { throwIfNoEntry: false })?.isFile(), `${referrer} links to missing ${file}`);
  return file;
}

for (const page of ['src/index.html', 'docs/index.html']) {
  const html = readFileSync(page, 'utf8').replace(/<!--[\s\S]*?-->/g, '');

  test(`${page} loads the game and has valid local scripts`, () => {
    const active = html.replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, '');
    const game = page.startsWith('docs/') ? /^docs\/game-[a-f0-9]{12}\.js$/ : /^src\/game\.js$/;
    let foundGame = false;
    for (const [, attrs, code] of active.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      const src = attrs.match(/\ssrc\s*=\s*["']([^"']+)["']/i)?.[1];
      if (src && /^https?:\/\//i.test(src)) continue;
      const filename = src ? checkFile(page, src) : page;
      // Parse classic browser scripts without executing them.
      new Script(src ? readFileSync(filename, 'utf8') : code, { filename });
      if (game.test(filename)) foundGame = true;
    }
    assert.ok(foundGame, 'Missing local game script');
  });

  test(`${page} references existing assets`, () => {
    // Both pages use single-image srcset values and data-src for deferred art.
    for (const [, path] of html.matchAll(/\s(?:data-src|src|srcset|href)\s*=\s*["']([^"'#:\s]+)["']/gi)) {
      const file = checkFile(page, path);
      if (file.endsWith('.css')) {
        const css = readFileSync(file, 'utf8');
        for (const [, url] of css.matchAll(/url\(["']?([^"'#:\s)]+)["']?\)/g)) checkFile(file, url);
      }
      if (file.endsWith('.webmanifest')) {
        const manifest = JSON.parse(readFileSync(file, 'utf8'));
        for (const icon of manifest.icons) checkFile(file, icon.src);
      }
    }
  });
}

test('Catch Me in January needs 5,000 m in one chase and keeps previous awards', () => {
  const medal = Medals.catalogue.find(m => m.title === 'Catch Me in January');
  assert.equal(Medals.earned({ metres: 4999 }, medal), false);
  assert.equal(Medals.earned({ metres: 5000 }, medal), true);
  assert.equal(Medals.earned({ pins: ['metres-2500'] }, medal), true);
  assert.match(medal.description, /5,000 m/);
});

test('published asset names match their SHA-256 prefixes', () => {
  for (const name of readdirSync('docs')) {
    const match = name.match(/-([a-f0-9]{12})\./);
    if (!match) continue;
    const digest = hash('sha256', readFileSync(join('docs', name)));
    assert.equal(digest.slice(0, 12), match[1], name);
  }
});
