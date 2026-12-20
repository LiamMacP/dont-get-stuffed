import { $ } from '../ui/dom.ts';
import { type Move } from '../engine/course.ts';
import { AudioGame } from '../audio/sound.ts';

// Haptics are local to the hand on this device. Keyboard actions, remote
// runners and input replays never call into this module.
export const TouchFeedback = (() => {
  const setting = $('haptics'),
    key = 'dgs-haptics';
  const vibrates = typeof navigator.vibrate === 'function';
  const nativeSwitch = !vibrates && 'switch' in document.createElement('input');
  const touch = navigator.maxTouchPoints > 0 || matchMedia('(any-pointer:coarse)').matches;
  const controls: HTMLInputElement[] = [];
  $('touchOption').hidden = !touch || (!vibrates && !nativeSwitch);
  if (nativeSwitch) $('touchHint').textContent = 'Tap for a tick. Holds light up.';
  // On iPhone a direct tap can carry on sliding after the native tick.
  const hold = $('tapHold'),
    holdKey = 'dgs-tap-hold';
  $('holdOption').hidden = !touch || !nativeSwitch;
  try {
    hold.checked = localStorage.getItem(holdKey) === '1';
  } catch {}
  hold.onchange = () => {
    try {
      localStorage.setItem(holdKey, hold.checked ? '1' : '0');
    } catch {}
  };
  try {
    setting.checked = localStorage.getItem(key) !== '0';
  } catch {}
  function sync() {
    for (const input of controls) input.hidden = !setting.checked;
  }
  function pulse(move: Move) {
    if (!setting.checked) return;
    if (vibrates) {
      try {
        navigator.vibrate(move === 'slide' ? 16 : 10);
      } catch {}
    } else if (nativeSwitch && move === 'slide') {
      // A native switch ticks on a tap, which a long press may never
      // become. Give immediate feedback even with a finger still down.
      AudioGame.sfx('contact');
    }
  }
  setting.onchange = () => {
    sync();
    try {
      localStorage.setItem(key, setting.checked ? '1' : '0');
    } catch {}
    pulse('jump');
  };
  function reset() {
    setting.checked = true;
    hold.checked = false;
    sync();
    try {
      localStorage.removeItem(key);
      localStorage.removeItem(holdKey);
      return true;
    } catch {
      return false;
    }
  }
  function pad(button: HTMLElement) {
    if (!touch || !nativeSwitch) return button;
    // iPhone provides a system tick on a direct tap of a native switch.
    // Keep the labelled button for keyboard and assistive input. Both
    // surfaces share one pointer handler and exactly the same hit area.
    const wrapper = document.createElement('div'),
      input = document.createElement('input');
    wrapper.className = 'pad touchPad';
    wrapper.id = button.id;
    button.removeAttribute('id');
    button.className = 'padKey';
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.className = 'tapSwitch';
    input.tabIndex = -1;
    input.setAttribute('aria-hidden', 'true');
    input.onchange = () => input.blur();
    button.before(wrapper);
    wrapper.append(button, input);
    controls.push(input);
    sync();
    // WebKit sizes this native control intrinsically, regardless of CSS width.
    const size = new ResizeObserver(() => {
      if (input.offsetWidth && input.offsetHeight)
        input.style.transform =
          'scale(' +
          wrapper.clientWidth / input.offsetWidth +
          ',' +
          wrapper.clientHeight / input.offsetHeight +
          ')';
    });
    size.observe(wrapper);
    size.observe(input);
    return wrapper;
  }
  return {
    pulse,
    pad,
    reset,
    get tapHold() {
      return nativeSwitch && hold.checked;
    },
  };
})();
