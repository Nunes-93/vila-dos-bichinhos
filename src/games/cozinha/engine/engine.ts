// Cozinha da Vila: motor puro e determinístico por semente (estado + jogada -> estado + eventos).
//
// - Cada criança tem a sua cozinha e o seu freguês: ninguém espera ninguém, e uma criança de 4
//   anos não fica perdendo a vez para uma de 7.
// - O freguês pede 2, 3 ou 4 coisas (só figuras, sem número). A ordem de montar não importa.
// - Coisa pronta: é só pegar. Hambúrguer, batata e ovo vão para a CHAPA; suco e leite vão para
//   a TORNEIRA: a criança segura o dedo, e solta quando fica bom. Soltou cedo, está cru (faz
//   outro, sem perder nada); esqueceu, queima (faz outro também).
// - Tocar numa coisa que o freguês não pediu não tira ponto: é só um "ops".
// - O freguês tem paciência; quando acaba, ele vai embora sem bronca e chega outro.
// - A rodada tem tempo. No fim, vence quem atendeu mais fregueses (empate: todos esses).

import { CHARACTERS } from '../../../data/characters';
import { allowedColors } from '../../../art/palette';
import { nextRandom, shuffle } from '../../../engine/rng';
import { difficultyInfo, type Difficulty } from '../../ids';
import { MiniRuleError, type MiniGame, type MiniOptions, type MiniSetup, type Result } from '../../types';
import { cozinhaBotPlan } from './bot';
import { COUNTERS, ORDER_SIZE, itemKind, missing, type CEvent, type CMove, type CPlayer, type CState, type CView, type CViewPlayer, type Client, type Item, type ItemKind } from './types';

/** Quanto dura a rodada em cada nível (ms). */
export const ROUND_MS: Record<Difficulty, number> = { passos: 90_000, contador: 100_000, olho: 110_000 };

/** Paciência do freguês (ms). No "primeiros passos" ele espera bastante. */
export const PATIENCE_MS: Record<Difficulty, number> = { passos: 60_000, contador: 40_000, olho: 30_000 };

/** Chapa e torneira: de quando fica bom até quando queima/transborda (ms, por nível). */
export const COOK_MS: Record<Difficulty, { ready: number; burn: number }> = {
  passos: { ready: 1000, burn: 3400 },
  contador: { ready: 1100, burn: 3000 },
  olho: { ready: 1200, burn: 2600 },
};

const active = (s: CState): CPlayer[] => s.players.filter((p) => !p.out);
const byId = (s: CState, id: string): CPlayer | undefined => s.players.find((p) => p.id === id);

function rnd(s: CState): number {
  const [value, seed] = nextRandom(s.seed);
  s.seed = seed;
  return value;
}

const pick = <T>(s: CState, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rnd(s) * list.length))];

/** Chega um freguês novo na cozinha de `p` (com um pedido do que o balcão tem). */
function newClient(s: CState, p: CPlayer, now: number, events: CEvent[]): void {
  let items: Item[];
  [items, s.seed] = shuffle(s.counter, s.seed);
  const order = items.slice(0, Math.min(s.orderSize, items.length));
  const character = pick(s, CHARACTERS).id;
  const colors = allowedColors(character);
  const client: Client = {
    characterId: character,
    colorId: colors[Math.min(colors.length - 1, Math.floor(rnd(s) * colors.length))] ?? 'amarelo',
    order,
    until: now + (PATIENCE_MS[s.difficulty] ?? PATIENCE_MS.passos),
  };
  p.client = client;
  p.tray = [];
  p.cook = null;
  s.step++;
  events.push({ type: 'client', player: p.id, order: [...order], characterId: client.characterId });
}

/** Pegar uma coisa pronta do balcão. */
function take(s: CState, p: CPlayer, item: Item, events: CEvent[]): void {
  if (!missing(p).includes(item)) {
    events.push({ type: 'oops', player: p.id, item });
    return;
  }
  p.tray.push(item);
  s.step++;
  events.push({ type: 'took', player: p.id, item });
}

