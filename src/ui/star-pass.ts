import { icon, findElement, $, openPocket, action, pocket } from './dom.ts';
import { game, Scores } from '../session.ts';
import { Travel } from './travel.ts';
import { type ImportResult } from '../progression/scores.ts';

// The same tin is shared by both modes and every local player.
export function starButton() {
  return (
    '<button class="passLink" id="starLink" aria-haspopup="dialog">' +
    icon('biscuit') +
    'Star pass</button>'
  );
}
// Refresh the active picker even when the original dialog has been closed.
function refreshWallet(look?: number | null) {
  if (look != null && ['setup', 'shop', 'home'].includes(game.screen)) game.hat = look;
  for (const counter of document.querySelectorAll('#shop .coins,#openShop .coins'))
    counter.innerHTML = icon('biscuit') + Scores.balance;
  findElement('starLink')?.dispatchEvent(new CustomEvent('packed', { detail: look }));
  findElement('passBalance')?.dispatchEvent(new Event('refresh'));
}
export function showPass(address = '') {
  const linked = !!game.family?.passStatus;
  openPocket(
    'Star pass',
    '<p class="passTotal">' +
      icon('biscuit') +
      '<span id="passBalance"></span></p>' +
      (linked
        ? ''
        : '<div class="passTabs" role="group" aria-label="Star pass actions"><button id="visitTab">Join lobby</button><button id="copyTab">Copy &amp; save</button></div>') +
      '<section id="visitPanel" class="passPanel">' +
      '<label for="lobbyAddress">Match the address on the lobby screen</label>' +
      '<form class="passLine" id="visitForm"><input id="lobbyAddress" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="192.168.0.12:4321" maxlength="50" required>' +
      action('visitLobby', 'Join', 'flag') +
      '</form></section>' +
      '<section id="copyPanel" class="passPanel">' +
      '<div class="passLine fileActions">' +
      action('savePass', 'Save file', '', 'small') +
      action('loadPass', 'Load file', '', 'small') +
      '<input hidden id="passFile" type="file" accept=".json,.txt,application/json,text/plain" aria-label="Star pass file"></div>' +
      '<div class="passLine"><input id="outPass" readonly aria-label="Your Star pass" spellcheck="false">' +
      action('copyPass', 'Copy pass', '', 'small') +
      '</div>' +
      '<form class="passLine" id="bringPass"><input id="inPass" maxlength="4096" placeholder="Paste a pass" aria-label="Paste a Star pass" autocomplete="off" autocorrect="off" spellcheck="false">' +
      action('usePass', 'Import', '', 'big') +
      '</form></section>' +
      '<p role="status" id="passStatus"></p>',
  );
  const out = $('outPass'),
    input = $('inPass'),
    status = $('passStatus'),
    copy = $('copyPass');
  const use = $('usePass'),
    balance = $('passBalance'),
    file = $('passFile');
  function message(text: string) {
    status.textContent = text + (Scores.saved ? '' : ' Saved for this session only.');
  }
  function refresh() {
    out.value = Scores.starPass();
    out.placeholder = 'No biscuits yet';
    copy.disabled = !out.value;
    balance.textContent = Scores.balance + ' biscuit' + (Scores.balance === 1 ? '' : 's');
    use.disabled = !input.value.trim();
  }
  function select(visit: boolean) {
    if (!linked) {
      $('visitTab').setAttribute('aria-pressed', String(visit));
      $('copyTab').setAttribute('aria-pressed', String(!visit));
    }
    $('visitPanel').hidden = !visit;
    $('copyPanel').hidden = visit;
    message(
      linked
        ? game.family!.passStatus
        : visit
          ? 'Join a trusted lobby and keep this tab open. Your biscuits and outfits come back automatically.'
          : 'Only biscuits and outfits travel. A file also remembers what you’re wearing.',
    );
  }
  balance.addEventListener('refresh', refresh);
  refresh();
  select(!linked);
  if (!linked) {
    $('visitTab').onclick = () => select(true);
    $('copyTab').onclick = () => select(false);
    const field = $('lobbyAddress');
    const recent = Travel.recent();
    field.value = address || recent[0]?.host || '';
    field.onfocus = () => field.select();
    if (recent.length) {
      const list = document.createElement('datalist');
      list.id = 'pastLobbies';
      for (const { host } of recent) list.append(new Option(host, host));
      field.after(list);
      field.setAttribute('list', list.id);
    }
    $('visitForm').onsubmit = (e) => {
      e.preventDefault();
      field.blur();
      Travel.open(field.value, message, refreshWallet);
    };
  }
  out.onclick = () => out.select();
  copy.onclick = async () => {
    refresh();
    if (!out.value) return;
    out.focus();
    out.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {}
    if (!copied)
      try {
        await navigator.clipboard.writeText(out.value);
        copied = true;
      } catch {}
    message(
      copied
        ? 'Copied! Paste it in Star pass at your next lobby.'
        : 'Select the top code and choose Copy.',
    );
  };
  function imported(result: ImportResult, look?: number | null) {
    if (result.error) {
      message(result.error);
      return;
    }
    input.value = '';
    input.blur();
    refreshWallet(look);
    message(result.changed ? 'Biscuits and outfits packed!' : 'Your tin already includes this pass.');
  }
  input.oninput = () => {
    use.disabled = !input.value.trim();
  };
  $('bringPass').onsubmit = (e) => {
    e.preventDefault();
    imported(Scores.importStars(input.value));
  };
  $('savePass').onclick = () => {
    const data = Scores.snapshot();
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Star-pass.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    message('Choose Load file in the other game to bring your tin across.');
  };
  $('loadPass').onclick = () => file.click();
  file.onchange = async () => {
    const selected = file.files?.[0];
    if (!selected) return;
    file.value = '';
    try {
      if (selected.size > 8192) throw Error();
      const text = (await selected.text()).trim();
      if (!file.isConnected || !pocket.open) return;
      const value = /^dgs1-/i.test(text) ? { pass: text } : JSON.parse(text);
      imported(Scores.applySnapshot(value), value.look);
    } catch {
      message('Choose the Star-pass.json file saved by the game.');
    }
  };
}
