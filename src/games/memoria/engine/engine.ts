// Memória da Vila: o jogo da memória de sempre, com as coisas da Vila. Motor puro e
// determinístico por semente (estado + jogada -> estado + eventos).
//
// - As duas cartas do par são IGUAIS (morango com morango, flor com flor). Cada figura aparece
//   em um par só: nunca dá dúvida sobre o que casa com o quê, e não tem número nenhum.
// - Tabuleiro: 12, 18 ou 24 cartas (6, 9 ou 12 pares), do tamanho escolhido na configuração.
// - Na vez, a criança vira duas cartas. Par: fica com ele (na sua cor) e joga de novo. Não é
//   par: as duas voltam para baixo depois de um tempinho e a vez passa.
// - Acaba quando o tabuleiro esvazia; vence quem tem mais pares (empate: todos esses).

import { PLAYER_COLORS } from '../../../art/palette';
import { nextRandom, shuffle } from '../../../engine/rng';
import { difficultyInfo, type Difficulty } from '../../ids';
import { MiniRuleError, type MiniGame, type MiniOptions, type MiniSetup, type Result } from '../../types';
import { memoriaBotPlan } from './bot';
import { MOTIFS, PAIRS, type MCard, type MEvent, type MMove, type MPlayer, type MState, type MView, type MViewCard, type Motif, type Phase } from './types';

/** Tempo que o par achado fica em festa antes de a criança jogar de novo. */
export const PAIR_MS = 1600;
/** Tempo que as duas cartas erradas ficam à mostra (dá para todo mundo decorar). */
export const MISS_MS = 2200;

/** Quanto cada bichinho-robô guarda de cada carta que aparece (quanto menor, mais fácil ganhar dele). */
export const MEMORY_P: Record<Difficulty, number> = { passos: 0.55, contador: 0.7, olho: 0.8 };

/** Quantos pares neste nível (6, 9 ou 12 = 12, 18 ou 24 cartas). */
export const pairCount = (d: Difficulty): number => PAIRS[d] ?? PAIRS.passos;

/** Tabuleiro deitado: 6 colunas (ou 8 no maior), em 2, 3 ou 3 fileiras. */
export function boardShape(pairs: number): { cols: number; rows: number } {
  const cards = pairs * 2;
  const cols = cards > 18 ? 8 : 6;
  return { cols, rows: Math.ceil(cards / cols) };
}

const active = (s: MState): MPlayer[] => s.players.filter((p) => !p.out);
const byId = (s: MState, id: string): MPlayer | undefined => s.players.find((p) => p.id === id);
const cardById = (s: MState, id: number): MCard | undefined => s.cards.find((c) => c.id === id);
const hiddenLeft = (s: MState): number => s.cards.filter((c) => !c.found).length;

function setPhase(s: MState, phase: Phase): void {
  s.phase = phase;
  s.step++;
}

function rnd(s: MState): number {
  const [value, seed] = nextRandom(s.seed);
  s.seed = seed;
  return value;
}

/** Próximo que ainda joga. */
function nextActive(s: MState, from: number): number {
  const n = s.players.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (!s.players[i].out) return i;
  }
  return from;
}

/** Monta os pares: sorteia as figuras e põe duas cartas iguais de cada uma. */
function deal(s: MState, pairs: number): void {
  let motifs: Motif[];
  [motifs, s.seed] = shuffle(MOTIFS as readonly Motif[], s.seed);
  let palette: string[];
  [palette, s.seed] = shuffle(PLAYER_COLORS.map((c) => c.id), s.seed);
  const cards: MCard[] = [];
  let id = 1;
  for (let i = 0; i < pairs; i++) {
    const face = { motif: motifs[i % motifs.length], colorId: palette[i % palette.length] };
    cards.push({ id: id++, pair: i, face: { ...face } }, { id: id++, pair: i, face: { ...face } });
  }
  [s.cards, s.seed] = shuffle(cards, s.seed);
}

/** Fim: vence quem tem mais pares (empate, todos esses). */
function finish(s: MState, events: MEvent[]): void {
  const alive = active(s);
  const best = Math.max(0, ...alive.map((p) => p.pairs));
  const winners = alive.filter((p) => p.pairs === best).map((p) => p.id);
  events.push({ type: 'gameOver', winners });
  setPhase(s, { kind: 'over', winners });
}

/** Sobrou um só jogando: ele vence. */
function finishIfAlone(s: MState, events: MEvent[]): boolean {
  if (s.phase.kind === 'over' || active(s).length > 1) return false;
  finish(s, events);
  return true;
}

/** A vez do próximo (pulando quem saiu). */
function nextTurn(s: MState, events: MEvent[]): void {
  if (finishIfAlone(s, events)) return;
  s.current = nextActive(s, s.current);
  setPhase(s, { kind: 'look' });
}

/** O computador guarda (em parte) o que apareceu para todo mundo. */
function remember(s: MState, card: MCard): void {
  const chance = MEMORY_P[s.difficulty] ?? 0.7;
  for (const p of s.players) {
    if (!p.bot || p.out) continue;
    if (rnd(s) < chance) (s.memory[p.id] ??= {})[card.id] = card.face.motif;
  }
}

/** Par achado some da mesa: ninguém precisa mais lembrar dele. */
function forget(s: MState, ids: number[]): void {
  for (const mem of Object.values(s.memory)) for (const id of ids) delete mem[id];
}

