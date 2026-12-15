// Cozinha da Vila: motor puro e determinístico por semente (estado + jogada -> estado + eventos).
//
// - Cada criança tem a sua cozinha e o seu freguês: ninguém espera ninguém, e uma criança de 4
//   anos não fica perdendo a vez para uma de 7.
// - O pedido é um LANCHE de verdade (só figuras, sem número): pão com um ou mais recheios e, às
//   vezes, uma bebida ou um acompanhamento; em pedidos pequenos também pode ser um lanchinho de
//   docinho com bebida. Nunca coisas soltas sem pé nem cabeça.
// - Coisa pronta: é só pegar. Hambúrguer, batata e ovo vão para a CHAPA; suco e leite vão para
//   a TORNEIRA: a criança segura o dedo, e solta quando fica bom. Soltou cedo, está cru (faz
//   outro, sem perder nada); esqueceu, queima (faz outro também).
// - Tocar numa coisa que o freguês não pediu não tira ponto: é só um "ops".
// - Quando a bandeja fecha o pedido, ele se entrega sozinho: aparece o ✓, o freguês leva e já
//   chega outro. A criança não precisa tocar em mais nada.
// - O freguês tem paciência; quando acaba, ele vai embora sem bronca e chega outro.
// - A rodada tem tempo. No fim, vence quem atendeu mais fregueses (empate: todos esses).

import { CHARACTERS } from '../../../data/characters';
import { allowedColors } from '../../../art/palette';
import { nextRandom, shuffle } from '../../../engine/rng';
import { difficultyInfo, type Difficulty } from '../../ids';
import { MiniRuleError, type MiniGame, type MiniOptions, type MiniSetup, type Result } from '../../types';
import { cozinhaBotPlan } from './bot';
import { COUNTERS, GROUP, GROUPS, ORDER_SIZE, itemKind, missing, type CEvent, type CMove, type CPlayer, type CState, type CView, type CViewPlayer, type Group, type Item, type ItemKind, type Visitor } from './types';

/** Quanto dura a rodada em cada nível (ms). */
export const ROUND_MS: Record<Difficulty, number> = { passos: 90_000, contador: 100_000, olho: 110_000 };

/** Paciência do freguês (ms). No "primeiros passos" ele espera bastante. */
export const PATIENCE_MS: Record<Difficulty, number> = { passos: 60_000, contador: 40_000, olho: 30_000 };

/** Cada coisa tem o seu tempo: nuggets são rapidinhos, a pizza e o prato feito demoram mais. */
export const COOK_FACTOR: Partial<Record<Item, number>> = { nuggets: 0.85, pizza: 1.15, almoco: 1.1 };

/** Chapa e torneira: de quando fica bom até quando queima/transborda (ms, por nível). */
export const COOK_MS: Record<Difficulty, { ready: number; burn: number }> = {
  passos: { ready: 1000, burn: 3400 },
  contador: { ready: 1100, burn: 3000 },
  olho: { ready: 1200, burn: 2600 },
};

/** Da hora que o pedido fecha até o freguês levar (o ✓ fica na tela neste tempinho). */
export const DELIVER_MS = 1100;

const active = (s: CState): CPlayer[] => s.players.filter((p) => !p.out);
const byId = (s: CState, id: string): CPlayer | undefined => s.players.find((p) => p.id === id);

function rnd(s: CState): number {
  const [value, seed] = nextRandom(s.seed);
  s.seed = seed;
  return value;
}

const pick = <T>(s: CState, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rnd(s) * list.length))];

function mix<T>(s: CState, list: T[]): T[] {
  let out: T[];
  [out, s.seed] = shuffle(list, s.seed);
  return out;
}

/**
 * O pedido do freguês é um COMBO que faz sentido: no máximo uma coisa de cada tipo — o lanche
 * (ou o prato feito, ou a pizza), um acompanhamento (batata, nuggets, salada), uma bebida e uma
 * sobremesa. Nunca duas bebidas nem três sobremesas, e nunca coisas soltas sem pé nem cabeça.
 */
export function newOrder(s: CState): Item[] {
  const size = s.orderSize;
  const doGrupo = (g: Group) => s.counter.filter((i) => GROUP[i] === g);
  const have = GROUPS.filter((g) => doGrupo(g).length > 0);
  const chosen: Group[] = [];
  // O prato principal quase sempre entra (e sempre, nos pedidos grandes).
  if (have.includes('lanche') && (size >= 3 || rnd(s) < 0.75)) chosen.push('lanche');
  for (const g of mix(s, have.filter((x) => !chosen.includes(x)))) {
    if (chosen.length >= size) break;
    chosen.push(g);
  }
  // Ordem de sempre na bandeja: prato, acompanhamento, bebida, sobremesa.
  chosen.sort((a, b) => GROUPS.indexOf(a) - GROUPS.indexOf(b));
  return chosen.map((g) => pick(s, doGrupo(g)));
}

/**
 * O freguês número `i` da fila — igual para todas as cozinhas. A fila é feita por ordem, uma vez
 * só, e fica guardada no estado: o primeiro freguês de todo mundo pede a mesma coisa, o segundo
 * também, e por aí vai.
 */
function visitorAt(s: CState, i: number): Visitor {
  while (s.queue.length <= i) {
    const order = newOrder(s);
    const characterId = pick(s, CHARACTERS).id;
    const colors = allowedColors(characterId);
    const colorId = colors[Math.min(colors.length - 1, Math.floor(rnd(s) * colors.length))] ?? 'amarelo';
    s.queue.push({ characterId, colorId, order });
  }
  return s.queue[i];
}

