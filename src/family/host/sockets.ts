import { WebSocket, WebSocketServer } from 'ws';
import { Chase } from '../../engine/chase.ts';
import type { Message, Request } from '../protocol.ts';
import { createRoom, type Seat } from './room.ts';

type Peer = {
  seat?: Seat;
  confirmedRound?: number;
  compact: boolean;
  alive: boolean;
  welcomed: boolean;
};

export function raceSockets(joinURL: string) {
  const room = createRoom();
  const server = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });
  const peers = new Map<WebSocket, Peer>();
  const send = (socket: WebSocket, message: Message) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };
  let lastCount = 0;
  function broadcast(update = false) {
    const board = room.view();
    const count = Math.ceil((board.startAt - performance.now()) / 1000);
    if (update && count > 0 && count === lastCount) return;
    lastCount = count;
    let full, compact;
    for (const [socket, peer] of peers) {
      if (!peer.welcomed || socket.readyState !== WebSocket.OPEN) continue;
      if (peer.seat && !room.has(peer.seat)) {
        peer.seat = undefined;
        peer.confirmedRound = undefined;
        send(socket, { type: 'left' });
      }
      if (socket.bufferedAmount > 131072) {
        socket.terminate();
        continue;
      }
      if (update && socket.bufferedAmount > 32768) continue;
      if (update && peer.compact) {
        compact ??= JSON.stringify({
          type: 'standings',
          round: board.round,
          rows: board.players.map((p) => [p.id, p.hp, p.score, p.rank, p.biscuits]),
        } satisfies Message);
        socket.send(compact);
      } else {
        full ??= JSON.stringify({ type: 'board', board } satisfies Message);
        socket.send(full);
      }
      const run = peer.seat?.race?.run;
      if (run?.ended && peer.confirmedRound !== board.round) {
        peer.confirmedRound = board.round;
        send(socket, { type: 'finish', result: Chase.result(run), feats: run.feats });
      }
    }
  }

  server.on('connection', (socket, request) => {
    const host = request.url === '/host-socket',
      tv = request.url === '/display';
    const peer: Peer = { alive: true, welcomed: false, compact: false };
    peers.set(socket, peer);
    function welcome(echo?: number, saved = false) {
      const seat = peer.seat;
      send(socket, {
        type: 'welcome',
        now: performance.now(),
        echo,
        joinURL,
        board: room.view(),
        me: seat?.id,
        key: seat?.key,
        dashboard: seat?.dashboard,
        log: seat?.race?.log,
        saved,
      });
    }
    socket.on('pong', () => {
      peer.alive = true;
    });
    socket.on('error', () => socket.terminate());
    socket.on('close', () => {
      peers.delete(socket);
      if (peer.seat) {
        room.disconnect(peer.seat);
        broadcast();
      }
    });
    let windowStart = performance.now(),
      messages = 0;
    socket.on('message', (data, binary) => {
      if (performance.now() - windowStart > 1000) {
        windowStart = performance.now();
        messages = 0;
      }
      if (binary || ++messages > 60) return socket.close(1008, 'Too many messages');
      let message: Request;
      try {
        message = JSON.parse(data.toString());
      } catch {
        return socket.close(1003);
      }
      if (typeof message?.type !== 'string') return socket.close(1003);
      if (message.type === 'ping')
        return send(socket, { type: 'pong', echo: message.echo, now: performance.now() });
      if (message.type === 'hello') {
        if (peer.welcomed) return;
        peer.welcomed = true;
        peer.compact = message.standings === true;
        if (!tv) peer.seat = room.resume(message.key, host);
        if (peer.seat) {
          for (const [other, previous] of peers) {
            if (other !== socket && previous.seat === peer.seat) {
              previous.seat = undefined;
              other.close(4001, 'Opened in another tab');
            }
          }
        }
        welcome(message.echo);
        if (peer.seat) broadcast();
        return;
      }
      if (!peer.welcomed || tv) return;
      try {
        if (message.type === 'join' && !peer.seat) {
          peer.seat = room.join(message, host);
          welcome(undefined, true);
        } else {
          room.command(peer.seat, message);
          if (message.type === 'edit') welcome(undefined, true);
        }
        if (message.type !== 'input') broadcast();
      } catch (error) {
        // If a move arrived too late, resynchronise from the accepted log.
        if (message.type === 'input' && peer.seat) welcome();
        else
          send(socket, {
            type: 'error',
            message: error instanceof Error ? error.message : 'Check the lobby.',
          });
      }
    });
  });

  let frame = 0;
  const tick = setInterval(() => {
    if (room.advance()) broadcast();
    else if (++frame % 2 === 0 && room.playing()) broadcast(true);
  }, 100);
  const ping = setInterval(() => {
    for (const [socket, peer] of peers) {
      if (!peer.alive || !peer.welcomed) socket.terminate();
      else {
        peer.alive = false;
        socket.ping();
      }
    }
  }, 5000);
  return {
    server,
    close() {
      clearInterval(tick);
      clearInterval(ping);
      for (const socket of peers.keys()) socket.terminate();
      server.close();
    },
  };
}
