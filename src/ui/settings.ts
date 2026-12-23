import { soundIcon } from './options.ts';
import { $, audioPanel, stage, soundButton } from './dom.ts';
import { AudioGame } from '../audio/sound.ts';
import { game, Scores, view, reduced, timing } from '../session.ts';
import { askForCode } from './classic.ts';
import { Travel } from './travel.ts';
import { TouchFeedback } from '../controls/feedback.ts';
import { resizeBuffer } from '../rendering/viewport.ts';
import { resetNotices } from './notices.ts';
import { home } from './screen.ts';
import { countdown } from '../round.ts';
import { clearPress } from '../controls/input.ts';

function updateChannel(part: 'music' | 'effects') {
  const value = AudioGame.level(part),
    toggle = $(part + 'Toggle'),
    range = $(part === 'music' ? 'musicVolume' : 'effectsVolume');
  if (range.valueAsNumber !== value) range.valueAsNumber = value;
  range.style.setProperty('--level', value + '%');
  range.setAttribute('aria-valuetext', value + '%');
  $(part + 'Value').textContent = value + '%';
  if (toggle.getAttribute('aria-checked') !== String(value > 0)) {
    toggle.setAttribute('aria-checked', String(value > 0));
    toggle.querySelector('use')!.setAttribute('href', value ? '#i-sound' : '#i-quiet');
  }
}
export function updateSound() {
  soundIcon();
  $('muteAll').textContent = AudioGame.muted ? 'Unmute' : 'Mute all';
  updateChannel('music');
  updateChannel('effects');
}
for (const part of ['music', 'effects'] as const) {
  const control = $(part === 'music' ? 'musicVolume' : 'effectsVolume');
  control.oninput = () => {
    const muted = AudioGame.muted;
    AudioGame.volume(part, control.valueAsNumber);
    if (muted !== AudioGame.muted) updateSound();
    else updateChannel(part);
  };
  control.onchange = () => {
    AudioGame.saveMix();
    AudioGame.preview(part);
  };
  $(part + 'Toggle').onclick = () => {
    AudioGame.toggle(part);
    updateSound();
    AudioGame.preview(part);
  };
}
$('muteAll').onclick = () => {
  AudioGame.mute();
  updateSound();
};
$('soundDone').onclick = () => audioPanel.close();
function settings(data = false) {
  $('audioHeading').textContent = data
    ? 'Clear data'
    : game.screen === 'home' || !$('touchOption').hidden
      ? 'Settings'
      : 'Sound check';
  $('manageData').hidden = game.screen !== 'home';
  $('mixSection').hidden = data;
  $('dataSection').hidden = !data;
  if (data)
    $('resetStatus').textContent =
      'For everyone playing in this browser. Both options need the family code.';
  if (audioPanel.open) $(data ? 'backToMix' : 'manageData').focus();
}
$('manageData').onclick = () => settings(true);
$('backToMix').onclick = () => settings();
function resetSavedData(all: boolean) {
  if (game.screen !== 'home') return;
  askForCode(
    () => {
      let saved;
      if (all) {
        saved = Scores.clearGame();
        if (!Travel.clear()) saved = false;
        if (!AudioGame.restoreDefaults()) saved = false;
        if (!TouchFeedback.reset()) saved = false;
        view.steadyPreference = null;
        view.autoSteady = reduced;
        resizeBuffer(stage.clientWidth);
        try {
          localStorage.removeItem('dgs-practised');
          localStorage.removeItem('dgs-steady');
        } catch {
          saved = false;
        }
        game.nickname = 'Gobbles';
        game.hat = 0;
        game.practised = false;
        game.lastSeed = null;
        resetNotices();
        updateSound();
        home();
      } else saved = Scores.clearBoards();
      $('resetStatus').textContent = saved
        ? all
          ? 'Game data cleared. Ready for a fresh start!'
          : 'All leaderboards cleared. Your medals and outfits are safe.'
        : 'Cleared for this session. The browser blocked changes to saved data.';
      $('backToMix').focus();
    },
    all ? 'all' : 'boards',
  );
}
$('clearBoards').onclick = () => resetSavedData(false);
$('clearGame').onclick = () => resetSavedData(true);
audioPanel.onclose = () => {
  timing.lastFrame = performance.now();
  if (!game.family?.playing && (game.screen === 'play' || game.screen === 'count')) countdown();
};
soundButton.onclick = () => {
  if (game.family?.playing) {
    $('muteAll').click();
    return;
  }
  clearPress(true);
  settings();
  $('soundDone').textContent = ['play', 'count'].includes(game.screen) ? 'Resume' : 'Done';
  audioPanel.showModal();
};