/** Pôr na chapa (ou no copo) e começar a segurar o dedo. */
function cook(s: CState, p: CPlayer, item: Item, now: number, events: CEvent[]): void {
  const kind = itemKind(item);
  if (kind === 'ready') return take(s, p, item, events);
  if (!missing(p).includes(item)) {
    events.push({ type: 'oops', player: p.id, item });
    return;
  }
  const t = COOK_MS[s.difficulty] ?? COOK_MS.passos;
  p.cook = { item, kind, start: now, ready: now + t.ready, burn: now + t.burn };
  s.step++;
  events.push({ type: 'cooking', player: p.id, item, kind });
}

/** Tirou o dedo: ficou bom (vai para a bandeja) ou saiu cedo demais (faz outro). */
function stop(s: CState, p: CPlayer, now: number, events: CEvent[]): void {
  const c = p.cook;
  if (!c) return;
  p.cook = null;
  s.step++;
  if (now < c.ready) {
    events.push({ type: 'raw', player: p.id, item: c.item, kind: c.kind });
    return;
  }
  if (now >= c.burn) {
    events.push({ type: 'burnt', player: p.id, item: c.item, kind: c.kind });
    return;
  }
  p.tray.push(c.item);
  events.push({ type: 'cooked', player: p.id, item: c.item, kind: c.kind });
}

/** Tocou o sino: só entrega quando a bandeja tem o pedido certinho. */
function serve(s: CState, p: CPlayer, now: number, events: CEvent[]): void {
  if (!p.client) throw new MiniRuleError('Não tem freguês no balcão.');
  if (missing(p).length) throw new MiniRuleError('O pedido ainda não está pronto.');
  p.served++;
  events.push({ type: 'served', player: p.id, total: p.served });
  newClient(s, p, now, events);
}

/** Fim do tempo: vence quem atendeu mais fregueses. */
function finish(s: CState, events: CEvent[]): void {
  const alive = active(s);
  const best = Math.max(0, ...alive.map((p) => p.served));
  const winners = alive.filter((p) => p.served === best).map((p) => p.id);
  s.phase = { kind: 'over', winners };
  s.step++;
  events.push({ type: 'gameOver', winners });
}

function tick(s: CState, now: number, events: CEvent[]): void {
  if (s.phase.kind !== 'open') return;
  // Esqueceu na chapa: queimou (ou o copo transbordou).
  for (const p of active(s)) {
    if (p.cook && now >= p.cook.burn) {
      const c = p.cook;
      p.cook = null;
      s.step++;
      events.push({ type: 'burnt', player: p.id, item: c.item, kind: c.kind });
    }
    // Cansou de esperar: vai embora e chega outro (ninguém perde nada).
    if (p.client && now >= p.client.until) {
      events.push({ type: 'gaveUp', player: p.id });
      newClient(s, p, now, events);
    }
  }
  if (now >= s.phase.until) finish(s, events);
}

function reduce(s0: CState, pid: string | null, move: CMove, now: number): Result<CState, CEvent> {
  const s = structuredClone(s0);
  const events: CEvent[] = [];
  if (move.type === 'tick') {
    tick(s, now, events);
    return { state: s, events };
  }
  const p = pid ? byId(s, pid) : undefined;
  if (!p || p.out) throw new MiniRuleError('Quem é você?');
  if (s.phase.kind !== 'open') throw new MiniRuleError('A cozinha está fechada.');
  if (!p.client) throw new MiniRuleError('Não tem freguês no balcão.');
  switch (move.type) {
    case 'take':
      if (itemKind(move.item) !== 'ready') throw new MiniRuleError('Isso não é só pegar.');
      take(s, p, move.item, events);
      break;
    case 'cook':
      if (p.cook) throw new MiniRuleError('Já tem coisa na chapa.');
      cook(s, p, move.item, now, events);
      break;
    case 'stop':
      stop(s, p, now, events);
      break;
    case 'serve':
      serve(s, p, now, events);
      break;
  }
  return { state: s, events };
}

