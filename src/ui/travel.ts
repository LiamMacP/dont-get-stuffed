import { StarPass } from '../progression/star-pass.ts';
import { Scores } from '../session.ts';

type Destination = { host: string; source: string };
type Report = (message: string) => void;
type Refresh = (look?: number | null) => void;
// Only the window the player explicitly opens can receive this pass.
// No wallet data goes in a URL, a race socket or the public scoreboard.
export const Travel = (() => {
  function lobby(text: string) {
    const match = /^(?:http:\/\/)?((?:\d{1,3}\.){3}\d{1,3})(?::([1-9]\d{0,4}))?\/?$/i.exec(text.trim());
    if (!match) return;
    const [, ip, port = '4321'] = match;
    const parts = ip.split('.').map(Number);
    if (parts.some((n) => n > 255) || parts.join('.') !== ip || Number(port) > 65535) return;
    const [a, b] = parts;
    if (ip === '127.0.0.1' || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b < 32))
      return new URL('http://' + ip + ':' + port + '/');
    return undefined;
  }

  // The home game assigns each destination its own earnings entry. The
  // destination never needs to read or write its ordinary local wallet.
  const key = 'dgs-lobbies';
  function recent(): Destination[] {
    try {
      return (JSON.parse(localStorage.getItem(key) || '[]') as Destination[])
        .filter(
          (row) => typeof row?.host === 'string' && lobby(row.host) && StarPass.validSource(row.source),
        )
        .slice(0, 8);
    } catch {
      return [];
    }
  }
  function remember(host: string) {
    const saved = recent();
    const entry = saved.find((p) => p.host === host) || { host, source: StarPass.newSource() };
    const list = [entry, ...saved.filter((p) => p.host !== host)].slice(0, 8);
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {}
    return entry.source;
  }
  let trip: {
    tab: Window;
    ticket: string;
    url: URL;
    report: Report;
    refresh: Refresh;
    port?: MessagePort;
    timer?: number;
    source?: string;
  } | null;
  function stop() {
    if (!trip) return;
    clearTimeout(trip.timer);
    trip.port?.close();
    trip = null;
  }
  function clear() {
    stop();
    try {
      localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }
  function open(address: string, report: Report, refresh: Refresh) {
    const url = lobby(address);
    if (!url) return report('Enter the Wi-Fi address shown on the lobby screen.');
    if (url.origin === location.origin) return report('You’re already here. Close Star pass to play.');
    if (trip && !trip.tab.closed) {
      trip.tab.focus();
      return report('Close the other lobby tab before opening a new one.');
    }
    stop();
    const ticket = StarPass.newSource() + StarPass.newSource();
    const tab = window.open(url.href + '#visit=' + ticket, '_blank');
    if (!tab) return report('Allow pop-ups for this game or use a pass file.');
    trip = { tab, ticket, url, report, refresh };
    report('Keep this tab open while you race.');
    trip.timer = window.setTimeout(() => {
      if (trip && !trip.port)
        report('No reply yet. Check the Wi-Fi and lobby address or use a pass file.');
    }, 7500);
  }
  window.addEventListener('message', (event) => {
    const active = trip;
    if (
      !active ||
      event.source !== active.tab ||
      event.origin !== active.url.origin ||
      event.data !== active.ticket
    )
      return;
    clearTimeout(active.timer);
    active.port?.close();
    const { port1, port2 } = new MessageChannel();
    active.port = port1;
    port1.onmessage = ({ data }) => {
      if (trip !== active || active.port !== port1) return;
      const result = Scores.applySnapshot(data);
      const error =
        result.error || (!Scores.saved ? 'Saved for this session only. Keep a pass file.' : '');
      port1.postMessage(error);
      if (result.changed) active.refresh(data.look);
      active.report(error || 'Linked! New biscuits and outfits come back here automatically.');
    };
    active.source ??= remember(active.url.host);
    active.tab.postMessage({ ...Scores.snapshot(), source: active.source }, active.url.origin, [port2]);
  });
  return { open, lobby, clear, recent };
})();
