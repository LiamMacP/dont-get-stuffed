import { Scores, seed, game } from '../session.ts';
import { type Category, Wardrobe, type Part } from '../progression/wardrobe.ts';
import { icon, portrait, action, safe, closeBtn, $, board } from './dom.ts';
import { shopButton, showShop } from './shop.ts';
import { type Player } from '../progression/scores.ts';
import { show, home } from './screen.ts';
import { goals, bindGoals } from './goals.ts';
import { modes, selectMode } from './classic.ts';
import { paintPreview } from '../rendering/preview.ts';
import { mod } from '../rendering/canvas.ts';
import { Chase } from '../engine/chase.ts';
import { practice } from './tutorial.ts';
import { beginRun } from '../round.ts';

export const turkeyNames = (() => {
  const first = [
    'Sir',
    'Lady',
    'Dr',
    'Dame',
    'Lord',
    'King',
    'Miss',
    'Tiny',
    'Big',
    'Lil',
    'Hot',
    'Fast',
    'Wild',
    'Cool',
    'Boss',
    'Mad',
    'Disco',
    'DJ',
    'Turbo',
    'Coco',
    'Mini',
    'Spicy',
    'Lucky',
    'Jolly',
    'Posh',
  ];
  const last = [
    'Baste',
    'Giblet',
    'Wings',
    'Beak',
    'Gravy',
    'Sprout',
    'Spuds',
    'Cluck',
    'Wattle',
    'Stuffin',
    'Pudding',
    'Pepper',
    'Nog',
    'Tinsel',
    'Roast',
    'Fluff',
    'Crisp',
    'Thyme',
    'Beans',
    'Goose',
    'Peck',
    'Flap',
    'Dash',
    'Legs',
  ];
  const pool = [
    'Leg It Liz',
    'Brine Brian',
    'Gravy Dave',
    'Wing Crosby',
    'Wattle Lot',
    'Noel Nibbles',
    'Thigh Spy',
    'Baste Case',
    'Sprout Scout',
    'Sage Advice',
    'Yule Bolt',
    'Birdie Brie',
    'Sir Loin',
    'Cluck Luck',
    'Egg Noggin',
    'Peckish Pete',
    'Cran Barry',
    'Dinner Date',
    'Mint Sauce',
    'Cold Turkey',
    'Runny Honey',
    'Jingle Belle',
    'Spud Muffin',
    'Flap Jack',
    'Trotter Tot',
    'Parsnip Pat',
    'Giblet Jim',
    'Mince Pie',
    'Paxo Max',
    'Cluck Star',
  ];
  for (const a of first) for (const b of last) if (a.length + b.length < 12) pool.push(a + ' ' + b);
  const used = new Set();
  return (current: string) => {
    const taken = new Set(
      [current, ...[...Scores.recent, ...Scores.allEntries()].map((p) => p.name)].map(Scores.id),
    );
    let options = pool.filter((x) => !taken.has(Scores.id(x)) && !used.has(x));
    if (!options.length) {
      used.clear();
      options = pool.filter((x) => !taken.has(Scores.id(x)));
    }
    if (!options.length) options = pool.filter((x) => Scores.id(x) !== Scores.id(current));
    const name = options[seed() % options.length];
    used.add(name);
    return name;
  };
})();
const adjustments: [Category, string, string, string[]][] = [
  ['hat', 'Hat', 'Hat', Wardrobe.hats],
  ['face', 'Face', 'Face', Wardrobe.faces],
  ['coat', 'Feathers', 'Coat', Wardrobe.coats],
];
function dressingRoom(id: number) {
  const rolls = adjustments
    .map(
      ([part, label, key]) =>
        '<div class="fitting"><span>' +
        label +
        '</span><div class="roller">' +
        '<button id="prev' +
        key +
        '" class="circle" aria-label="Previous ' +
        label.toLowerCase() +
        '">' +
        icon('left') +
        '</button>' +
        '<b id="choice-' +
        part +
        '"></b>' +
        '<button id="next' +
        key +
        '" class="circle" aria-label="Next ' +
        label.toLowerCase() +
        '">' +
        icon('right') +
        '</button></div></div>',
    )
    .join('');
  const colours = Wardrobe.colours
    .map(
      ([name, cap, , , scarf], i) =>
        '<button id="tone' +
        i +
        '" class="swatch" aria-label="' +
        name +
        ' outfit" title="' +
        name +
        '" style="--cap:' +
        cap +
        ';--scarf:' +
        scarf +
        '">' +
        icon('tick') +
        '</button>',
    )
    .join('');
  return (
    '<div class="model">' +
    portrait(id) +
    action('dressUp', 'Dress up', 'hanger', 'small') +
    action('shuffleLook', 'Shuffle look', 'mix', 'small') +
    '</div><div class="choices" id="outfit" hidden>' +
    rolls +
    '<div class="fitting"><span>Colours</span><div class="tones" role="group" aria-label="Hat and scarf colours">' +
    colours +
    '</div></div>' +
    '<div class="launch">' +
    shopButton() +
    action('outfitDone', 'Done', 'tick') +
    '</div></div>'
  );
}
export function showSetup(change = false, draft: (Player & { editing?: boolean }) | null = null) {
  if (change) {
    game.kids = true;
    game.classicPlayer = null;
  }
  Scores.restore();
  const other = Scores.recent.find((p) => Scores.id(p.name) !== Scores.id(game.nickname));
  const initial =
    draft ||
    (change
      ? other || { name: turkeyNames(game.nickname), player: (game.hat + 1) % 720 }
      : { name: game.nickname, player: game.hat });
  let selected = initial.player;
  const recent =
    Scores.recent.length > 1
      ? '<label class="recent" title="Recent players">' +
        icon('right') +
        '<select id="recentPlayer" aria-label="Recent players"><option value="" disabled selected>Recent players</option>' +
        Scores.recent.map((p, i) => '<option value="' + i + '">' + safe(p.name) + '</option>').join('') +
        '</select></label>'
      : '';
  show(
    'setup',
    '<h1>Pick your turkey</h1>' +
      closeBtn +
      '<div id="picker">' +
      dressingRoom(selected) +
      '<div id="playerSetup"><div class="nameRow"><div class="nameField"><input id="name" type="text" aria-label="Your leaderboard name" spellcheck="false" autocomplete="off" enterkeyhint="done" maxlength="12" placeholder="Your name" value="' +
      safe(initial.name) +
      '">' +
      recent +
      '</div>' +
      '<button class="small" id="rollName" aria-label="Roll a new name" title="Roll a new name">' +
      icon('dice') +
      '</button></div>' +
      modes(game.kids) +
      goals(game.goal) +
      '<div id="explain"><label for="courseCode">Course code</label>' +
      '<div class="codeBox"><input id="courseCode" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" placeholder="Random" value="' +
      safe(game.courseDraft) +
      '" aria-describedby="codeHint">' +
      '<button type="button" id="randomCourse" aria-label="Clear code for a random course" title="Random course">' +
      icon('close') +
      '</button></div>' +
      '<span class="sr" id="codeHint">Use up to eight letters or numbers to share a course. Leave blank for a random chase.</span></div>' +
      action('start', game.practised ? 'Start chase' : 'Let’s play') +
      '</div></div>',
    'Pick a name and start the chase. Choose Dress up to change your look.',
  );
  // Both views use the same turkey and form, including an unfinished code.
  function editLook(on: boolean, focus = true) {
    $('picker').classList.toggle('editing', on);
    $('playerSetup').hidden = $('dressUp').hidden = on;
    $('outfit').hidden = $('shuffleLook').hidden = !on;
    const inLobby = game.family?.editing;
    board.querySelector('h1')!.textContent = on
      ? 'Dress up'
      : inLobby
        ? 'Edit your turkey'
        : 'Pick your turkey';
    $('back').setAttribute(
      'aria-label',
      on ? 'Back to picker' : inLobby ? 'Cancel and return to lobby' : 'Back to title',
    );
    $('back').onclick = on ? () => editLook(false) : inLobby ? game.family!.cancelEdit : home;
    if (focus) $(on ? 'shuffleLook' : 'dressUp').focus({ preventScroll: true });
  }
  editLook(Boolean(draft?.editing), false);
  $('dressUp').onclick = () => editLook(true);
  $('outfitDone').onclick = () => editLook(false);
  $('openShop').onclick = () => showShop(showSetup);
  const field = $('courseCode');
  field.onfocus = () => field.select();
  field.oninput = () => {
    game.courseDraft = field.value;
    field.setCustomValidity('');
  };
  $('randomCourse').onclick = () => {
    field.value = game.courseDraft = '';
    field.setCustomValidity('');
    $('announce').textContent = 'A new random course each time.';
  };
  bindGoals((goal) => {
    game.goal = goal;
    $('announce').textContent =
      goal === 'escape' ? 'Run through the farm gate to escape.' : 'Run as far as you can.';
  });
  selectMode(game.kids);
  $('kids').onclick = () => selectMode(true);
  $('classic').onclick = () => selectMode(false);
  const input = $('name');
  game.family?.picker(chooseLook);
  const bird = board.querySelector<HTMLCanvasElement>('[data-bird]')!;
  function chooseLook(id: number, speak = true) {
    selected = id;
    const look = Wardrobe.look(id)!;
    bird.dataset.bird = String(id);
    for (const [part, , , values] of adjustments) $('choice-' + part).textContent = values[look[part]];
    Wardrobe.colours.forEach((_, i) =>
      $('tone' + i).setAttribute('aria-pressed', String(look.colour === i)),
    );
    if (speak)
      $('announce').textContent = [
        input.value,
        Wardrobe.hats[look.hat],
        Wardrobe.faces[look.face],
        Wardrobe.coats[look.coat] + ' feathers',
        Wardrobe.colours[look.colour][0] + ' outfit',
      ].join(', ');
    paintPreview();
  }
  function changePart(part: Part, value: number) {
    chooseLook(Wardrobe.index({ ...Wardrobe.look(selected)!, [part]: value })!);
  }
  chooseLook(selected, false);
  for (const [part, , key, values] of adjustments) {
    function cycle(step: number) {
      let n = Wardrobe.look(selected)![part];
      do {
        n = mod(n + step, values.length);
      } while (!Scores.unlocked(part, n));
      changePart(part, n);
    }
    $('prev' + key).onclick = () => cycle(-1);
    $('next' + key).onclick = () => cycle(1);
  }
  Wardrobe.colours.forEach((_, i) => ($('tone' + i).onclick = () => changePart('colour', i)));
  $('shuffleLook').onclick = () => chooseLook(Scores.shuffle(selected, seed));
  function checkPlayer() {
    const name = Scores.clean(input.value) || initial.name || game.nickname;
    if (!game.kids && Scores.id(name) !== game.classicPlayer) selectMode(true);
    return name;
  }
  input.oninput = checkPlayer;
  $('rollName').onclick = () => {
    // A roll gives this player a fresh nickname. Typing or selecting a
    // different player still needs the family code for Classic.
    input.value = turkeyNames(input.value);
    if (!game.kids && game.classicPlayer) game.classicPlayer = Scores.id(input.value);
    $('announce').textContent = 'Your name is ' + input.value;
  };
  if (recent)
    $('recentPlayer').onchange = () => {
      const p = Scores.recent[Number($('recentPlayer').value)];
      $('recentPlayer').selectedIndex = 0;
      input.value = p.name;
      checkPlayer();
      chooseLook(p.player);
    };
  input.onfocus = () => input.select();
  $('start').onclick = () => {
    const raw = field.value.trim();
    if (raw && !Chase.course(raw)) {
      field.setCustomValidity('Use 1 to 8 letters or numbers, or leave blank for a random chase.');
      field.reportValidity();
      return;
    }
    game.courseDraft = raw;
    game.nickname = checkPlayer();
    game.hat = selected;
    if (game.family) {
      game.family.join();
      return;
    }
    Scores.remember(game.nickname, game.hat);
    if (!game.practised) practice(game.hat, beginRun);
    else beginRun();
  };
}
