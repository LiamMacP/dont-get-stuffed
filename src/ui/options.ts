import { fullButton, soundButton, openPocket } from './dom.ts';
import { game } from '../session.ts';
import { AudioGame } from '../audio/sound.ts';
import { fit } from '../rendering/viewport.ts';

const root = document.documentElement;
export const requestFull =
  (document.fullscreenEnabled && root.requestFullscreen) ||
  (document.webkitFullscreenEnabled && root.webkitRequestFullscreen);
export const installed =
  navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const appleMobile =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const phoneHelp = location.protocol !== 'file:' && (appleMobile || navigator.maxTouchPoints > 0);
if (!requestFull && phoneHelp) option(fullButton, 'full', 'How to play full screen');
function option(btn: HTMLElement, symbol: string, label: string) {
  btn.setAttribute('aria-label', label);
  btn.title = label;
  btn.querySelector('use')!.setAttribute('href', '#i-' + symbol);
}
export function soundIcon() {
  if (game.family?.playing) soundButton.removeAttribute('aria-haspopup');
  else soundButton.setAttribute('aria-haspopup', 'dialog');
  if (game.screen === 'home') option(soundButton, 'settings', 'Settings, sound and saved data');
  else
    option(
      soundButton,
      AudioGame.muted ? 'quiet' : 'sound',
      game.family?.playing
        ? AudioGame.muted
          ? 'Unmute'
          : 'Mute'
        : 'Sound settings' + (AudioGame.muted ? ' (muted)' : ''),
    );
}

function fullActive() {
  return document.fullscreenElement || document.webkitFullscreenElement;
}
function fullChange() {
  option(
    fullButton,
    fullActive() ? 'small' : 'full',
    fullActive() ? 'Exit full screen' : 'Enter full screen',
  );
  fit();
}
function fullGuide() {
  const steps = appleMobile
    ? 'Open this page in <b>Safari</b>. Tap <b>Share</b>, then <b>Add to Home Screen</b>. Turn on <b>Open as Web App</b> if shown and tap <b>Add</b>.'
    : 'Open the browser menu and choose <b>Install app</b> or <b>Add to Home Screen</b> if available.';
  openPocket(
    'Full screen',
    '<p class="fullHelp">This tab can’t hide the browser controls. Launch the game from your Home Screen instead.</p>' +
      '<p class="fullHelp">' +
      steps +
      '</p>' +
      '<p class="fullHelp">Save your <b>Star pass</b> in the shop first. Then open the star icon to play.</p>',
  );
}
fullButton.onclick = async () => {
  if (!requestFull) return fullGuide();
  try {
    if (fullActive()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else await requestFull.call(root, { navigationUI: 'hide' });
  } catch {
    if (phoneHelp) fullGuide();
    else fullButton.hidden = true;
  }
};
document.addEventListener('fullscreenchange', fullChange);
document.addEventListener('webkitfullscreenchange', fullChange);
