import { spawn } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import { networkInterfaces } from 'node:os';
import { gzipSync } from 'node:zlib';
import { unzipSync } from 'fflate';
import { renderSVG } from 'uqr';
import { raceSockets } from './sockets.ts';

declare const FAMILY_ASSETS: string;
const local = '127.0.0.1';
const types: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'text/javascript',
  avif: 'image/avif',
  webp: 'image/webp',
  woff2: 'font/woff2',
  png: 'image/png',
  webmanifest: 'application/manifest+json',
  txt: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml',
};

function assets(qrURL: string) {
  const files = unzipSync(Buffer.from(FAMILY_ASSETS, 'base64'));
  files['join.svg'] = Buffer.from(renderSVG(qrURL, { border: 4 }));
  return new Map(
    Object.entries(files).map(([name, body]) => {
      const type = types[name.split('.').at(-1)!] ?? 'application/octet-stream';
      const compress = type.startsWith('text/') || type === types.svg || type === types.webmanifest;
      const gzip = compress ? gzipSync(body) : undefined;
      return ['/' + name, { body, type, gzip }];
    }),
  );
}

function acceptsGzip(header = '') {
  const gzip = header.match(/(?:^|,)\s*gzip\s*(?:;\s*q\s*=\s*([\d.]+))?\s*(?:,|$)/i);
  return gzip !== null && Number(gzip[1] ?? 1) > 0;
}

function invite(address: string, playerURL?: string) {
  if (!playerURL) return address;
  const url = new URL(playerURL);
  if (
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === local)) ||
    url.username ||
    url.password
  )
    throw new Error('Use your HTTPS game address for DGS_PLAYER_URL.');
  url.hash = new URLSearchParams({ join: address }).toString();
  return url.href;
}

export async function serve({
  ip = local,
  port = 4321,
  playerURL,
}: { ip?: string; port?: number; playerURL?: string } = {}) {
  const servers: Server[] = [];
  let sockets: ReturnType<typeof raceSockets> | undefined;
  let files: ReturnType<typeof assets>;
  function close() {
    sockets?.close();
    for (const server of servers) {
      server.close();
      server.closeAllConnections();
    }
  }
  async function listen(address: string) {
    const onHost = address === local;
    const allowed = (host?: string) => host === address + ':' + port;
    const server = createServer((req, res) => {
      const path = req.url?.split('?')[0] ?? '';
      if (allowed(req.headers.host) && (path === '/live/' || path === '/dashboard/')) {
        res.writeHead(302, { Location: path.slice(0, -1) }).end();
        return;
      }
      const page =
        path === '/' || path === '/live' || path === '/dashboard' || (onHost && path === '/host');
      const file = files?.get(page ? '/index.html' : path);
      if (!allowed(req.headers.host) || !file || !['GET', 'HEAD'].includes(req.method ?? '')) {
        res.writeHead(404).end();
        return;
      }
      const gzip = file.gzip && acceptsGzip(req.headers['accept-encoding']) ? file.gzip : undefined;
      const bytes = gzip ?? file.body;
      if (file.gzip) res.setHeader('Vary', 'Accept-Encoding');
      if (gzip) res.setHeader('Content-Encoding', 'gzip');
      res.writeHead(200, {
        'Content-Type': file.type,
        'Content-Length': bytes.length,
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer',
        'Cache-Control': path.includes('-') ? 'public,max-age=31536000,immutable' : 'no-store',
      });
      res.end(bytes);
    });
    server.on('upgrade', (req, socket, head) => {
      const ws = sockets?.server;
      const path = req.url;
      const valid = path === '/race' || path === '/display' || (onHost && path === '/host-socket');
      if (
        !ws ||
        !valid ||
        ws.clients.size >= 48 ||
        !allowed(req.headers.host) ||
        req.headers.origin !== 'http://' + req.headers.host
      ) {
        socket.destroy();
        return;
      }
      ws.handleUpgrade(req, socket, head, (client) => ws.emit('connection', client, req));
    });
    servers.push(server);
    await new Promise<void>((resolve, reject) =>
      server.once('error', reject).listen(port, address, resolve),
    );
    const bound = server.address();
    if (!bound || typeof bound === 'string') throw new Error('Unable to bind the race host.');
    port = bound.port;
  }
  try {
    await listen(local);
    if (ip !== local) await listen(ip);
    const joinURL = 'http://' + ip + ':' + port + '/';
    const qrURL = invite(joinURL, playerURL);
    files = assets(qrURL);
    sockets = raceSockets(joinURL);
    return { hostURL: 'http://' + local + ':' + port + '/host', joinURL, qrURL, close };
  } catch (error) {
    close();
    throw error;
  }
}

async function main() {
  const addresses = Object.entries(networkInterfaces())
    .filter(([name]) => !/^(utun|tun|docker|veth|vmnet|br-|tailscale)/i.test(name))
    .flatMap(([, entries]) => entries ?? [])
    .filter(
      (entry) =>
        entry.family === 'IPv4' &&
        !entry.internal &&
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(entry.address),
    )
    .map((entry) => entry.address);
  const ip = process.env.DGS_IP || addresses[0];
  if (ip !== local && !addresses.includes(ip))
    throw new Error('Connect to your home Wi-Fi and start the lobby again.');
  const options = {
    ip,
    port: Number(process.env.DGS_PORT ?? 4321),
    playerURL: process.env.DGS_PLAYER_URL,
  };
  const room = await serve(options).catch((error) => {
    if (error.code !== 'EADDRINUSE' || process.env.DGS_PORT) throw error;
    return serve({ ...options, port: 0 });
  });
  console.log('\nDON’T GET STUFFED!  •  Family race\n');
  console.log('Host on this computer   ' + room.hostURL);
  console.log('Players on your Wi-Fi   ' + room.joinURL);
  console.log('TV leaderboard          ' + room.joinURL + 'live');
  console.log('\nKeep this window open. Press Ctrl+C to close the lobby.\n');
  if (process.argv.includes('--open')) {
    const command =
      process.platform === 'darwin'
        ? 'open'
        : process.platform === 'win32'
          ? 'explorer.exe'
          : 'xdg-open';
    spawn(command, [room.hostURL], { stdio: 'ignore' }).on('error', () =>
      console.log('Open the host address above in your browser.'),
    );
  }
  process.once('SIGINT', room.close);
  process.once('SIGTERM', room.close);
}

if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