/** Chega o próximo freguês da fila na cozinha de `p`. */
function newClient(s: CState, p: CPlayer, now: number, events: CEvent[]): void {
  const v = visitorAt(s, p.seen);
  p.seen++;
  const order = [...v.order];
  p.client = {
    characterId: v.characterId,
    colorId: v.colorId,
    order,
    until: now + (PATIENCE_MS[s.difficulty] ?? PATIENCE_MS.passos),
  };
  p.tray = [];
  p.cook = null;
  p.deliver = null;
  s.step++;
  events.push({ type: 'client', player: p.id, order: [...order], characterId: v.characterId });
}

/** Fechou o pedido? Então o freguês já vai levar (um tempinho para a criança ver o ✓). */
function closed(s: CState, p: CPlayer, now: number, events: CEvent[]): void {
  if (!p.client || p.deliver || missing(p).length) return;
  p.cook = null;
  p.deliver = now + DELIVER_MS;
  s.step++;
  events.push({ type: 'done', player: p.id, order: [...p.client.order] });
}

/** O freguês leva a bandeja, o placar sobe e já chega outro. */
function deliver(s: CState, p: CPlayer, now: number, events: CEvent[]): void {
  p.deliver = null;
  p.served++;
  events.push({ type: 'served', player: p.id, total: p.served });
  newClient(s, p, now, events);
}

/** Põe na bandeja uma coisa que o freguês pediu (se não pediu, é só um "ops"). */
function put(s: CState, p: CPlayer, item: Item, now: number, events: CEvent[]): void {
  if (!missing(p).includes(item)) {
    events.push({ type: 'oops', player: p.id, item });
    return;
  }
  p.tray.push(item);
  s.step++;
  events.push({ type: 'took', player: p.id, item });
  closed(s, p, now, events);
}

/** Pôr na chapa (ou no copo) e começar a segurar o dedo. */
function cook(s: CState, p: CPlayer, item: Item, now: number, events: CEvent[]): void {
  const kind = itemKind(item);
  if (kind === 'ready') return put(s, p, item, now, events);
  if (!missing(p).includes(item)) {
    events.push({ type: 'oops', player: p.id, item });
    return;
  }
  const t = COOK_MS[s.difficulty] ?? COOK_MS.passos;
  const k = COOK_FACTOR[item] ?? 1;
  p.cook = { item, kind, start: now, ready: now + t.ready * k, burn: now + t.burn * k };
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
  events.push({ type: 'cooked', player: p.id, item: c.item, kind: c.kind });
  put(s, p, c.item, now, events);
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
  for (const p of active(s)) {
    // Esqueceu na chapa: queimou (ou o copo transbordou).
    if (p.cook && now >= p.cook.burn) {
      const c = p.cook;
      p.cook = null;
      s.step++;
      events.push({ type: 'burnt', player: p.id, item: c.item, kind: c.kind });
    }
    // O pedido fechou: o freguês leva e chega outro.
    if (p.deliver && now >= p.deliver) {
      deliver(s, p, now, events);
      continue;
    }
    // Cansou de esperar: vai embora e chega outro (ninguém perde nada).
    if (!p.deliver && p.client && now >= p.client.until) {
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
  // O freguês está levando a bandeja: os botões ficam quietos até ele sair.
  if (p.deliver) return { state: s, events };
  switch (move.type) {
    case 'take':
      if (itemKind(move.item) !== 'ready') throw new MiniRuleError('Isso não é só pegar.');
      put(s, p, move.item, now, events);
      break;
    case 'cook':
      if (p.cook) throw new MiniRuleError('Já tem coisa na chapa.');
      cook(s, p, move.item, now, events);
      break;
    case 'stop':
      stop(s, p, now, events);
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
    players: players.map((p) => ({ ...p, served: 0, client: null, tray: [], cook: null, deliver: null, seen: 0 })),
    queue: [],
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
  p.deliver = null;
  p.tray = [];
  s.step++;
  events.push({ type: 'left', player: pid });
  // Sobrou um só na cozinha: acabou.
  if (active(s).length <= 1) finish(s, events);
  return { state: s, events };
}

/** Os prazos: fim da rodada, paciência dos fregueses, a chapa e a entrega. */
function nextDeadline(s: CState): number | null {
  if (s.phase.kind !== 'open') return null;
  const times = [s.phase.until];
  for (const p of active(s)) {
    if (p.deliver) times.push(p.deliver);
    else if (p.client) times.push(p.client.until);
    if (p.cook) times.push(p.cook.burn);
  }
  return Math.min(...times);
}

/** A tela de cada aparelho: tudo o que todo mundo pode ver, com os tempos em "falta tanto". */
function view(s: CState, pid: string | null, now: number): CView {
  const { players, phase, seed: _s, queue: _q, ...rest } = s;
  const patience = PATIENCE_MS[s.difficulty] ?? PATIENCE_MS.passos;
  const vp: CView['phase'] = structuredClone(phase);
  if ('until' in vp) vp.msLeft = Math.max(0, vp.until - now);
  const seen = (p: CPlayer): CViewPlayer => {
    const { client, cook: c, deliver: d, ...plain } = structuredClone(p);
    return {
      ...plain,
      client: client ? { characterId: client.characterId, colorId: client.colorId, order: client.order, waitLeft: Math.max(0, client.until - now), patience } : null,
      cook: c ? { item: c.item, kind: c.kind, elapsed: Math.max(0, now - c.start), readyIn: Math.max(0, c.ready - now), burnIn: Math.max(0, c.burn - now) } : null,
      deliverIn: d === null ? null : Math.max(0, d - now),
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
