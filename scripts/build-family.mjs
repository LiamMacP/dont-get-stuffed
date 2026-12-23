import { Buffer } from 'node:buffer';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import process from 'node:process';
import { strToU8, zipSync } from 'fflate';
import { build } from 'vite';

const pack = (files) => zipSync(files, { mtime: new Date(2000, 0, 1) });
const selfHosted = (html) => html.replace(/<template id="official">[\s\S]*?<\/template>/, '');
const siteOnly = new Set(['CNAME', '.nojekyll', 'motiv-christmas.svg']);
const shared = (await readdir('public')).filter((name) => !siteOnly.has(name)).sort();

// Compile the same index.html and src/main.ts as solo. The family build
// includes the race client and leaves out the official website's promotion.
const browser = await build({
  mode: 'family',
  base: '/',
  // Every family screen needs the race client at startup. Bundle it with
  // the game so the browser can fetch the script and styles in parallel.
  build: { write: false, cssCodeSplit: false, rolldownOptions: { output: { codeSplitting: false } } },
  plugins: [
    {
      name: 'family-page',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          // Family opens straight into the lobby. Fetch the poster only if
          // the player backs out of the picker to the title screen.
          return selfHosted(html)
            .replace('<div id="cover">', '<div id="cover" hidden>')
            .replace('fetchpriority="high"', 'loading="lazy"');
        },
      },
    },
  ],
});
const assets = {};
for (const bundle of [browser].flat()) {
  for (const file of bundle.output) {
    const source = file.type === 'chunk' ? file.code : file.source;
    assets[file.fileName] = typeof source === 'string' ? strToU8(source) : source;
  }
}
for (const name of shared) assets[name] = await readFile('public/' + name);

// A standalone CommonJS host keeps the original no-install LAN workflow.
const server = await build({
  configFile: false,
  publicDir: false,
  define: { FAMILY_ASSETS: JSON.stringify(Buffer.from(pack(assets)).toString('base64')) },
  ssr: { noExternal: true },
  build: {
    ssr: 'src/family/host/index.ts',
    write: false,
    target: 'node20',
    minify: true,
    rolldownOptions: { output: { format: 'cjs', codeSplitting: false } },
  },
});
const [entry, ...rest] = [server].flat()[0].output;
if (entry.type !== 'chunk' || rest.length) throw new Error('Expected one standalone host.');
const licences = [await readFile('public/licences.txt', 'utf8')];
for (const name of ['ws', 'uqr', 'fflate'])
  licences.push(name + '\n' + (await readFile('node_modules/' + name + '/LICENSE', 'utf8')));
const files = {
  'Family Race/host.cjs': strToU8(entry.code),
  'Family Race/Makefile': await readFile('src/family/host/Makefile'),
  'Family Race/How to play.txt': await readFile('src/family/host/How to play.txt'),
  'Family Race/Licences.txt': strToU8(licences.join('\n\n')),
};
await mkdir('dist/Family Race', { recursive: true });
for (const [path, bytes] of Object.entries(files)) await writeFile('dist/' + path, bytes);
await writeFile('dist/Family-Race.zip', pack(files));
globalThis.console.log('Built dist/Family-Race.zip and dist/Family Race/host.cjs');

// Ship the exact JavaScript and CSS from Pages alongside the standalone host.
if (process.argv.includes('--download')) {
  const download = { 'START HERE.txt': await readFile('scripts/START HERE.txt'), ...files };
  download['Single Player/index.html'] = strToU8(selfHosted(await readFile('docs/index.html', 'utf8')));
  for (const name of shared) download['Single Player/' + name] = assets[name];
  for (const name of (await readdir('docs/assets')).sort())
    download['Single Player/assets/' + name] = await readFile('docs/assets/' + name);
  await writeFile('dist/Dont-Get-Stuffed.zip', pack(download));
  globalThis.console.log('Built dist/Dont-Get-Stuffed.zip');
}
