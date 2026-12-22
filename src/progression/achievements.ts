import { Wardrobe, type Part } from './wardrobe.ts';
import type { Run, Result } from '../engine/chase.ts';
type Goal = [
  stat: string,
  goal: number,
  title: string,
  description: string,
  icon: string,
  oldId?: string,
];
export type Medal = (typeof catalogue)[number];
export type Stats = { pins?: string[]; edition?: number; [stat: string]: number | string[] | undefined };
// All targets are monotone personal records or lifetime totals. Keep the
// underlying numbers, so opening the book never triggers an unlock or a save.

// The optional final field is the permanent ID of an earlier medal.
// Retaining it keeps the album, interrupted runs and old awards in sync.
const groups: [string, Goal[]][] = [
  [
    'Out of the oven',
    [
      ['runs', 1, 'Leg It!', 'Finish a chase. Dinner can wait.', 'boot'],
      [
        'metres',
        750,
        'Free Range',
        'Run 750 m in one chase. Who left the gate open?',
        'flag',
        'metres-100',
      ],
      [
        'threeK',
        3,
        'Gone for a Waddle',
        'Run 3 km in each of three chases. No bus pass.',
        'boot',
        'metres-500',
      ],
      [
        'kilometres',
        10,
        'Poultry in Motion',
        'Reach a kilometre on ten runs. Two drumsticks, no brakes.',
        'flag',
        'metres-1000',
      ],
      [
        'metres',
        5000,
        'Catch Me in January',
        'Cover 5,000 m in one chase. Pack a scarf.',
        'boot',
        'metres-2500',
      ],
      [
        'minuteRuns',
        5,
        'Buying Thyme',
        'Keep the chef waiting a minute on five runs.',
        'clock',
        'seconds-30',
      ],
      [
        'seconds',
        120,
        'Minute to Wing It',
        'Survive two minutes. The sprouts have gone cold.',
        'clock',
        'seconds-60',
      ],
      [
        'seconds',
        300,
        'Dinner Is Cancelled',
        'Survive five minutes. Someone order a pizza.',
        'clock',
        'seconds-180',
      ],
    ],
  ],
  [
    'Presents & pants',
    [
      ['gifts', 1, 'No Peeking', 'Jump a present without unwrapping it.', 'gift'],
      [
        'laundryRuns',
        5,
        'Undercover Bird',
        'Clear ten washing lines in each of five chases.',
        'hanger',
        'lines-1',
      ],
      [
        'allStacks',
        75,
        'Stack to the Future',
        'Jump 75 stacks across your runs. Mind the bows.',
        'gift',
        'stacks-5',
      ],
      ['towers', 20, 'Air Mail', 'Clear 20 triple stacks in a single chase.', 'gift', 'towers-3'],
      [
        'allLong',
        100,
        'The Long Johns',
        'Slide under 100 extra-long washing lines in total.',
        'hanger',
        'longLines-3',
      ],
      [
        'fullSets',
        5,
        'Seen It All',
        'Clear all five gift shapes and three line lengths in five separate runs.',
        'gift',
        'shapes-8',
      ],
      [
        'totalGifts',
        500,
        'Return to Sender',
        'Get past 500 presents in total. Stacks count once.',
        'gift',
        'totalGifts-100',
      ],
      [
        'totalLines',
        500,
        'Wash Day Veteran',
        'Duck under 500 lines in total. Still no matching socks.',
        'hanger',
        'totalLines-100',
      ],
    ],
  ],
  [
    'Biscuit business',
    [
      [
        'cookies',
        40,
        'Crumbs!',
        'Grab 40 biscuits in one chase. Leave room for tea.',
        'biscuit',
        'cookies-10',
      ],
      [
        'tinRuns',
        5,
        'Dunk & Disorderly',
        'Pocket 250 biscuits on each of five runs. What pockets?',
        'biscuit',
        'cookies-50',
      ],
      [
        'cookies',
        1000,
        'Taking the Biscuit',
        'Collect 1,000 biscuits in one run. All of them yours.',
        'biscuit',
        'cookies-150',
      ],
      [
        'midair',
        400,
        'In-flight Snacks',
        'Catch 400 stars in the air in one run. Drinks cost extra.',
        'wing',
        'midair-12',
      ],
      [
        'low',
        450,
        'Five-Second Rule',
        'Grab 450 stars while sliding in one run. Snow counts as icing.',
        'hanger',
        'low-12',
      ],
      [
        'bestChain',
        60,
        'No Crumb Left Behind',
        'Catch 60 stars in a row without missing one.',
        'biscuit',
        'bestChain-9',
      ],
      [
        'flawlessTins',
        12,
        'Two Dozen, Please',
        'Make a streak of 24 stars in 12 separate chases.',
        'biscuit',
        'bestChain-24',
      ],
      [
        'totalCookies',
        10000,
        'Tin Tycoon',
        'Collect 10,000 biscuits in total. Spent ones count too.',
        'store',
        'totalCookies-1500',
      ],
    ],
  ],
  [
    'Close shaves',
    [
      [
        'bestClean',
        30,
        'Duck, Duck, Turkey',
        'Clear 30 obstacles in a row without touching one.',
        'wing',
        'bestClean-5',
      ],
      [
        'bestClean',
        200,
        'No Fowl Play',
        'Clear 200 obstacles in a row. Shield saves break the streak.',
        'heart',
        'bestClean-20',
      ],
      [
        'cleanTime',
        180,
        'Mint Condition',
        'Survive three minutes without losing a heart.',
        'clock',
        'cleanTime-60',
      ],
      [
        'bestLast',
        20,
        'Down to the Wire',
        'Clear 20 obstacles in a row on your last heart.',
        'heart',
        'bestLast-5',
      ],
      [
        'bestLast',
        60,
        'The Last Gobble',
        'Clear 60 in a row on your last heart. No pressure.',
        'heart',
        'bestLast-12',
      ],
      [
        'heartsWon',
        1,
        'Rooting for You',
        'Jump for a minute-mark carrot and win back a heart.',
        'carrot',
      ],
      [
        'heartsWon',
        4,
        'Second Helpings',
        'Win back four hearts in the same chase.',
        'heart',
        'heartsWon-2',
      ],
      [
        'saladDays',
        5,
        'Five a Day',
        'Eat a heart carrot in five different chases. Practically a salad.',
        'carrot',
        'allHearts-5',
      ],
    ],
  ],
  [
    'Dressed to grill',
    [
      ['hats', 3, 'Hat Trick', 'Finish chases in three different hats. One at a time, please.', 'chef'],
      [
        'faces',
        8,
        'New Beak, Who’s This?',
        'Finish chases with eight different face styles.',
        'specs',
        'faces-5',
      ],
      [
        'coats',
        10,
        'Feather Forecast',
        'Finish chases in ten feather styles. Moulting is optional.',
        'wing',
        'coats-6',
      ],
      ['colours', 6, 'Full Spectrum', 'Finish chases in all six scarf colours.', 'biscuit'],
      ['fancy', 1, 'Lord of the Wings', 'Finish a run wearing the Top hat and Tash together.', 'specs'],
      [
        'bought',
        3,
        'Walking Receipt',
        'Finish a run wearing a shop hat, face and feathers together.',
        'store',
      ],
      [
        'disguise',
        80,
        'Yes, Chef!',
        'Clear 80 obstacles in one run in the chef’s hat. You work here now.',
        'chef',
        'disguise-5',
      ],
      [
        'gold',
        15000,
        'Golden Gobbler',
        'Score 15,000 points in Gold rush feathers in one run.',
        'trophy',
        'gold-1000',
      ],
    ],
  ],
  [
    'Christmas legends',
    [
      ['score', 5000, 'A Good Roasting', 'Score 5,000 points in one chase.', 'trophy', 'score-500'],
      [
        'highScores',
        5,
        'Seasoned Professional',
        'Score 10,000 points in each of five chases. Easy on the salt.',
        'trophy',
        'score-2000',
      ],
      [
        'score',
        20000,
        'Stuff of Legend',
        'Score 20,000 points in one chase. The chef’s gone vegetarian.',
        'trophy',
        'score-5000',
      ],
      ['improvements', 1, 'One Better', 'Beat your own previous best in either mode.', 'flag'],
      [
        'modes',
        2,
        'Carrots & Consequences',
        'Finish a chase in Kids and another in Classic. Two very different dinners.',
        'carrot',
      ],
      [
        'double',
        180,
        'Double Trouble',
        'Survive three minutes in each mode. Your shorter time counts.',
        'clock',
        'double-60',
      ],
      ['runs', 25, 'Advent Calamity', 'Finish 25 chases. One for every door.', 'gift'],
      [
        'allMetres',
        50000,
        'Turkey Trot',
        'Run 50 km in total. Who needs a sleigh?',
        'boot',
        'allMetres-10000',
      ],
    ],
  ],
  [
    'The scenic route',
    [
      [
        'districtCount',
        8,
        'Season Ticket',
        'Dodge the local obstacle in all eight districts across your chases.',
        'flag',
      ],
      ['upper', 40, 'Walking in the Air', 'Take the high road over 40 bridges in total.', 'wing'],
      [
        'lower',
        40,
        'Under New Management',
        'Zip under 40 bridges in total. Mind the mistletoe.',
        'boot',
      ],
      [
        'bestSwitches',
        12,
        'Make Your Mind Up',
        'Switch between high and low at 12 consecutive forks in one run.',
        'flag',
      ],
      [
        'magnetic',
        500,
        'Attractive Plumage',
        'Collect 500 stars with the magnet active across your runs.',
        'magnet',
      ],
      ['blocks', 12, 'A Dozen Near Misses', 'Let the shield take the hit 12 times in total.', 'shield'],
      ['icy', 250, 'Cold Hard Cash', 'Collect 250 icy blue stars across your runs.', 'biscuit'],
      [
        'specials',
        100,
        'Local Celebrity',
        'Clear 100 district obstacles in one chase. Even the baubles know you.',
        'trophy',
      ],
    ],
  ],
];
const catalogue = groups.flatMap(([group, rows]) =>
  rows.map(([stat, goal, title, description, icon, old]) => ({
    id: old || stat + '-' + goal,
    group,
    stat,
    goal,
    title,
    description,
    icon,
    old,
  })),
);
function upgrade(s: Stats) {
  if (!Array.isArray(s.pins)) delete s.pins;
  if ((s.edition ?? 0) >= 2) return s;
  const pins = new Set(s.pins || []);
  for (const m of catalogue) {
    if (!m.old) continue;
    const [stat, goal] = m.old.split('-');
    if (number(s[stat]) >= Number(goal)) pins.add(m.id);
  }
  if (pins.size) s.pins = [...pins];
  s.edition = 2;
  return s;
}
const number = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
const count = (mask = 0) => {
  let n = 0;
  for (let x = mask >>> 0; x; x &= x - 1) n++;
  return n;
};
const earned = (stats: Stats, m: Medal) =>
  number(stats[m.stat]) >= m.goal || !!stats.pins?.includes(m.id);
