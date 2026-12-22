import type { Goal } from '../engine/chase.ts';
import { game } from '../session.ts';
import { $, icon } from './dom.ts';

export function goals(selected: Goal) {
  if (game.family) return '';
  return (
    '<div class="modes" role="group" aria-label="Chase goal">' +
    '<button class="mode" id="endless" aria-pressed="' +
    (selected === 'endless') +
    '">' +
    icon('infinity') +
    'Endless</button>' +
    '<button class="mode" id="escape" aria-pressed="' +
    (selected === 'escape') +
    '">' +
    icon('flag') +
    'Escape</button></div>'
  );
}

export function bindGoals(choose: (goal: Goal) => void) {
  if (game.family) return;
  for (const goal of ['endless', 'escape'] as const) {
    $(goal).onclick = () => {
      $('escape').setAttribute('aria-pressed', String(goal === 'escape'));
      $('endless').setAttribute('aria-pressed', String(goal === 'endless'));
      choose(goal);
    };
  }
}