function create(players: MiniSetup[], opts: MiniOptions, seed: number, now: number): Result<CState, CEvent> {
  if (players.length < 2 || players.length > 4) throw new MiniRuleError('São 2 a 4 jogadores.');
  const info = difficultyInfo(opts.difficulty);
  const ms = ROUND_MS[info.id] ?? ROUND_MS.passos;
  const s: CState = {
    v: 1,
    game: 'cozinha',
    difficulty: info.id,
    counter: [...(COUNTERS[info.id] ?? COUNTERS.passos)],
    orderSize: ORDER_SIZE[info.id] ?? ORDER_SIZE.passos,
    players: players.map((p) => ({ ...p, served: 0, client: null, tray: [], cook: null })),
    phase: { kind: 'open', until: now + ms },
    step: 0,
    seed: seed >>> 0,
  };
  const events: CEvent[] = [{ type: 'opened', seconds: Math.round(ms / 1000) }];
  for (const p of s.players) newClient(s, p, now, events);
  return { state: s, events };
}

function remove(s0: CState, pid: string, events0: CEvent[] = []): Result<CState, CEvent> {
  const s = structuredClone(s0);
  const events = [...events0];
  const p = byId(s, pid);
  if (!p || p.out || s.phase.kind === 'over') return { state: s, events };
  p.out = true;
  p.client = null;
  p.cook = null;
  p.tray = [];
  s.step++;
  events.push({ type: 'left', player: pid });
  // Sobrou um só na cozinha: acabou.
  if (active(s).length <= 1) finish(s, events);
  return { state: s, events };
}

/** Os prazos: fim da rodada, paciência dos fregueses e o que está na chapa. */
function nextDeadline(s: CState): number | null {
  if (s.phase.kind !== 'open') return null;
  const times = [s.phase.until];
  for (const p of active(s)) {
    if (p.client) times.push(p.client.until);
    if (p.cook) times.push(p.cook.burn);
  }
  return Math.min(...times);
}

/** A tela de cada aparelho: tudo o que todo mundo pode ver, com os tempos em "falta tanto". */
function view(s: CState, pid: string | null, now: number): CView {
  const { players, phase, seed: _s, ...rest } = s;
  const patience = PATIENCE_MS[s.difficulty] ?? PATIENCE_MS.passos;
  const vp: CView['phase'] = structuredClone(phase);
  if ('until' in vp) vp.msLeft = Math.max(0, vp.until - now);
  const seen = (p: CPlayer): CViewPlayer => {
    const { client, cook: c, ...plain } = structuredClone(p);
    return {
      ...plain,
      client: client ? { characterId: client.characterId, colorId: client.colorId, order: client.order, waitLeft: Math.max(0, client.until - now), patience } : null,
      cook: c ? { item: c.item, kind: c.kind, elapsed: Math.max(0, now - c.start), readyIn: Math.max(0, c.ready - now), burnIn: Math.max(0, c.burn - now) } : null,
    };
  };
  return { ...structuredClone(rest), me: pid, players: players.map(seen), phase: vp };
}

export const cozinha: MiniGame<CState, CMove, CEvent, CView> = {
  id: 'cozinha',
  create,
  reduce,
  tick: { type: 'tick' },
  nextDeadline,
  view,
  viewEvents: (events) => events,
  bot: (s, pid, random, now) => cozinhaBotPlan(s, pid, random, now),
  setBot: (s, pid, bot) => ({ ...s, players: s.players.map((p) => (p.id === pid ? { ...p, bot } : p)) }),
  remove: (s, pid) => remove(s, pid),
  over: (s) => s.phase.kind === 'over',
  scores: (s) => Object.fromEntries(s.players.map((p) => [p.id, p.served])),
  winners: (s) => (s.phase.kind === 'over' ? s.phase.winners : []),
};

export { missing };
export type { ItemKind };