const list = (stats: Stats) => catalogue.filter((m) => earned(stats, m));
// The wardrobe belongs to the device. These medals reward the pieces
// this named player actually wore, regardless of who bought them.
function add(
  s: Stats,
  kids: boolean,
  r: Run | Result,
  f: Partial<Run['feats']> = {},
  improved = false,
  baseline: Stats | null = null,
) {
  // The in-run view reuses one scratch record. Add the current totals
  // to the original save, never to a previous frame's snapshot.
  function total(k: string, v: number | undefined) {
    s[k] = number((baseline || s)[k]) + number(v);
  }
  function best(k: string, v: number | undefined) {
    s[k] = Math.max(number(s[k]), number(v));
  }
  function seen(k: string, i: number) {
    const mask = k + 'Mask';
    s[mask] = (number(s[mask]) | (1 << i)) >>> 0;
    s[k] = count(s[mask]);
  }
  total('allMetres', r.metres);
  total('totalCookies', r.cookies);
  total('totalGifts', f.gifts);
  total('totalLines', f.lines);
  total('allHearts', r.heartsWon);
  for (const k of ['upper', 'lower', 'icy', 'magnetic', 'blocks'] as const) total(k, f[k]);
  total('allStacks', f.stacks);
  total('allLong', f.longLines);
  best('specials', f.specials);
  best('bestSwitches', f.bestSwitches);
  if (f.districts) {
    s.visited = number(s.visited) | f.districts;
    s.districtCount = count(s.visited);
  }
  if (improved) total('improvements', 1);
  for (const k of ['metres', 'score', 'cookies', 'heartsWon'] as const) best(k, r[k]);
  for (const k of [
    'gifts',
    'lines',
    'stacks',
    'towers',
    'longLines',
    'midair',
    'low',
    'bestChain',
    'bestClean',
    'bestLast',
  ] as const)
    best(k, f[k]);
  best('shapes', count(f.shapes));
  best('seconds', r.time);
  if (f.firstHit !== undefined) best('cleanTime', f.firstHit ?? r.time);
  best(kids ? 'kidsTime' : 'classicTime', r.time);
  best('double', Math.min(number(s.kidsTime), number(s.classicTime)));
  const look = Wardrobe.look(r.player);
  if (look?.hat === 6) best('disguise', r.safe);
  if (look?.coat === 13) best('gold', r.score);
  if (baseline) return;
  // Chases, outfits and playing both modes only count at the finish.
  // Multi-run goals advance only on a completed chase.
  if (r.metres >= 1000) total('kilometres', 1);
  if (r.metres >= 3000) total('threeK', 1);
  if (r.time >= 60) total('minuteRuns', 1);
  if ((f.lines ?? 0) >= 10) total('laundryRuns', 1);
  if (count(f.shapes) === 8) total('fullSets', 1);
  if (r.cookies >= 250) total('tinRuns', 1);
  if ((f.bestChain ?? 0) >= 24) total('flawlessTins', 1);
  if (r.heartsWon > 0) total('saladDays', 1);
  if (r.score >= 10000) total('highScores', 1);
  seen('modes', kids ? 0 : 1);
  total('runs', 1);
  if (!look) return;
  for (const k of ['hat', 'face', 'coat', 'colour'] as const) seen(k + 's', look[k]);
  best(
    'bought',
    Object.entries(Wardrobe.stock).filter(([k, items]) =>
      items.some((item) => item.style === look[k as Part]),
    ).length,
  );
  if (look.hat === 2 && look.face === 3) best('fancy', 1);
}
function watch(stats: Stats, previousBest?: number) {
  const pending = catalogue.filter((m) => !earned(stats, m)),
    view = { ...stats },
    won: Medal[] = [];
  let next = 0;
  function check(r: Run) {
    if (r.practice || !pending.length || r.ticks < next) return;
    next = r.ticks + 12;
    add(view, r.kids, r, r.feats, previousBest != null && r.score > previousBest, stats);
    for (let i = 0; i < pending.length;) {
      const medal = pending[i];
      if (earned(view, medal)) {
        won.push(medal);
        pending.splice(i, 1);
      } else i++;
    }
  }
  return { check, won };
}
export const Medals = {
  catalogue,
  upgrade,
  groups: groups.map(([name]) => name),
  earned,
  list,
  add,
  number,
  watch,
};
