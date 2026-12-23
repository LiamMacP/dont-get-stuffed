import type { Message, Request } from './protocol.ts';

// Estimate the host clock from the shortest round trip on each connection.
// Local frame pacing never changes the tick stamped on a player's input.
export function connection(
  path: string,
  key: () => string | undefined,
  receive: (message: Message) => void,
  status: (text: string) => void,
) {
  let socket: WebSocket;
  let online = false,
    offset = 0,
    latency = Infinity,
    lastReply = 0,
    retry = 0;

  function send(request: Request) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(request));
  }
  function connect() {
    status('Connecting to the family race…');
    socket = new WebSocket('ws://' + location.host + path);
    socket.onopen = () => {
      latency = Infinity;
      lastReply = performance.now();
      send({
        type: 'hello',
        key: key(),
        echo: lastReply,
        standings: true,
        ticker: true,
        readyList: true,
      });
      send({ type: 'ping', echo: performance.now() });
    };
    socket.onmessage = ({ data }) => {
      const message: Message = JSON.parse(data);
      if (message.type === 'welcome' || message.type === 'pong') {
        if (message.echo !== undefined && Number.isFinite(message.echo)) {
          lastReply = performance.now();
          const delay = lastReply - message.echo;
          if (delay <= latency) {
            latency = delay;
            offset = message.now - (message.echo + lastReply) / 2;
          }
        }
        if (message.type === 'pong') return;
        // A join acknowledgement also uses welcome. Re-enabling the
        // picker there forces a layout just before the lobby replaces it.
        if (!online) {
          online = true;
          status('');
        }
      }
      receive(message);
    };
    socket.onclose = (event) => {
      online = false;
      if (event.code === 4001) return status('You’re playing in another tab.');
      status('Lost the host. Reconnecting…');
      retry = window.setTimeout(connect, 1200);
    };
  }
  setInterval(() => {
    if (!online) return;
    if (performance.now() - lastReply > 9000) socket.close();
    else send({ type: 'ping', echo: performance.now() });
  }, 3000);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && socket?.readyState === WebSocket.CLOSED) {
      clearTimeout(retry);
      connect();
    }
  });
  return { connect, send, now: () => performance.now() + offset, online: () => online };
}
