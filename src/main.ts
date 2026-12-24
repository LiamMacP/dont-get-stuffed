import { bindInput, clearPress } from './controls/input.ts';
import { $, helpButton, soundButton, audioPanel } from './ui/dom.ts';
import { showSetup } from './ui/setup.ts';
import { showScores, pause } from './ui/results.ts';
import { typeDigit } from './ui/classic.ts';
import { countdown } from './round.ts';
import { teachMove, leaveLesson, showHelp } from './ui/tutorial.ts';
import { showShop } from './ui/shop.ts';
import { showAwards } from './ui/album.ts';
import { AudioGame } from './audio/sound.ts';
import { savePins } from './ui/notices.ts';
import { wake, startLoop } from './loop.ts';
import { timing } from './session.ts';
import { fit } from './rendering/viewport.ts';
import { updateSound } from './ui/settings.ts';
import { home, prepareMenus } from './ui/screen.ts';
import { Travel } from './ui/travel.ts';
import { showPass } from './ui/star-pass.ts';
import { update } from './play.ts';

// Self-hosted copies must never report visits to the official site.
if (import.meta.env.MODE !== 'family' && location.origin === 'https://stuffed.northernsoftware.co.uk') {
  const links = document.querySelector<HTMLTemplateElement>('#official');
  if (links) $('homeLinks').prepend(document.importNode(links.content, true));
}

bindInput({ teachMove, leaveLesson, typeDigit, countdown, pause });
$('play').onclick = () => showSetup();
$('scores').onclick = () => showScores();
helpButton.onclick = showHelp;
$('shop').onclick = () => showShop(showSetup);
$('pause').onclick = pause;
$('medals').onclick = () => showAwards();
function menuButton(e: Event) {
  if (!(e.target instanceof Element)) return;
  const btn = e.target.closest('button');
  if (btn && btn !== soundButton && !btn.closest('.pad') && !audioPanel.contains(btn)) return btn;
  return undefined;
}
// Let the audio clock start on release, before the first click builds a menu.
// Playback still requires the click, which also covers keyboard activation.
document.addEventListener(
  'pointerup',
  (e) => {
    if (e.button === 0 && menuButton(e)) AudioGame.wake();
  },
  { capture: true, once: true },
);
document.addEventListener(
  'click',
  (e) => {
    const btn = menuButton(e);
    if (!btn) return;
    AudioGame.wake();
    AudioGame.sfx(btn === $('play') ? 'gobble' : 'click');
  },
  true,
);
window.addEventListener('blur', () => {
  pause();
  clearPress();
});
window.addEventListener('pagehide', savePins);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    savePins();
  } else wake();
  timing.lastFrame = performance.now();
});
document.addEventListener('close', wake, true);
window.addEventListener('pageshow', wake);
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', pause);
fit();
updateSound();
if (import.meta.env.MODE === 'family') {
  const { startFamily } = await import('./family/client.ts');
  startFamily();
} else {
  AudioGame.prepare();
  home();
  window.addEventListener('load', prepareMenus, { once: true });
  // A family QR can route via the player's usual copy of the game.
  const invite = Travel.lobby(new URLSearchParams(location.hash.slice(1)).get('join') || '');
  if (invite) showPass(invite.host);
}
startLoop(update);
