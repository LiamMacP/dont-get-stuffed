import { icon, $, board, portrait, closeBtn, action } from './dom.ts';
import { Scores, game } from '../session.ts';
import { type Player } from '../progression/scores.ts';
import { home, show } from './screen.ts';
import { type Category, Wardrobe, type Item } from '../progression/wardrobe.ts';
import { starButton, showPass } from './star-pass.ts';
import { paintPreview } from '../rendering/preview.ts';
import { mod } from '../rendering/canvas.ts';
import { AudioGame } from '../audio/sound.ts';

export function shopButton() {
  return (
    '<button id="openShop" class="small shopLink" title="Biscuit Shop">' +
    icon('store') +
    'Shop <span class="coins">' +
    icon('biscuit') +
    Scores.balance +
    '</span></button>'
  );
}
export function showShop(
  showSetup: (change?: boolean, draft?: Player & { editing?: boolean }) => void,
  backToResult: () => void = home,
) {
  Scores.restore();
  const from = game.screen;
  const draft =
    from === 'setup'
      ? {
          name: $('name').value,
          editing: !$('outfit').hidden,
          player: Number(board.querySelector<HTMLCanvasElement>('[data-bird]')!.dataset.bird),
        }
      : null;
  let dressed = draft ? draft.player : game.hat;
  const firstUnowned = (category: Category) =>
    Math.max(
      0,
      Wardrobe.stock[category].findIndex((x) => !Scores.owns(x.key)),
    );
  let part: Category = 'hat',
    pick = firstUnowned(part);
  const shelfStart = () => pick - (pick % 3);
  const cats: [Category, string][] = [
    ['hat', 'Hats'],
    ['face', 'Faces'],
    ['coat', 'Feathers'],
  ];
  const tabs = cats
    .map(([id, label]) => '<button class="mode" id="tab-' + id + '">' + label + '</button>')
    .join('');
  const offers = [0, 1, 2]
    .map(
      (i) =>
        '<button class="offer" id="offer' +
        i +
        '">' +
        portrait(dressed) +
        '<b></b><span></span></button>',
    )
    .join('');
  const label = from === 'home' ? 'Play' : from === 'final' ? 'Back to score' : 'Done';
  show(
    'shop',
    '<h1>Biscuit Shop</h1>' +
      closeBtn +
      '<div class="tin">' +
      icon('biscuit') +
      '<b id="purse"></b></div>' +
      '<div id="saving" class="sub">' +
      starButton() +
      '<span></span></div>' +
      '<div class="modes" role="group" aria-label="Shop categories">' +
      tabs +
      '</div>' +
      '<div class="wares" role="group" aria-label="Try on a costume">' +
      offers +
      '</div>' +
      '<div class="browse"><button id="prevShelf" class="circle" aria-label="Previous shelf">' +
      icon('left') +
      '</button>' +
      '<div role="status"><b id="shelfCount"></b><p id="quip"></p></div>' +
      '<button id="nextShelf" class="circle" aria-label="Next shelf">' +
      icon('right') +
      '</button></div>' +
      '<div class="actions">' +
      action('buy', 'Buy &amp; wear', '') +
      action('shopDone', label, from === 'home' ? 'play' : '', 'small') +
      '</div>',
    'Biscuit Shop. Finish a run to bank your biscuits and unlock outfits.',
  );
  function leave() {
    if (draft) showSetup(false, { ...draft, player: dressed });
    else if (from === 'final') backToResult();
    else home();
  }
  $('back').setAttribute(
    'aria-label',
    from === 'home' ? 'Back to title' : from === 'final' ? 'Back to score' : 'Back to turkey',
  );
  $('back').onclick = leave;
  $('shopDone').onclick = from === 'home' ? () => showSetup() : leave;
  const preview = (item: Item) => Wardrobe.index({ ...Wardrobe.look(dressed)!, [part]: item.style })!;
  function refresh(message = '') {
    const list = Wardrobe.stock[part];
    $('purse').textContent = Scores.balance + ' biscuit' + (Scores.balance === 1 ? '' : 's');
    $('saving').lastElementChild!.textContent = Scores.saved ? '' : ' · Session only';
    for (const [id] of cats) $('tab-' + id).setAttribute('aria-pressed', String(id === part));
    const start = shelfStart();
    $('shelfCount').textContent = 'Shelf ' + (start / 3 + 1) + ' of ' + list.length / 3;
    for (const [i, offer] of list.slice(start, start + 3).entries()) {
      const button = $('offer' + i);
      const look = preview(offer);
      const owned = Scores.owns(offer.key);
      button.querySelector('canvas')!.dataset.bird = String(look);
      button.querySelector('b')!.textContent = offer.name;
      const price = button.querySelector('span')!;
      price.className = owned ? 'owned' : 'coins';
      price.innerHTML =
        look === dressed ? icon('tick') + 'Wearing' : owned ? 'Owned' : icon('biscuit') + offer.price;
      button.setAttribute(
        'aria-label',
        offer.name + ', ' + price.textContent + (owned ? '' : ' biscuits'),
      );
    }
    select(pick, message);
    paintPreview();
  }
  // Trying another item on this shelf only changes the selection and buy button.
  function select(index: number, message = '') {
    pick = index;
    const item = Wardrobe.stock[part][pick];
    const wearing = preview(item) === dressed;
    const owned = Scores.owns(item.key);
    const missing = item.price - Scores.balance;
    for (let i = 0; i < 3; i++) $('offer' + i).setAttribute('aria-pressed', String(i === pick % 3));
    $('quip').textContent = message || item.line;
    const btn = $('buy');
    btn.disabled = wearing || (!owned && missing > 0);
    btn.classList.toggle('equipped', wearing);
    btn.innerHTML = wearing
      ? icon('tick') + 'Wearing'
      : owned
        ? 'Wear it'
        : missing > 0
          ? 'Need ' + missing + ' more'
          : 'Buy &amp; wear ' + icon('biscuit') + item.price;
  }
  $('starLink').onclick = () => showPass();
  $('starLink').addEventListener('packed', (e) => {
    const { detail } = e as CustomEvent<number | null>;
    if (detail != null) dressed = detail;
    refresh();
  });
  for (const [category] of cats)
    $('tab-' + category).onclick = () => {
      if (part === category) return;
      part = category;
      pick = firstUnowned(part);
      refresh();
    };
  for (let i = 0; i < 3; i++) $('offer' + i).onclick = () => select(shelfStart() + i);
  function turn(step: number) {
    pick = mod(shelfStart() + step * 3, Wardrobe.stock[part].length);
    refresh();
  }
  $('prevShelf').onclick = () => turn(-1);
  $('nextShelf').onclick = () => turn(1);
  const wares = board.querySelector<HTMLElement>('.wares')!;
  let start: [number, number] | null;
  wares.onpointerdown = (e) => {
    if (e.isPrimary && e.pointerType !== 'mouse') start = [e.clientX, e.clientY];
  };
  wares.onpointercancel = () => {
    start = null;
  };
  wares.onpointerup = (e) => {
    if (!start || !e.isPrimary) return;
    const dx = e.clientX - start[0],
      dy = e.clientY - start[1];
    start = null;
    if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    // Suppress only the synthetic tap from this swipe.
    const stop = (e: Event) => e.stopPropagation();
    wares.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => wares.removeEventListener('click', stop, true), 90);
    turn(dx > 0 ? -1 : 1);
  };
  $('buy').onclick = () => {
    const item = Wardrobe.stock[part][pick];
    if (!Scores.owns(item.key)) {
      if (!Scores.buy(item.key)) {
        refresh();
        return;
      }
      AudioGame.sfx('bought');
    }
    dressed = preview(item);
    if (!draft) {
      game.hat = dressed;
      Scores.remember(game.nickname, game.hat);
    }
    refresh(item.name + ' is on. Ready to run!');
  };
  refresh();
}