function flip(s: MState, p: MPlayer, cardId: number, now: number, events: MEvent[]): void {
  const card = cardById(s, cardId);
  if (!card) throw new MiniRuleError('Essa carta não existe.');
  if (card.found) throw new MiniRuleError('Essa carta já é de alguém.');
  if (s.up.includes(cardId)) throw new MiniRuleError('Essa carta já está virada.');
  s.up.push(cardId);
  events.push({ type: 'flipped', player: p.id, card });
  remember(s, card);
  if (s.up.length < 2) return;
  const [a, b] = s.up.map((id) => cardById(s, id)!);
  const pair: [number, number] = [a.id, b.id];
  if (a.pair === b.pair) {
    a.found = p.id;
    b.found = p.id;
    p.pairs++;
    forget(s, pair);
    events.push({ type: 'pair', player: p.id, cards: pair, motif: a.face.motif });
    setPhase(s, { kind: 'pair', by: p.id, cards: pair, motif: a.face.motif, until: now + PAIR_MS });
  } else {
    events.push({ type: 'miss', player: p.id, cards: pair });
    setPhase(s, { kind: 'miss', by: p.id, cards: pair, until: now + MISS_MS });
  }
}

function tick(s: MState, now: number, events: MEvent[]): void {
  const ph = s.phase;
  if (!('until' in ph) || now < ph.until) return;
  const pair = ph.kind === 'pair';
  if (!pair) events.push({ type: 'hid', cards: ph.cards });
  s.up = [];
  // Esvaziou o tabuleiro: acabou.
  if (!hiddenLeft(s)) return finish(s, events);
  // Achou: joga de novo (a não ser que tenha saído da partida). Errou: passa a vez.
  if (pair && !s.players[s.current]?.out) return setPhase(s, { kind: 'look' });
  nextTurn(s, events);
}

function reduce(s0: MState, pid: string | null, move: MMove, now: number): Result<MState, MEvent> {
  const s = structuredClone(s0);
  const events: MEvent[] = [];
  if (move.type === 'tick') {
    tick(s, now, events);
    return { state: s, events };
  }
  const p = pid ? byId(s, pid) : undefined;
  if (!p || p.out) throw new MiniRuleError('Quem é você?');
  if (s.phase.kind !== 'look' || s.players[s.current]?.id !== p.id) throw new MiniRuleError('Agora não é a sua vez.');
  flip(s, p, move.card, now, events);
  return { state: s, events };
}

function create(players: MiniSetup[], opts: MiniOptions, seed: number): Result<MState, MEvent> {
  if (players.length < 2 || players.length > 4) throw new MiniRuleError('São 2 a 4 jogadores.');
  const info = difficultyInfo(opts.difficulty);
  const pairs = pairCount(info.id);
  const s: MState = {
    v: 2,
    game: 'memoria',
    difficulty: info.id,
    ...boardShape(pairs),
    players: players.map((p) => ({ ...p, pairs: 0 })),
    current: opts.first ?? 0,
    cards: [],
    up: [],
    memory: {},
    phase: { kind: 'look' },
    step: 0,
    seed: seed >>> 0,
  };
  deal(s, pairs);
  return { state: s, events: [{ type: 'dealt', pairs }] };
}

function remove(s0: MState, pid: string): Result<MState, MEvent> {
  const s = structuredClone(s0);
  const events: MEvent[] = [];
  const p = byId(s, pid);
  if (!p || p.out || s.phase.kind === 'over') return { state: s, events };
  const wasCurrent = s.players[s.current]?.id === pid;
  p.out = true;
  delete s.memory[pid];
  events.push({ type: 'left', player: pid });
  if (finishIfAlone(s, events)) return { state: s, events };
  // Saiu no meio da jogada: a carta que estava virada volta para baixo e a vez passa.
  if (wasCurrent && s.phase.kind === 'look') {
    s.up = [];
    nextTurn(s, events);
  }
  return { state: s, events };
}

/** A frente só vai para a tela quando a carta está virada para cima (ou já é de alguém). */
function view(s: MState, pid: string | null, now: number): MView {
  const { cards, memory: _m, seed: _s, phase, ...rest } = s;
  const vp: MView['phase'] = structuredClone(phase);
  if ('until' in vp) vp.msLeft = Math.max(0, vp.until - now);
  const open = (c: MCard): MViewCard => ({ id: c.id, face: { ...c.face }, ...(c.found ? { found: c.found } : {}) });
  return {
    ...structuredClone(rest),
    me: pid,
    cards: cards.map((c) => (c.found || s.up.includes(c.id) ? open(c) : { id: c.id, face: null })),
    left: Math.ceil(hiddenLeft(s) / 2),
    phase: vp,
  };
}

export const memoria: MiniGame<MState, MMove, MEvent, MView> = {
  id: 'memoria',
  create,
  reduce,
  tick: { type: 'tick' },
  nextDeadline: (s) => ('until' in s.phase ? s.phase.until : null),
  view,
  viewEvents: (events) => events,
  bot: (s, pid, random) => memoriaBotPlan(s, pid, random),
  setBot: (s, pid, bot) => ({ ...s, players: s.players.map((p) => (p.id === pid ? { ...p, bot } : p)) }),
  remove: (s, pid) => remove(s, pid),
  over: (s) => s.phase.kind === 'over',
  scores: (s) => Object.fromEntries(s.players.map((p) => [p.id, p.pairs])),
  winners: (s) => (s.phase.kind === 'over' ? s.phase.winners : []),
};
