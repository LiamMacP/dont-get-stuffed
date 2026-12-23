import { parentPort } from 'node:worker_threads';
import { once } from 'node:events';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';
import { URL } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import { serve } from '../../dist/Family Race/host.cjs';
import { Chase } from '../../src/engine/chase.ts';

// Delay each direction independently. A slow packet holds up later messages
// on the same stream, as it would on a real WebSocket.
function delayed(send, id) {
  let tail = Promise.resolve(),
    sequence = 0;
  return (data, spike) => {
    const delay = spike ?? 75 + ((++sequence * 29 + id * 11) % 95);
    const due = performance.now() + delay;
    tail = tail.then(async () => {
      const wait = due - performance.now();
      if (wait > 0) await sleep(wait);
      send(data);
    });
  };
}

// Use native sockets for both hops. Routing every message through the
// debugger can itself add hundreds of milliseconds under CPU throttling.
async function slowConnections(room, race) {
  const { origin, host: address } = new URL(room.joinURL);
  const proxy = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  proxy.on('connection', (client, request) => {
    const id = Number(request.url.slice(1));
    if (request.headers.origin !== origin || !race.inputs[id]) return client.terminate();
    // The two longest spikes go beyond the normal host delay and force
    // recovery from a checkpoint, even on an otherwise idle computer.
    const spike = { 1: 500, 4: 1500, 7: 500, 10: 2000 }[id];
    const host = new WebSocket('ws://' + address + '/race', { origin, autoPong: false });
    if (id === 2) disconnect = () => host.terminate();
    client.on('close', () => host.terminate());
    host.on('close', () => client.close(4000, 'Wi-Fi interrupted'));
    client.on('error', (e) => race.errors.push(e.message));
    host.on('error', (e) => race.errors.push(e.message));
    // The proxy terminates the native control frames. Simulate their round
    // trip too so the host measures the link to the guest.
    host.on('ping', async (data) => {
      await sleep(215 + 5 * id);
      if (host.readyState === WebSocket.OPEN) host.pong(data);
    });
    const upload = delayed((raw) => {
      const msg = JSON.parse(raw);
      if (msg.type === 'input') {
        const tickTime = race.startAt + msg.tick * Chase.STEP * 1000;
        race.worstInput = Math.max(race.worstInput, performance.now() - tickTime);
      }
      if (host.readyState === WebSocket.OPEN) host.send(raw);
      else if (host.readyState === WebSocket.CONNECTING) host.once('open', () => host.send(raw));
    }, id);
    const download = delayed((raw) => {
      if (client.readyState === WebSocket.OPEN && host.readyState === WebSocket.OPEN) client.send(raw);
    }, id);
    client.on('message', (data) => {
      const raw = data.toString();
      const msg = JSON.parse(raw);
      const input = msg.type === 'input';
      if (input) race.inputs[id].push(msg.action);
      upload(raw, input ? spike : undefined);
    });
    host.on('message', (data) => {
      const raw = data.toString();
      const msg = JSON.parse(raw);
      if (msg.type === 'readyList' || (msg.type === 'board' && msg.board.phase === 'waiting')) {
        race.rosters++;
        race.rosterBytes += data.byteLength;
      }
      if (msg.board?.phase === 'racing') race.startAt = msg.board.startAt;
      if (msg.type === 'welcome' && msg.log) race.replays.push([id, msg.log.length]);
      if (msg.type === 'finish') race.finished.add(id);
      if (msg.type === 'error') race.errors.push(msg.message);
      download(raw);
    });
  });
  await once(proxy, 'listening');
  return 'ws://127.0.0.1:' + proxy.address().port + '/';
}

// Keep the host and its timers independent of Playwright's 12 browser sessions.
const room = await serve({ ip: '127.0.0.1', port: 0 });
let disconnect;
const race = {
  rosters: 0,
  rosterBytes: 0,
  inputs: Array.from({ length: 12 }, () => []),
  worstInput: 0,
  finished: new Set(),
  errors: [],
  replays: [],
};
const proxy = await slowConnections(room, race);

const lag = monitorEventLoopDelay({ resolution: 10 });
parentPort.on('message', (command) => {
  if (command === 'ready' || command === 'start') {
    lag.reset();
    lag.enable();
  }
  if (command === 'menus') {
    lag.disable();
    race.readyTimer = lag.max / 1e6;
  }
  if (command === 'disconnect') disconnect();
  if (command === 'report') {
    lag.disable();
    parentPort.postMessage({ ...race, worstTimer: lag.max / 1e6 });
  }
});
parentPort.postMessage({ hostURL: room.hostURL, joinURL: room.joinURL, proxy });
