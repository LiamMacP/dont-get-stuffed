type Channel = 'music' | 'effects';
/* A small original bell-and-bass score, made locally after the first gesture. */
export const AudioGame = (() => {
  let ctx: AudioContext,
    master: GainNode,
    background: GainNode,
    duck: GainNode,
    effects: GainNode,
    step = 0,
    next = 0;
  const defaults = { music: 35, effects: 55 },
    mix = { ...defaults },
    last = { ...defaults };
  let restore = { ...defaults };
  const silent = () => !mix.music && !mix.effects;
  const valid = (n: number) => Number.isInteger(n) && n >= 0 && n <= 100;
  try {
    const saved = JSON.parse(localStorage.getItem('dgs-mix-v1') || 'null');
    if (saved) {
      for (const k of ['music', 'effects'] as const) {
        if (valid(saved.mix?.[k])) mix[k] = saved.mix[k];
        if (valid(saved.last?.[k]) && saved.last[k]) last[k] = saved.last[k];
        if (valid(saved.restore?.[k])) restore[k] = saved.restore[k];
      }
    } else if (localStorage.getItem('dgs-mute') === '1') mix.music = mix.effects = 0;
  } catch {}
  let finish: GainNode | null;
  function hushChef() {
    if (finish) {
      finish.disconnect();
      finish = null;
    }
  }
  // A soft oven bell and a pair of warm notes matching the speech bubble.
  function supper() {
    hushChef();
    finish = ctx.createGain();
    finish.gain.value = 0.62;
    finish.connect(effects);
    for (const [n, delay, vol] of [
      [76, 0, 0.18],
      [64, 0.15, 0.21],
      [67, 0.92, 0.24],
      [72, 1.32, 0.21],
    ]) {
      tone(freq(n), freq(n), delay, 0.92, vol, 'sine', finish, 0.045);
      tone(freq(n + 12), freq(n + 12), delay, 0.65, vol * 0.17, 'sine', finish, 0.046);
    }
  }
  // Give the browser a chance to start its media service asynchronously.
  // Two silent PCM samples (8 kHz, mono) stay local and are never played.
  // The real context is still opened by a gesture if preloading is ignored.
  function prepare() {
    if (silent()) return;
    try {
      const hint = new Audio();
      hint.preload = 'auto';
      hint.src =
        'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==';
      hint.load();
    } catch {}
  }
  function wake() {
    if (silent()) return;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.42;
        master.connect(ctx.destination);
        effects = ctx.createGain();
        effects.gain.value = mix.effects / 100;
        effects.connect(master);
        duck = ctx.createGain();
        duck.gain.value = 1;
        duck.connect(master);
        background = ctx.createGain();
        background.gain.value = mix.music / 100;
        background.connect(duck);
      }
      if (ctx.state === 'suspended' || String(ctx.state) === 'interrupted') ctx.resume().catch(() => {});
    } catch {}
  }
  function apply() {
    wake();
    if (!mix.effects) hushChef();
    if (master) {
      const now = ctx.currentTime;
      effects.gain.setTargetAtTime(mix.effects / 100, now, 0.009);
      background.gain.setTargetAtTime(mix.music / 100, now, 0.018);
    }
  }
  // Apply each slider input immediately. Persist the completed gesture once.
  let dirty = false;
  function saveMix() {
    if (!dirty) return;
    dirty = false;
    try {
      localStorage.setItem('dgs-mix-v1', JSON.stringify({ mix, last, restore }));
    } catch {}
  }
  window.addEventListener('pagehide', saveMix);
  function restoreDefaults() {
    for (const target of [mix, last, restore]) Object.assign(target, defaults);
    dirty = false;
    apply();
    try {
      localStorage.removeItem('dgs-mix-v1');
      localStorage.removeItem('dgs-mute');
      return true;
    } catch {
      return false;
    }
  }
  function volume(part: Channel, value: number) {
    if (!Object.hasOwn(mix, part) || !valid(value) || mix[part] === value) return;
    if (value) last[part] = value;
    mix[part] = value;
    if (silent()) restore = { ...last };
    dirty = true;
    apply();
  }
  function toggle(part: Channel) {
    volume(part, mix[part] ? 0 : last[part]);
    saveMix();
  }
  function mute() {
    if (silent()) Object.assign(mix, restore);
    else {
      restore = { ...mix };
      mix.music = mix.effects = 0;
    }
    dirty = true;
    apply();
    saveMix();
  }
  function tone(
    f: number,
    hz: number,
    delay: number,
    duration: number,
    amplitude: number,
    type: OscillatorType = 'sine',
    bus = effects,
    attack = 0.009,
  ) {
    if (!master || silent()) return;
    const now = ctx.currentTime + delay,
      osc = ctx.createOscillator(),
      g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, now);
    if (hz !== f) osc.frequency.exponentialRampToValueAtTime(hz, now + duration);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(amplitude, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + duration + 0.005);
  }
  const freq = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
  function bell(n: number, d = 0, v = 0.25, dur = 0.33) {
    const f = freq(n);
    tone(f, f, d, dur, v);
    tone(f * 2.01, f * 2, d, dur * 0.6, v * 0.31);
    tone(f * 3.99, f * 3.99, d, dur * 0.25, v * 0.1);
  }
  function gobble() {
    [360, 295, 429, 335, 292, 218].forEach((f, i) => {
      tone(f, f * 0.51, i * 0.067, 0.106, 0.29, 'triangle');
      tone(f * 2.1, f * 0.92, i * 0.067, 0.08, 0.12, 'sine');
    });
  }
  function sfx(what: string, arg = 0) {
    if (!mix.effects || !master) return;
    // Give the action a little space in the melody without interrupting
    // the beat. Consecutive pickups extend the same smooth dip.
    if (
      mix.music &&
      ['jump', 'slide', 'cookie', 'hit', 'gobble', 'heal', 'minute', 'go'].includes(what)
    ) {
      const t = ctx.currentTime;
      duck.gain.cancelScheduledValues(t);
      duck.gain.setTargetAtTime(what === 'cookie' ? 0.68 : 0.5, t, 0.018);
      duck.gain.setTargetAtTime(1, t + 0.16, 0.1);
    }
    switch (what) {
      case 'click':
        tone(425, 630, 0, 0.105, 0.17, 'triangle');
        break;
      case 'contact':
        tone(214, 92, 0, 0.066, 0.21, 'sine', effects, 0.002);
        break;
      case 'jump':
        tone(240, 840, 0, 0.24, 0.27, 'triangle');
        tone(440, 1170, 0.045, 0.16, 0.09);
        break;
      case 'slide':
        tone(430, 80, 0, 0.23, 0.19, 'triangle');
        tone(780, 158, 0.014, 0.17, 0.055);
        break;
      case 'land':
        tone(137, 51, 0, 0.095, 0.14);
        break;
      case 'cookie':
        bell([76, 79, 81, 84, 88, 91][arg % 6], 0, 0.17, 0.22);
        break;
      case 'power':
        bell(79, 0, 0.18, 0.38);
        bell(86, 0.09, 0.2, 0.43);
        break;
      case 'block':
        tone(710, 391, 0, 0.2, 0.18);
        bell(79, 0.1, 0.16, 0.32);
        break;
      case 'minute':
        bell(76, 0, 0.32, 0.4);
        bell(88, 0.085, 0.32, 0.5);
        break;
      case 'heal':
        [79, 84, 91].forEach((n, i) => tone(freq(n), freq(n), i * 0.065, 0.44, 0.36));
        break;
      case 'hit':
        tone(120, 31, 0, 0.38, 0.38, 'triangle');
        gobble();
        break;
      case 'gobble':
        gobble();
        break;
      case 'tick':
        bell(67, 0, 0.34, 0.26);
        break;
      case 'go':
        [72, 76, 79].forEach((n, i) => bell(n, i * 0.065, 0.26));
        break;
      case 'ding':
        bell(88);
        break;
      case 'caught':
        [62, 61, 60, 53].forEach((n, i) =>
          tone(freq(n), freq(n - 1), 0.18 + i * 0.135, i === 3 ? 0.66 : 0.22, 0.26, 'triangle'),
        );
        break;
      case 'snack':
        [72, 76, 79, 84, 79, 84, 88].forEach((n, i) => bell(n, i * 0.104, 0.3, 0.51));
        break;
      case 'oven':
        supper();
        break;
      case 'bought':
        [76, 79, 84].forEach((n, i) => bell(n, 0.065 * i, 0.19, 0.43));
        break;
    }
  }
  const melody = [
    76, 0, 76, 79, 81, 79, 76, 72, 74, 0, 74, 76, 77, 76, 74, 71, 72, 0, 79, 0, 81, 79, 76, 74, 72, 0,
    71, 69, 67, 0, 0, 72, 76, 0, 76, 79, 84, 83, 81, 79, 77, 0, 81, 77, 74, 77, 81, 84, 83, 79, 76, 74,
    72, 76, 79, 76, 74, 69, 71, 74, 72, 0, 0, 0,
  ];
  const bass = [48, 43, 50, 43, 48, 45, 41, 43, 48, 45, 41, 50, 43, 45, 43, 48];
  function musicNote(n: number, d: number) {
    const f = freq(n);
    tone(f, f, d, 0.32, 0.108, 'sine', background, 0.023);
    tone(f * 2, f * 2, d, 0.17, 0.016, 'sine', background, 0.02);
  }
  function preview(part: Channel) {
    if (!master || !mix[part]) return;
    if (part === 'music') {
      musicNote(76, 0);
      musicNote(79, 0.16);
      musicNote(81, 0.32);
    } else sfx('cookie');
  }
  function music(pace: number) {
    if (!master || !mix.music) return;
    if (ctx.currentTime + 0.04 < next) return;
    if (next < ctx.currentTime) next = ctx.currentTime;
    const d = next - ctx.currentTime;
    const m = melody[step % 64],
      b = bass[(step >> 2) % 16];
    if (m) musicNote(m, d);
    if (step % 2 === 0) tone(freq(b), freq(b), d, 0.195, 0.17, 'triangle', background, 0.018);
    if (step % 4 === 2) tone(102, 57, d, 0.115, 0.1, 'sine', background);
    const eighth = 0.097 + 0.058 / pace;
    next += eighth + (step % 2 === 0 ? 0.013 : -0.013);
    step++;
  }
  return {
    prepare,
    wake,
    mute,
    volume,
    saveMix,
    toggle,
    preview,
    restoreDefaults,
    level: (k: Channel) => mix[k],
    hushChef,
    sfx,
    music,
    reset() {
      step = 0;
      next = 0;
    },
    get muted() {
      return silent();
    },
  };
})();
