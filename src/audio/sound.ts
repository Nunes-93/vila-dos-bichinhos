// Efeitos sonoros sintetizados com Web Audio (nenhum arquivo, nada da internet).
// Economia de bateria: o áudio "dorme" depois de alguns segundos de silêncio (no Android, um
// AudioContext ligado mantém o chip de som acordado) e acorda sozinho no próximo som.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let volume = 0.8;
/** Ruído branco reaproveitado por todos os sons (em vez de criar um novo a cada barulhinho). */
let noiseBuf: AudioBuffer | null = null;
/** Até quando (no relógio do áudio) ainda tem som tocando. */
let busyUntil = 0;
let sleepTimer = 0;
let asleep = false;
const SLEEP_AFTER_MS = 4000;

/** Precisa ser chamado dentro de um toque/clique (política de autoplay). */
export function unlockAudio(): void {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
    }
    // Só destrava na primeira vez (regra do navegador); depois, quem acorda o áudio é o próprio som.
    if (ctx.state === 'suspended' && !asleep) void ctx.resume().then(sleepLater, () => {});
  } catch {
    ctx = null;
  }
}

export function setVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v));
  if (master) master.gain.value = volume;
}

function out(): { c: AudioContext; m: GainNode } | null {
  return ctx && master && ctx.state === 'running' ? { c: ctx, m: master } : null;
}

/** Desliga o áudio quando tudo terminou de tocar (e mais um pouco). */
function sleepLater(): void {
  clearTimeout(sleepTimer);
  if (!ctx) return;
  const left = Math.max(0, busyUntil - ctx.currentTime) * 1000;
  sleepTimer = window.setTimeout(() => {
    if (!ctx || ctx.state !== 'running') return;
    if (ctx.currentTime < busyUntil) return sleepLater();
    asleep = true;
    void ctx.suspend().catch(() => {});
  }, left + SLEEP_AFTER_MS);
}

/** Toca agora (acordando o áudio se ele estiver dormindo). */
function play(sound: () => void): void {
  if (!ctx || !master) return;
  if (ctx.state === 'running') {
    sound();
    sleepLater();
  } else if (asleep) {
    asleep = false;
    void ctx
      .resume()
      .then(() => {
        sound();
        sleepLater();
      })
      .catch(() => {});
  }
}

// App minimizado: o áudio dorme na hora.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden || !ctx || ctx.state !== 'running') return;
    clearTimeout(sleepTimer);
    asleep = true;
    void ctx.suspend().catch(() => {});
  });
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; at?: number; gain?: number; to?: number } = {}): void {
  const o = out();
  if (!o) return;
  const t = o.c.currentTime + (opts.at ?? 0);
  const osc = o.c.createOscillator();
  const g = o.c.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
  const peak = opts.gain ?? 0.25;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(o.m);
  osc.start(t);
  osc.stop(t + dur + 0.02);
  busyUntil = Math.max(busyUntil, t + dur + 0.05);
}

