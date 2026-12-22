import { createScores, type Snapshot } from '../progression/scores.ts';
import { StarPass } from '../progression/star-pass.ts';
import { useScores } from '../session.ts';

// The home tab returns a private channel after checking the ticket and origin.
// Keep the travelling wallet out of the room socket and ordinary local save.
export function visitLobby(ticket: string, connect: () => void, report: (status: string) => void) {
  const disconnected = 'Star pass disconnected. Save a file before closing this tab.';
  let port: MessagePort | undefined;
  let timer: number;
  function notify(snapshot: unknown) {
    clearTimeout(timer);
    if (!port || !window.opener || window.opener.closed) return report(disconnected);
    port.postMessage(snapshot);
    timer = window.setTimeout(() => report(disconnected), 5000);
  }
  function start(initial?: Snapshot & { source: string }) {
    window.removeEventListener('message', link);
    clearTimeout(timer);
    const scores = createScores({
      storage: () => sessionStorage,
      key: 'dgs-visit-' + ticket,
      source: initial?.source,
      onChange: notify,
    });
    if (initial) {
      const result = scores.applySnapshot(initial);
      if (result.error) report(result.error);
      else if (!result.changed) notify(scores.snapshot());
    } else report(disconnected);
    useScores(scores);
    connect();
  }
  function link(event: MessageEvent) {
    if (event.source !== window.opener || !event.ports[0] || !StarPass.validSource(event.data?.source))
      return;
    port = event.ports[0];
    port.onmessage = ({ data }) => {
      clearTimeout(timer);
      report(data);
    };
    start(event.data);
  }
  if (!window.opener) return start();
  window.addEventListener('message', link);
  window.opener.postMessage(ticket, '*');
  timer = window.setTimeout(() => start(), 5500);
}
