import { type RunRecord, Scores, game } from '../session.ts';
import { Medals, type Medal } from '../progression/achievements.ts';
import { icon, safe, closeBtn, portrait, action, findElement, formatCount, $, board } from './dom.ts';
import { home, show } from './screen.ts';
import { type Player } from '../progression/scores.ts';
import { showSetup } from './setup.ts';
import { paintPreview } from '../rendering/preview.ts';

// The results ribbon opens on the medals earned this run. Reading the
// collection and switching players never submits another result.
export function awardButton(record: RunRecord) {
  const won = record.earned;
  const lead = Medals.catalogue.find((m) => m.id === won[0]);
  const msg = won.length
    ? won.length === 1
      ? 'New medal!'
      : won.length + ' new medals!'
    : 'Achievements';
  const detail = lead
    ? lead.title
    : Medals.list(Scores.progress(game.nickname)).length + ' of ' + Medals.catalogue.length;
  return (
    '<button id="runMedals" class="' +
    (lead ? 'justWon' : '') +
    '">' +
    icon('rosette') +
    '<b>' +
    msg +
    '</b><span>' +
    detail +
    '</span>' +
    icon('right') +
    '</button>'
  );
}
export function showAwards(backToResult: () => void = home) {
  const fromScore = game.screen === 'final';
  Scores.restore();
  const people: Player[] = [],
    seen = new Set();
  for (const p of [
    { name: game.nickname, player: game.hat },
    ...Scores.recent,
    ...Scores.allEntries(),
    ...Scores.profiles,
  ]) {
    const key = Scores.id(p.name);
    if (!seen.has(key)) {
      people.push(p);
      seen.add(key);
    }
  }
  const playerOpts = people
    .map((p, i) => '<option value="' + i + '">' + safe(p.name) + '</option>')
    .join('');
  const categories = ['Chase', 'Obstacles', 'Biscuits', 'Close calls', 'Outfits', 'Records', 'Routes']
    .map((name, i) => '<option value="' + i + '">' + name + '</option>')
    .join('');
  const player =
    people.length > 1
      ? '<label class="pickPlayer"><select aria-label="Whose achievements" id="awardPlayer">' +
        playerOpts +
        '</select>' +
        icon('right') +
        '</label>'
      : '<b class="singleName">' + safe(game.nickname) + '</b>';
  show(
    'awards',
    '<h1>Achievements</h1>' +
      closeBtn +
      '<div class="bookTop"><div class="bookPlayer">' +
      portrait(game.hat) +
      player +
      '</div>' +
      '<div class="bookCount">' +
      icon('rosette') +
      '<div><b id="medalTotal"></b><div class="progressTrack"><i id="medalBar"></i></div></div></div></div>' +
      '<div class="bookTools"><label class="pickGroup"><select aria-label="Achievement category" id="awardGroup"><option value="">All groups</option>' +
      categories +
      '</select>' +
      icon('right') +
      '</label>' +
      '<div class="bookFilters" role="group" aria-label="Show achievements">' +
      '<button id="every" aria-pressed="true">All</button><button id="todo" aria-pressed="false">To earn</button><button id="won" aria-pressed="false">Earned</button></div></div>' +
      '<div id="album" role="region" tabindex="0" aria-label="Medal collection"></div>' +
      '<div class="albumFoot"><p id="bookInfo"></p>' +
      action(
        'awardsDone',
        fromScore ? 'Back to score' : 'Play',
        fromScore ? 'left' : 'play',
        fromScore ? 'small' : 'big',
      ) +
      '</div>',
    'Achievements for ' + game.nickname,
  );
  const leave = fromScore ? backToResult : home;
  $('back').onclick = leave;
  $('back').setAttribute('aria-label', fromScore ? 'Back to score' : 'Back to title');
  let person = 0,
    filter = 'every';
  $('awardsDone').onclick = fromScore ? leave : () => showSetup(false, people[person]);
  function refresh() {
    const album = $('album');
    if (album.hasChildNodes()) album.scrollTop = 0;
    const p = people[person],
      stats = Scores.progress(p.name);
    const eligible = Medals.catalogue,
      won = new Set(Medals.list(stats));
    const fresh = fromScore && person === 0 ? (game.record?.earned ?? []) : [];
    const group = $('awardGroup').value;
    const selected = eligible.filter(
      (m) =>
        (group === '' || Medals.groups[Number(group)] === m.group) &&
        (filter === 'every' || won.has(m) === (filter === 'won')),
    );
    const sections = new Map<string, Medal[]>();
    if (fresh.length) sections.set('Just earned', []);
    for (const m of selected) {
      const name = fresh.includes(m.id) ? 'Just earned' : m.group;
      if (!sections.has(name)) sections.set(name, []);
      sections.get(name)!.push(m);
    }
    board.querySelector<HTMLCanvasElement>('[data-bird]')!.dataset.bird = String(p.player);
    paintPreview();
    $('medalTotal').textContent = won.size + ' / ' + eligible.length + ' medals';
    $('medalBar').style.width = (100 * won.size) / eligible.length + '%';
    for (const key of ['every', 'todo', 'won'])
      $(key).setAttribute('aria-pressed', String(filter === key));
    function row(m: Medal) {
      const done = won.has(m),
        n = Math.min(m.goal, Medals.number(stats[m.stat]));
      const progress = done
        ? '<span class="gotIt">' + icon('tick') + 'Earned</span>'
        : '<div class="medalProgress"><span class="progressTrack"><i style="width:' +
          (100 * n) / m.goal +
          '%"></i></span><span>' +
          formatCount(n) +
          ' / ' +
          formatCount(m.goal) +
          '</span></div>';
      return (
        '<li class="medalRow ' +
        (done ? 'unlocked' : 'locked') +
        '" data-medal="' +
        m.id +
        '">' +
        '<div class="medallion">' +
        icon(m.icon) +
        '</div><div class="medalText"><h3>' +
        m.title +
        '</h3>' +
        '<p>' +
        m.description +
        '</p>' +
        progress +
        '</div></li>'
      );
    }
    let html = '';
    for (const [name, items] of sections) {
      if (!items.length) continue;
      html += '<section><h2>' + name + '</h2><ul>' + items.map(row).join('') + '</ul></section>';
    }
    if (!html)
      html =
        '<div class="bookEmpty">' +
        icon('rosette') +
        (filter === 'won'
          ? '<h3>Nothing on the mantelpiece yet.</h3><p>Choose To earn to find your next challenge.</p>'
          : '<h3>Take a bow!</h3><p>You’ve earned every medal in this selection.</p>') +
        '</div>';
    album.innerHTML = html;
    $('bookInfo').textContent = Scores.saved ? 'Saved by player name' : 'Saved for this session only';
    $('announce').textContent =
      p.name +
      ' has earned ' +
      won.size +
      ' of ' +
      eligible.length +
      ' medals. ' +
      selected.length +
      ' shown.';
  }
  const picker = findElement('awardPlayer');
  if (picker)
    picker.onchange = () => {
      person = Number(picker.value);
      refresh();
    };
  $('awardGroup').onchange = refresh;
  for (const key of ['every', 'todo', 'won'])
    $(key).onclick = () => {
      if (filter === key) return;
      filter = key;
      refresh();
    };
  refresh();
}