function noise(dur: number, opts: { at?: number; gain?: number; freq?: number } = {}): void {
  const o = out();
  if (!o) return;
  const t = o.c.currentTime + (opts.at ?? 0);
  if (!noiseBuf || noiseBuf.sampleRate !== o.c.sampleRate) {
    const len = o.c.sampleRate; // 1 s de ruído, criado uma vez só
    noiseBuf = o.c.createBuffer(1, len, o.c.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = o.c.createBufferSource();
  src.buffer = noiseBuf;
  const f = o.c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = opts.freq ?? 1800;
  const g = o.c.createGain();
  // Some aos poucos até o fim (o mesmo "chiado que diminui" de antes).
  g.gain.setValueAtTime(opts.gain ?? 0.3, t);
  g.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(f).connect(g).connect(o.m);
  src.start(t, Math.random() * 0.5, dur);
  busyUntil = Math.max(busyUntil, t + dur + 0.05);
}

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12); // MIDI -> Hz

const sounds = {
  tap: () => tone(660, 0.08, { type: 'triangle', gain: 0.15 }),
  hop: (i = 0) => tone(420 + (i % 6) * 40, 0.16, { type: 'sine', to: 820 + (i % 6) * 40, gain: 0.22 }),
  land: () => tone(180, 0.18, { type: 'triangle', to: 90, gain: 0.3 }),
  roll: () => {
    for (let i = 0; i < 9; i++) noise(0.05, { at: i * 0.08 + Math.random() * 0.03, gain: 0.35, freq: 1200 + Math.random() * 1600 });
  },
  dieSettle: () => noise(0.07, { gain: 0.4, freq: 900 }),
  coin: (at = 0) => {
    tone(NOTE(88), 0.09, { type: 'square', at, gain: 0.08 });
    tone(NOTE(93), 0.25, { type: 'square', at: at + 0.08, gain: 0.08 });
  },
  coinLose: () => tone(700, 0.35, { type: 'triangle', to: 260, gain: 0.2 }),
  card: () => noise(0.25, { gain: 0.25, freq: 3000 }),
  good: () => [72, 76, 79, 84].forEach((n, i) => tone(NOTE(n), 0.22, { type: 'triangle', at: i * 0.09, gain: 0.2 })),
  bad: () => [67, 66, 65, 62].forEach((n, i) => tone(NOTE(n), i === 3 ? 0.5 : 0.22, { type: 'sawtooth', at: i * 0.22, gain: 0.07 })),
  buy: () => [60, 64, 67, 72, 76].forEach((n, i) => tone(NOTE(n), 0.2, { type: 'triangle', at: i * 0.07, gain: 0.2 })),
  boing: () => tone(160, 0.45, { type: 'sine', to: 900, gain: 0.3 }),
  /** Foguete: ronco subindo + assobio. */
  rocket: () => {
    for (let i = 0; i < 14; i++) noise(0.12, { at: i * 0.1, gain: 0.25, freq: 300 + i * 120 });
    tone(220, 1.4, { type: 'sawtooth', to: 1400, gain: 0.06 });
  },
  pop: () => tone(900, 0.07, { type: 'square', to: 300, gain: 0.12 }),
  /** Campainha: dois "plim" agudos. */
  bell: () => [96, 100].forEach((n, i) => tone(NOTE(n), 0.35, { type: 'sine', at: i * 0.12, gain: 0.22 })),
  double: () => {
    [72, 79, 84, 79, 84, 88].forEach((n, i) => tone(NOTE(n), 0.16, { type: 'square', at: i * 0.1, gain: 0.07 }));
  },
  fanfare: () => {
    const seq = [60, 64, 67, 72, 0, 67, 72];
    seq.forEach((n, i) => n && tone(NOTE(n), i === seq.length - 1 ? 0.8 : 0.18, { type: 'triangle', at: i * 0.16, gain: 0.22 }));
    seq.forEach((n, i) => n && tone(NOTE(n - 12), i === seq.length - 1 ? 0.8 : 0.18, { type: 'sine', at: i * 0.16, gain: 0.15 }));
  },
  /** Musiquinha da dança (~3 s). */
  dance: () => {
    const melody = [67, 71, 74, 71, 72, 76, 79, 76, 74, 71, 67, 71, 74, 79, 0, 79];
    melody.forEach((n, i) => n && tone(NOTE(n), 0.16, { type: 'square', at: i * 0.18, gain: 0.07 }));
    [43, 50, 45, 50, 43, 50, 45, 50].forEach((n, i) => tone(NOTE(n), 0.3, { type: 'triangle', at: i * 0.36, gain: 0.2 }));
    for (let i = 0; i < 16; i++) noise(0.04, { at: i * 0.18, gain: 0.12, freq: 6000 });
  },
};

/** Cada som acorda o áudio se ele estiver dormindo. */
export const sfx = Object.fromEntries(
  Object.entries(sounds).map(([name, fn]) => [name, (...args: never[]) => play(() => (fn as (...a: never[]) => void)(...args))]),
) as typeof sounds;
