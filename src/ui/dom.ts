type InputId =
  | 'outPass'
  | 'inPass'
  | 'lobbyAddress'
  | 'passFile'
  | 'tapHold'
  | 'haptics'
  | 'name'
  | 'courseCode'
  | 'steady'
  | 'musicVolume'
  | 'effectsVolume';
type ElementFor<Id> = Id extends InputId
  ? HTMLInputElement
  : Id extends 'scene' | 'hudLayer' | 'scoreLayer'
    ? HTMLCanvasElement
    : Id extends 'village' | 'carrot' | 'roast' | 'field'
      ? HTMLImageElement
      : Id extends 'audioPanel' | 'pocket' | 'classicGate'
        ? HTMLDialogElement
        : Id extends 'awardGroup' | 'awardPlayer' | 'recentPlayer'
          ? HTMLSelectElement
          : Id extends 'copyPass' | 'usePass' | 'buy'
            ? HTMLButtonElement
            : HTMLElement;

// Only the current screen is mounted. Optional controls may be absent.
export function findElement<Id extends string>(id: Id) {
  return document.getElementById(id) as ElementFor<Id> | null;
}

export function $<Id extends string>(id: Id): ElementFor<Id> {
  const element = findElement(id);
  if (!element) throw new Error('Missing element #' + id);
  return element;
}
export const stage = $('stage'),
  scene = $('scene'),
  village = $('village');
export const main = scene.getContext('2d', { alpha: true })!;
export const board = $('board'),
  title = $('homeScreen');
export const helpButton = $('help'),
  soundButton = $('sound'),
  fullButton = $('fullscreen');
export const audioPanel = $('audioPanel'),
  pocket = $('pocket');
export const safe = (s: unknown) =>
  String(s).replace(
    /[<>&"']/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
export const icon = (name: string) => '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>';
// Scores and medal counts are whole numbers with fixed comma grouping.
export const formatCount = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
const key = (n: string) => '<kbd>' + icon(n) + '</kbd>';
export const closeBtn =
  '<button class="circle close" aria-label="Back to title" id="back">' + icon('close') + '</button>';
export const action = (id: string, text: string | number, symbol = 'play', cls = 'big') =>
  '<button id="' + id + '" class="' + cls + '">' + (symbol ? icon(symbol) : '') + text + '</button>';
export const portrait = (index: number, pose = 'idle') =>
  '<canvas data-bird="' +
  index +
  '" data-pose="' +
  pose +
  '" width="432" height="378" aria-hidden="true"></canvas>';
export const keys =
  '<div class="keys"><span>' +
  key('up') +
  ' Jump presents</span><span>' +
  key('down') +
  ' Slide under washing</span></div>';
export function openPocket(title: string, content: string) {
  $('pocketTitle').textContent = title;
  $('pocketBody').innerHTML = content;
  $('pocketBody').scrollTop = 0;
  if (!pocket.open) pocket.showModal();
}
$('pocketDone').onclick = () => pocket.close();
pocket.onclose = () => {
  if (!pocket.open) $('pocketBody').replaceChildren();
};

export const classicGate = $('classicGate');
export const dialogOpen = () => audioPanel.open || classicGate.open || pocket.open;
