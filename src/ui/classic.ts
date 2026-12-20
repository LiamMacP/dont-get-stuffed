import { classicGate, findElement, $, action, icon } from './dom.ts';
import { game, Scores } from '../session.ts';
import { clearPress } from '../controls/input.ts';

// A local family latch, reset at the title, on a player change or when
// selecting Kids. Scores can be viewed without launching Classic.
const familyCode = '2512';
let entry = '',
  afterCode: (() => void) | null = null,
  resetKind = '',
  gateMessage = '';
$('gatePad').innerHTML =
  [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => action('digit' + n, n, '', 'small')).join('') +
  action('gateCancel', 'Cancel', '', 'small') +
  action('digit0', 0, '', 'small') +
  '<button class="small" id="eraseDigit" aria-label="Delete digit">' +
  icon('erase') +
  '</button>';
function paintEntry(message = gateMessage) {
  $('gateMessage').textContent = message;
  for (let i = 0; i < 4; i++) $('gateDots').children[i].classList.toggle('filled', i < entry.length);
}
export function askForCode(done: () => void, reset = '') {
  if (game.classicPlayer && !reset) {
    done();
    return;
  }
  resetKind = reset;
  $('gateTitle').textContent =
    reset === 'all' ? 'Clear all?' : reset === 'boards' ? 'Clear scores?' : 'Classic mode';
  gateMessage =
    reset === 'all'
      ? 'Enter the family code to erase all game data here. This can’t be undone.'
      : reset === 'boards'
        ? 'Enter the family code to erase both leaderboards. This can’t be undone.'
        : 'Grown-ups, enter the four-digit code.';
  clearPress();
  entry = '';
  afterCode = done;
  paintEntry();
  classicGate.showModal();
}
export function typeDigit(key: string) {
  if (!classicGate.open) return;
  entry = key === 'erase' ? entry.slice(0, -1) : entry + key;
  if (entry.length < 4) {
    paintEntry();
    return;
  }
  if (entry !== familyCode) {
    entry = '';
    paintEntry('Oops! That code didn’t match. Try again.');
    return;
  }
  const done = afterCode;
  // A replay may keep the code, a different player may not.
  game.classicPlayer = resetKind
    ? null
    : Scores.id(findElement('name')?.value) || Scores.id(game.nickname);
  entry = '';
  afterCode = null;
  classicGate.close();
  done?.();
}
for (let i = 0; i <= 9; i++) $('digit' + i).onclick = () => typeDigit(String(i));
$('eraseDigit').onclick = () => typeDigit('erase');
$('gateCancel').onclick = () => classicGate.close();
classicGate.onclose = () => {
  if (!classicGate.open) {
    entry = '';
    afterCode = null;
    paintEntry();
  }
};
export function modes(active: boolean, ranking = false) {
  return (
    '<div class="modes" role="group" aria-label="Game mode">' +
    '<button class="mode" id="kids" aria-pressed="' +
    active +
    '">' +
    icon('carrot') +
    'Kids mode</button>' +
    '<button class="mode" id="classic" aria-pressed="' +
    !active +
    '">' +
    icon(ranking || game.classicPlayer ? 'chef' : 'lock') +
    'Classic</button></div>'
  );
}
export function selectMode(k: boolean) {
  if (!k && !game.classicPlayer) {
    askForCode(() => selectMode(false));
    return;
  }
  if (k) game.classicPlayer = null;
  game.kids = k;
  $('classic').innerHTML = icon(k ? 'lock' : 'chef') + 'Classic';
  $('classic').setAttribute('aria-label', k ? 'Classic, enter code' : 'Classic');
  $('classic').setAttribute('aria-pressed', String(!k));
  $('kids').setAttribute('aria-pressed', String(k));
  $('kids').title = 'The chef has a carrot for you.';
  $('classic').title = 'Lose your last heart and you’re dinner.';
}
