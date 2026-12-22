import { Buffer } from 'node:buffer';
import { hash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { argv } from 'node:process';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { build } from 'vite';

// The multiplayer server ships separately. Pin the exact asset and only
// replace browser assets in its embedded ZIP. Never run the input host here.
const url = 'https://github.com/LiamMacP/dont-get-stuffed/releases/download/v0.4.3/Dont-Get-Stuffed.zip';
const digest = 'fe8344fce4c54a9656129e43a843de77f93304b055452f9e13f2c48765661541';
async function release() {
  if (argv[2]) return readFile(argv[2]);
  const response = await globalThis.fetch(url);
  if (!response.ok) throw new Error('Family Race download failed (' + response.status + ')');
  return new Uint8Array(await response.arrayBuffer());
}
const zip = await release();
if (hash('sha256', zip) !== digest)
  throw new Error('Expected the original Dont-Get-Stuffed.zip from v0.4.3.');
const files = unzipSync(zip, { filter: (file) => file.name.startsWith('Family Race/') });
const host = strFromU8(files['Family Race/host.cjs']);
const archive = host.match(/Buffer\.from\("([A-Za-z0-9+/=]{100000,})","base64"\)/)?.[1];
if (!archive) throw new Error('Missing embedded Family Race assets');
const assets = unzipSync(Buffer.from(archive, 'base64'));
let html = strFromU8(assets['index.html']);

const result = await build({
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    target: 'es2022',
    lib: { entry: 'src/family/dashboard.ts', name: 'withRaceDisplay', formats: ['iife'] },
  },
});
const output = [result].flat()[0].output;
const js = output.find((file) => file.type === 'chunk').code;
const css = output.find((file) => file.fileName.endsWith('.css')).source;

// Only the board factory changes. The existing client still owns the room,
// connection, player controls and compact standings updates.
function revise(ext, update) {
  const old = Object.keys(assets).find((name) => name.startsWith('family-') && name.endsWith('.' + ext));
  const bytes = strToU8(update(strFromU8(assets[old])));
  const name = 'family-' + hash('sha256', bytes).slice(0, 12) + '.' + ext;
  assets[name] = bytes;
  delete assets[old];
  html = html.replace(old, name);
}
revise('js', (client) => {
  const hook = '=familyBoard({';
  if (client.split(hook).length !== 2) throw new Error('Unexpected Family Race client');
  return '"use strict";\n' + js + '\n' + client.replace(hook, '=withRaceDisplay(familyBoard,{');
});
revise('css', (style) => style + '\n' + css);
assets['index.html'] = strToU8(html);

const pack = (entries) => zipSync(entries, { mtime: new Date(2000, 0, 1) });
files['Family Race/host.cjs'] = strToU8(
  host.replace(archive, Buffer.from(pack(assets)).toString('base64')),
);
await mkdir('dist/Family Race', { recursive: true });
for (const [path, bytes] of Object.entries(files)) await writeFile('dist/' + path, bytes);
await writeFile('dist/Family-Race.zip', pack(files));
globalThis.console.log('Built dist/Family-Race.zip and dist/Family Race/host.cjs');
