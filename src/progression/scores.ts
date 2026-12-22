import { Wardrobe, type Part } from './wardrobe.ts';
import { StarPass, type Wallet } from './star-pass.ts';
import { Medals, type Medal, type Stats } from './achievements.ts';
import type { Goal, Run, Result } from '../engine/chase.ts';
export type Player = { name: string; player: number };
type Entry = Player & Result;
const boards = ['kids', 'classic', 'escapeKids', 'escapeClassic'] as const;
type Save = Wallet &
  Record<(typeof boards)[number], Entry[]> & {
    recent: Player[];
    medals: { name: string; stats: Stats; player?: number }[];
    look: number | null;
  };
export type Snapshot = { pass: string; look?: number | null };
type Options = {
  storage?: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  key?: string;
  source?: string;
  onChange?: (snapshot: Snapshot) => void;
};
export type ImportResult = { error: string; changed?: never } | { changed: boolean; error?: never };
/* Each name gets one personal best per mode. Keep an in-memory fallback for
   browsers that don't allow offline files to use persistent storage. */
export function createScores({
  storage = () => localStorage,
  key = 'dgs-endless-v1',
  source = '',
  onChange,
}: Options = {}) {
  const clean = (s: unknown) =>
    String(s ?? '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 12)
      .trim();
  const id = (s: unknown) => clean(s).normalize('NFC').toLowerCase();
  const valid = (p: Player) =>
    p &&
    typeof p.name === 'string' &&
    p.name === clean(p.name) &&
    p.name &&
    Number.isInteger(p.player) &&
    p.player >= 0 &&
    p.player < Wardrobe.count;
  const validScore = (p: Entry) =>
    valid(p) &&
    [p.score, p.cookies, p.metres].every((n) => Number.isSafeInteger(n) && n >= 0) &&
    p.score === p.metres + p.cookies * 10 &&
    Number.isFinite(p.time) &&
    p.time >= 0;
  const fresh = (): Save => ({
    recent: [],
    classic: [],
    kids: [],
    escapeKids: [],
    escapeClassic: [],
    balance: 0,
    owned: [],
    medals: [],
    source,
    imports: [],
    look: null,
  });
  let data = fresh(),
    saved = true,
    stored: string | null = null;
  const rows = (kids: boolean, goal: Goal = 'endless') =>
    goal === 'escape' ? data[kids ? 'escapeKids' : 'escapeClassic'] : data[kids ? 'kids' : 'classic'];
  const allEntries = () => boards.flatMap((key) => data[key]);
  const best = (kids: boolean, name: string, goal?: Goal) =>
    rows(kids, goal).find((p) => id(p.name) === id(name));
  function rank(kids: boolean, score: number, goal?: Goal) {
    // Boards are sorted. Ties share the first matching place.
    const board = rows(kids, goal);
    const index = board.findIndex((p) => p.score <= score);
    return 1 + (index < 0 ? board.length : index);
  }
  function restore() {
    if (!saved) return;
    try {
      const s = storage().getItem(key);
      // Check for writes from other tabs before reusing the validated tables.
      if (s === stored) return;
      stored = s;
      if (!s) {
        data = fresh();
        return;
      }
      const obj = JSON.parse(s);
      data = fresh();
      if (Array.isArray(obj?.recent)) data.recent = obj.recent.filter(valid).slice(0, 3);
      data.medals = Array.isArray(obj?.medals)
        ? obj.medals.filter(
            (p: Save['medals'][number]) =>
              typeof p?.name === 'string' &&
              p.stats &&
              typeof p.stats === 'object' &&
              !Array.isArray(p.stats),
          )
        : [];
      for (const k of boards)
        if (Array.isArray(obj?.[k]))
          data[k] = obj[k].filter(validScore).sort((a: Entry, b: Entry) => b.score - a.score);
      // The earlier version stored the best runs only. Credit their
      // biscuits once when upgrading this browser to the shop.
      data.balance =
        Number.isSafeInteger(obj?.balance) && obj.balance >= 0
          ? obj.balance
          : allEntries().reduce((sum, r) => sum + r.cookies, 0);
      data.owned = Wardrobe.items
        .filter((item) => Array.isArray(obj?.owned) && obj.owned.includes(item.key))
        .map((item) => item.key);
      if (Number.isInteger(obj?.look) && available(obj.look)) data.look = obj.look;
      if (StarPass.validSource(obj?.source)) data.source = obj.source;
      if (Array.isArray(obj?.imports) && obj.imports.every(StarPass.validCredit))
        data.imports = obj.imports;
    } catch {
      saved = false;
    }
  }
  function assignSource() {
    if (data.source || (!data.balance && !data.owned.length)) return false;
    data.source = StarPass.newSource();
    return true;
  }
  const equipped = () => data.look ?? data.recent[0]?.player;
  const pack = () => ({ pass: StarPass.encode(data), look: equipped() ?? null });
  function save(notify = false) {
    if (notify && onChange) assignSource();
    if (saved)
      try {
        stored = JSON.stringify(data);
        storage().setItem(key, stored);
      } catch {
        saved = false;
      }
    if (notify && onChange) onChange(pack());
  }
  function snapshot() {
    restore();
    if (assignSource()) save();
    return pack();
  }
  const starPass = () => snapshot().pass;
  const importStars = (pass: string) => applySnapshot({ pass }, false);
  function applySnapshot(value: Snapshot, withLook = true): ImportResult {
    const bad = { error: 'Choose a valid Star pass file.' };
    if (typeof value?.pass !== 'string') return bad;
    restore();
    const { pass, look } = value;
    const merged = withLook && pass === '' ? {} : StarPass.merge(data, pass);
    if ('error' in merged && typeof merged.error === 'string') return { error: merged.error };
    const next: Partial<Save> = merged;
    if (withLook && look != null) {
      if (!Number.isInteger(look) || !available(look, next.owned)) return bad;
      next.look = look;
    }
    const changed =
      (next.look != null && next.look !== data.look) ||
      (next.balance != null &&
        (next.balance !== data.balance || next.owned!.length !== data.owned.length));
    if (changed) {
      Object.assign(data, next);
      save(true);
    }
    return { changed };
  }
  function remember(name: string, player: number) {
    restore();
    data.look = player;
    data.recent = [
      { name: clean(name), player },
      ...data.recent.filter((p) => id(p.name) !== id(name)),
    ].slice(0, 3);
    save(true);
  }
  // Older saves contain one best per mode. Import only that evidence for
  // this name, before replacing a record, and never credit an old run twice.
  function progress(name: string) {
    const profile = data.medals.find((p) => id(p.name) === id(name));
    if (profile) return Medals.upgrade(profile.stats);
    const stats: Stats = {};
    for (const mode of [true, false]) {
      const old = best(mode, name);
      if (old) Medals.add(stats, mode, old);
    }
    return stats.runs ? Medals.upgrade(stats) : stats;
  }
  // A player leaving a chase keeps a medal already awarded. Do not bank
  // the unfinished score, biscuits or a second copy of any running total.
  function keepMedals(name: string, won: Medal[] | undefined) {
    if (!won?.length) return;
    restore();
    const stats = Medals.upgrade(progress(name));
    const pins = won.filter((m) => !Medals.earned(stats, m)).map((m) => m.id);
    if (!pins.length) return;
    stats.pins = [...(stats.pins || []), ...pins];
    const who = data.recent.find((p) => id(p.name) === id(name));
    data.medals = [
      { name: clean(name), stats, player: who?.player ?? 0 },
      ...data.medals.filter((p) => id(p.name) !== id(name)),
    ];
    save();
  }
  function submit(kids: boolean, name: string, r: Result, feats: Run['feats']) {
    restore();
    const entries = rows(kids, r.goal),
      old = best(kids, name, r.goal);
    const stats = Medals.upgrade(progress(name));
    const before = new Set(Medals.list(stats));
    Medals.add(stats, kids, r, feats, !!old && r.score > old.score);
    const earned = Medals.list(stats)
      .filter((m) => !before.has(m))
      .map((m) => m.id);
    data.medals = [
      { name: clean(name), stats, player: r.player },
      ...data.medals.filter((p) => id(p.name) !== id(name)),
    ];
    data.balance += r.cookies;
    if (!old || old.score < r.score) {
      if (old) entries.splice(entries.indexOf(old), 1);
      entries.push({ ...r, name: clean(name) });
      entries.sort((a: Entry, b: Entry) => b.score - a.score);
    }
    save(true);
    const record = best(kids, name, r.goal)!;
    return {
      best: record.score,
      rank: rank(kids, record.score, r.goal),
      improved: !old || r.score > old.score,
      earned,
    };
  }
  const owns = (key: string) => data.owned.includes(key);
  function unlocked(part: Part, value: number, owned = data.owned) {
    if (part === 'colour') return true;
    const item = Wardrobe.stock[part]?.find((x) => x.style === value);
    return !item || owned.includes(item.key);
  }
  function available(player: number, owned?: string[]) {
    const look = Wardrobe.look(player);
    return (
      !!look &&
      unlocked('hat', look.hat, owned) &&
      unlocked('face', look.face, owned) &&
      unlocked('coat', look.coat, owned)
    );
  }
  // Deal each owned piece once per category before refilling. The next
  // shuffle features the last purchase, even when it's already being worn.
  const bags: Record<string, { key: string; left: number[] }> = {},
    featured: Record<string, number> = {};
  function shuffle(player: number, random: () => number) {
    restore();
    const next = Wardrobe.look(player)!;
    for (const [name, styles] of Object.entries({
      hat: Wardrobe.hats,
      face: Wardrobe.faces,
      coat: Wardrobe.coats,
      colour: Wardrobe.colours,
    })) {
      const part = name as Part;
      const possible = styles.map((_, i) => i).filter((i) => unlocked(part, i));
      const key = possible.join(',');
      let bag = bags[part];
      const fresh = bag?.key !== key;
      if (fresh || !bag.left.length) bag = bags[part] = { key, left: possible };
      const specials =
        fresh && part !== 'colour'
          ? Wardrobe.stock[part]?.filter((x) => owns(x.key)).map((x) => x.style)
          : null;
      const others = bag.left.filter((n) => n !== next[part]);
      const draw = specials?.length ? specials : others.length ? others : bag.left;
      const choice = bag.left.includes(featured[part]) ? featured[part] : draw[random() % draw.length];
      delete featured[part];
      bag.left.splice(bag.left.indexOf(choice), 1);
      next[part] = choice;
    }
    if (Wardrobe.index(next) === player) next.colour = (next.colour + 1) % Wardrobe.colours.length;
    return Wardrobe.index(next)!;
  }
  function buy(key: string) {
    restore();
    const item = Wardrobe.items.find((x) => x.key === key);
    if (!item || owns(key) || data.balance < item.price) return false;
    data.balance -= item.price;
    data.owned.push(key);
    featured[item.part] = item.style;
    save(true);
    return true;
  }
  function clearBoards() {
    restore();
    // Some old saves still derive medals from their best runs. Keep that
    // evidence with the player before removing the score tables.
    const profiles = new Map(data.medals.map((p) => [id(p.name), p]));
    for (const row of allEntries()) {
      const who = id(row.name);
      if (!profiles.has(who)) profiles.set(who, { name: row.name, stats: progress(row.name) });
      profiles.get(who)!.player ??= row.player;
    }
    data.medals = [...profiles.values()];
    for (const key of boards) data[key] = [];
    save();
    return saved;
  }
  function clearGame() {
    data = fresh();
    stored = null;
    for (const cache of [bags, featured]) for (const key of Object.keys(cache)) delete cache[key];
    try {
      storage().removeItem(key);
      saved = true;
    } catch {
      saved = false;
    }
    return saved;
  }
  restore();
  return {
    clean,
    id,
    rows,
    allEntries,
    rank,
    best,
    remember,
    submit,
    restore,
    buy,
    owns,
    available,
    unlocked,
    shuffle,
    progress,
    keepMedals,
    clearBoards,
    clearGame,
    starPass,
    importStars,
    snapshot,
    applySnapshot,
    get look() {
      return equipped();
    },
    get profiles() {
      return data.medals.map(({ name, player }) => ({
        name,
        player: player != null && valid({ name, player }) ? player : 0,
      }));
    },
    get balance() {
      return data.balance;
    },
    get recent() {
      return data.recent;
    },
    get saved() {
      return saved;
    },
  };
}
