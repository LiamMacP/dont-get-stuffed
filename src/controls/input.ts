import { type Move } from '../engine/course.ts';
import { game, type GameScreen } from '../session.ts';
import { classicGate, findElement, $, stage, audioPanel, pocket } from '../ui/dom.ts';
import { Chase } from '../engine/chase.ts';
import { AudioGame } from '../audio/sound.ts';
import { TouchFeedback } from './feedback.ts';

let slideLocked = false;
// Keyboard and touch share one set of held actions. A manual pause
// preserves a held slide, while losing focus releases all physical input.

type Gesture = { x: number; y: number; left: boolean; hold?: number; moved?: boolean };
const heldKeys = new Set<string>(),
  pointerIds = new Map<number, Move>(),
  gestures = new Map<number, Gesture>();
const bindings: Record<string, Move> = {
  ArrowUp: 'jump',
  Space: 'jump',
  KeyW: 'jump',
  ArrowDown: 'slide',
  KeyS: 'slide',
};
export function clearPress(preserveSlide = false) {
  const held = preserveSlide && game.run?.held;
  for (const g of gestures.values()) clearTimeout(g.hold);
  gestures.clear();
  for (const key of heldKeys) if (!held || bindings[key] !== 'slide') heldKeys.delete(key);
  for (const [id, key] of pointerIds) if (!held || key !== 'slide') pointerIds.delete(id);
  $('jump').classList.remove('held');
  if (!held) {
    slideLocked = false;
    $('slide').classList.remove('held');
    if (game.run?.held) game.family?.input('up');
    Chase.release(game.run, 'slide');
  }
}
export function bindInput({
  teachMove,
  leaveLesson,
  typeDigit,
  countdown,
  pause,
}: {
  teachMove: (move: Move) => void;
  leaveLesson: () => void;
  typeDigit: (key: string) => void;
  countdown: () => void;
  pause: () => void;
}) {
  $('tapHold').addEventListener('change', () => {
    if (!$('tapHold').checked) clearPress();
  });

  function press(key: Move) {
    if (game.screen === 'practice') {
      teachMove(key);
      return;
    }
    if (game.screen !== 'play' || !game.run || Chase.finishing(game.run)) return;
    if (key === 'jump' && slideLocked) {
      slideLocked = false;
      $('slide').classList.remove('held');
    }
    if (key === 'slide' && !Chase.isSliding(game.run)) AudioGame.sfx('slide');
    Chase.press(game.run, key);
    game.family?.input(key);
    $(key).classList.add('held');
  }
  function release(key: Move) {
    if (key === 'slide' && slideLocked) return;
    for (const code of heldKeys) if (bindings[code] === key) return;
    for (const action of pointerIds.values()) if (action === key) return;
    $(key).classList.remove('held');
    if (key === 'slide' && game.run?.held) game.family?.input('up');
    Chase.release(game.run, key);
  }
  // The two buttons act on contact. In the rest of the chase, wait to tell
  // a tap from a swipe so a downward swipe on the right never jumps first.
  function thumbMove(id: number, key: Move) {
    const g = gestures.get(id);
    if (!g) return;
    clearTimeout(g.hold);
    gestures.delete(id);
    pointerIds.set(id, key);
    TouchFeedback.pulse(key);
    press(key);
  }
  stage.addEventListener('pointerdown', (e) => {
    if (
      audioPanel.open ||
      e.pointerType === 'mouse' ||
      !['play', 'practice'].includes(game.screen) ||
      (e.target as HTMLElement).closest('button,input,.pad') ||
      $('touch').hidden
    )
      return;
    const rect = stage.getBoundingClientRect();
    const id = e.pointerId,
      g: Gesture = { x: e.clientX, y: e.clientY, left: e.clientX < rect.left + rect.width / 2 };
    e.preventDefault();
    AudioGame.wake();
    stage.setPointerCapture(id);
    gestures.set(id, g);
    if (g.left) g.hold = window.setTimeout(() => thumbMove(id, 'slide'), 125);
  });
  function swipe(e: PointerEvent) {
    const g = gestures.get(e.pointerId);
    if (!g) return;
    const dx = Math.abs(e.clientX - g.x),
      dy = e.clientY - g.y;
    if (dx > 7 || Math.abs(dy) > 7) {
      clearTimeout(g.hold);
      g.moved = true;
    }
    if (Math.abs(dy) >= 17 && Math.abs(dy) > dx * 1.12)
      thumbMove(e.pointerId, dy < 0 ? 'jump' : 'slide');
  }
  stage.addEventListener('pointermove', swipe);
  function liftThumb(e: PointerEvent) {
    if (e.type === 'pointerup') swipe(e);
    const g = gestures.get(e.pointerId);
    if (g) {
      if (e.type === 'pointerup' && !g.moved) thumbMove(e.pointerId, g.left ? 'slide' : 'jump');
      else {
        clearTimeout(g.hold);
        gestures.delete(e.pointerId);
      }
    }
    const key = pointerIds.get(e.pointerId);
    if (key) {
      pointerIds.delete(e.pointerId);
      release(key);
    }
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    stage.addEventListener(event, liftThumb);
  for (const name of ['jump', 'slide'] as const) {
    const button = TouchFeedback.pad($(name));
    button.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !['practice', 'play'].includes(game.screen)) return;
      if ((e.target as HTMLElement).tagName !== 'INPUT') {
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
      }
      AudioGame.wake();
      if (
        name === 'slide' &&
        game.screen === 'play' &&
        e.pointerType === 'touch' &&
        TouchFeedback.tapHold
      ) {
        slideLocked = !slideLocked;
        if (!slideLocked) {
          release(name);
          return;
        }
      }
      pointerIds.set(e.pointerId, name);
      if (e.pointerType === 'touch') TouchFeedback.pulse(name);
      press(name);
    });
    function up(e: PointerEvent) {
      if (e.type === 'pointercancel' && name === 'slide') slideLocked = false;
      pointerIds.delete(e.pointerId);
      release(name);
    }
    button.addEventListener('pointerup', up);
    button.addEventListener('lostpointercapture', up);
    button.addEventListener('pointercancel', up);
    button.addEventListener('click', (e) => {
      if (e.detail === 0 && (e.target as HTMLElement).tagName !== 'INPUT') {
        press(name);
        release(name);
      }
    });
    button.oncontextmenu = (e) => e.preventDefault();
  }
  document.addEventListener('keydown', (e) => {
    const { target, code } = e;
    if (!(target instanceof HTMLElement)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (pocket.open) return;
    if (classicGate.open) {
      if (e.key === 'Backspace' || /^[0-9]$/.test(e.key)) {
        e.preventDefault();
        if (!e.repeat) typeDigit(e.key === 'Backspace' ? 'erase' : e.key);
      }
      return;
    }
    if (audioPanel.open) {
      if (code === 'KeyM' && !e.repeat && $('dataSection').hidden) $('muteAll').click();
      return;
    }
    if (target.tagName === 'SELECT' || (target.id === 'album' && code === 'Space')) return;
    if (target.id === 'steady') {
      if (code === 'Escape' || code === 'KeyP' || code === 'Enter') {
        e.preventDefault();
        countdown();
      }
      return;
    }
    if (target.tagName === 'INPUT' && game.screen === 'lobby') return;
    if (target.tagName === 'INPUT') {
      if (code === 'Enter' || code === 'NumpadEnter') {
        e.preventDefault();
        target.blur();
        $('start').focus();
      } else if (code === 'Escape') target.blur();
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (e.repeat) return;
      if (game.screen === 'practice' && code === 'Escape') {
        leaveLesson();
        return;
      }
      if (game.screen === 'pause') countdown();
      else if (game.screen === 'play' || game.screen === 'count') pause();
      else if (
        code === 'Escape' &&
        ['help', 'setup', 'shop', 'final', 'scores', 'awards'].includes(game.screen)
      )
        $('back').click();
      return;
    }
    if (code === 'KeyM' && !e.repeat) {
      $('muteAll').click();
      return;
    }
    if (
      game.screen === 'practice' &&
      (code === 'Enter' || code === 'NumpadEnter' || (code === 'Space' && game.lesson?.step === 2))
    ) {
      if (target.tagName === 'BUTTON' && !target.classList.contains('pad')) return;
      e.preventDefault();
      if (!e.repeat) leaveLesson();
      return;
    }
    const live = ['count', 'play', 'practice'].includes(game.screen);
    if (live && bindings[code]) {
      e.preventDefault();
      if (game.screen === 'count') {
        if (game.run && game.run.time > 0 && bindings[code] === 'slide' && !heldKeys.has(code)) {
          heldKeys.add(code);
          Chase.press(game.run, 'slide');
        }
        return;
      }
      if (e.repeat) return;
      AudioGame.wake();
      heldKeys.add(code);
      press(bindings[code]);
      return;
    }
    if (!live && (code === 'Enter' || code === 'NumpadEnter' || code === 'Space')) {
      if (target.tagName === 'A') return;
      if (e.repeat || performance.now() < game.lockedUntil) {
        e.preventDefault();
        return;
      }
      if (target.tagName === 'BUTTON') return;
      const id = actionTarget();
      if (id) {
        e.preventDefault();
        findElement(id)?.click();
      }
    }
  });
  document.addEventListener('keyup', (e) => {
    if (bindings[e.code]) {
      heldKeys.delete(e.code);
      release(bindings[e.code]);
    }
  });
}
const actionTarget = () =>
  (
    ({
      home: 'play',
      setup: findElement('outfitDone')?.hidden === false ? 'outfitDone' : 'start',
      shop: 'shopDone',
      help: 'got',
      scores: 'boardAction',
      awards: 'awardsDone',
      final: 'again',
      pause: 'resume',
    }) as Partial<Record<GameScreen, string>>
  )[game.screen];
