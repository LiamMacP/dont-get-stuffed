import { Buffer } from 'node:buffer';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { URL } from 'node:url';

const { AbortSignal, fetch } = globalThis;

export async function waitForRelease(site, { root = 'docs', retries = 12, interval = 5000 } = {}) {
  const files = readdirSync(root, { recursive: true }).filter(
    (file) => file !== 'CNAME' && file !== '.nojekyll' && statSync(join(root, file)).isFile(),
  );

  async function check(file) {
    const expected = readFileSync(join(root, file));
    const url = new URL(file === 'index.html' ? '' : file.split(sep).join('/'), site);
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(url, {
          cache: 'no-cache',
          redirect: 'error',
          signal: AbortSignal.timeout(10000),
        });
        const bytes = Buffer.from(await response.arrayBuffer());
        if (response.status !== 200) throw new Error('HTTP ' + response.status);
        if (!expected.equals(bytes)) throw new Error('content differs from docs/' + file);
        return;
      } catch (error) {
        if (attempt >= retries) throw new Error(url.href + ' — ' + error.message, { cause: error });
        await delay(interval);
      }
    }
  }

  // Wait for Pages to switch the homepage before requesting the new bundle names.
  await check('index.html');
  await Promise.all(files.filter((file) => file !== 'index.html').map(check));
  return files.length;
}
