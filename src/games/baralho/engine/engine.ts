// Bicho Baralho: as regras do UNO com bichinhos. Motor puro e determinístico por semente
// (estado + jogada -> estado + eventos).
//
// - Baralho de 108: 4 cores × (um 0, dois de 1 a 9, dois Pular, dois Inverter, dois +2), mais
//   4 Coringas e 4 Coringas +4. Em "Primeiros passos" os números vão só de 0 a 5 (76 cartas).
// - 7 cartas para cada um; a mesa começa com uma carta de número.
// - Na vez, joga uma carta da mesma cor, do mesmo número ou do mesmo símbolo; o Coringa serve
//   sempre (escolhe a cor); o +4 só quando não tem nenhuma carta da cor da mesa. Sem carta que
//   sirva, compra 1; se a comprada servir, pode jogá-la (ou passar).
// - Pular: o próximo perde a vez. Inverter: muda o sentido (com 2 jogadores, é como pular).
//   +2 / +4: o próximo compra 2 / 4 e perde a vez.
// - Ficou com 1 carta: tocar na campainha em até 3 s (é o "UNO!"); senão compra 2.
// - Vence a rodada quem zerar a mão (coroa). Leva a partida quem juntar primeiro as vitórias
//   combinadas (1, 3 ou 5); se dois chegarem juntos, os dois vencem.

import { shuffle } from '../../../engine/rng';
import { difficultyInfo } from '../../ids';
import { MiniRuleError, type MiniGame, type MiniOptions, type MiniSetup, type Result } from '../../types';
import { baralhoBotPlan } from './bot';
import { BCOLORS, type Act, type BEvent, type BMove, type BPlayer, type BState, type BView, type Card, type Phase } from './types';

export const HAND_SIZE = 7;
export const BELL_MS = 3000;
export const BELL_PENALTY = 2;
export const ROUND_MS = 3500;

/** Baralho: por cor, um 0 e dois de 1 a `maxN`, dois de cada ação; mais 4 coringas e 4 +4. */
export function makeDeck(maxN: number): Card[] {
  const cards: Card[] = [];
  let id = 1;
  for (const color of BCOLORS) {
    cards.push({ id: id++, color, n: 0 });
    for (let n = 1; n <= maxN; n++) for (let k = 0; k < 2; k++) cards.push({ id: id++, color, n });
    for (const act of ['pular', 'inverter', 'mais2'] as Act[]) for (let k = 0; k < 2; k++) cards.push({ id: id++, color, n: -1, act });
  }
  for (const act of ['coringa', 'mais4'] as Act[]) for (let k = 0; k < 4; k++) cards.push({ id: id++, color: null, n: -1, act });
  return cards;
}

const top = (s: Pick<BState, 'discard'>): Card => s.discard[s.discard.length - 1];
const active = (s: BState): BPlayer[] => s.players.filter((p) => !p.out);
const byId = (s: BState, id: string): BPlayer | undefined => s.players.find((p) => p.id === id);

/**
 * A carta combina com a mesa? Mesma cor, mesmo número ou mesmo símbolo; Coringa e +4 sempre
 * (sem a regra "+4 só sem a cor da mesa": a criança não entendia por que o coringa não ia).
 */
export function canPlay(s: Pick<BState, 'discard' | 'color'>, card: Card): boolean {
  if (card.act === 'coringa' || card.act === 'mais4') return true;
  const t = top(s);
  if (card.color === s.color) return true;
  if (!t) return false;
  if (card.act) return t.act === card.act;
  return !t.act && t.n === card.n;
}

function setPhase(s: BState, phase: Phase): void {
  s.phase = phase;
  s.step++;
}

/** Próximo que ainda joga, no sentido da vez. */
function nextActive(s: BState, from: number, dir: 1 | -1 = s.direction): number {
  const n = s.players.length;
  for (let k = 1; k <= n; k++) {
    const i = (((from + dir * k) % n) + n) % n;
    if (!s.players[i].out) return i;
  }
  return from;
}

/** Monte vazio: embaralha a mesa (menos a carta de cima) e faz um monte novo. */
function refill(s: BState, events: BEvent[]): void {
  if (s.pile.length || s.discard.length <= 1) return;
  const keep = s.discard.pop()!;
  [s.pile, s.seed] = shuffle(s.discard, s.seed);
  s.discard = [keep];
  events.push({ type: 'reshuffled' });
}

function draw(s: BState, p: BPlayer, count: number, events: BEvent[], reason: 'turn' | 'bell' | 'mais2' | 'mais4'): Card[] {
  const got: Card[] = [];
  for (let k = 0; k < count; k++) {
    refill(s, events);
    const card = s.pile.pop();
    if (!card) break;
    got.push(card);
    p.hand.push(card);
  }
  sortHand(p);
  if (got.length) events.push({ type: 'drew', player: p.id, count: got.length, cards: got, reason });
  return got;
}

const ACT_ORDER: Act[] = ['pular', 'inverter', 'mais2', 'coringa', 'mais4'];

/** Mão arrumada por cor, depois número, depois ações (coringas no fim). */
function sortHand(p: BPlayer): void {
  const rank = (c: Card) => (c.color ? BCOLORS.indexOf(c.color) : 9) * 100 + (c.act ? 50 + ACT_ORDER.indexOf(c.act) : c.n);
  p.hand.sort((a, b) => rank(a) - rank(b));
}

function deal(s: BState): void {
  [s.pile, s.seed] = shuffle(makeDeck(s.maxN), s.seed);
  s.discard = [];
  s.direction = 1;
  for (const p of s.players) p.hand = [];
  for (let k = 0; k < HAND_SIZE; k++) for (const p of active(s)) p.hand.push(s.pile.pop()!);
  for (const p of s.players) sortHand(p);
  // A mesa começa com uma carta de número (as de ação voltam para baixo do monte).
  let first = s.pile.pop()!;
  while (first.act) {
    s.pile.unshift(first);
    first = s.pile.pop()!;
  }
  s.discard.push(first);
  s.color = first.color!;
  s.current = s.players[s.starter]?.out ? nextActive(s, s.starter, 1) : s.starter;
  setPhase(s, { kind: 'play' });
}

/** Sobrou um só jogando: ele vence. */
function finishIfAlone(s: BState, events: BEvent[]): boolean {
  const alive = active(s);
  if (alive.length > 1 || s.phase.kind === 'over') return false;
  const winners = alive.map((p) => p.id);
  events.push({ type: 'gameOver', winners });
  setPhase(s, { kind: 'over', winners });
  return true;
}

function nextTurn(s: BState, events: BEvent[]): void {
  if (finishIfAlone(s, events)) return;
  s.current = nextActive(s, s.current);
  setPhase(s, { kind: 'play' });
}

/** O próximo perde a vez (e, no +2/+4, compra antes). */
function skipNext(s: BState, events: BEvent[], drawCount = 0): void {
  if (finishIfAlone(s, events)) return;
  const victim = nextActive(s, s.current);
  const p = s.players[victim];
  if (drawCount) draw(s, p, drawCount, events, drawCount === 2 ? 'mais2' : 'mais4');
  events.push({ type: 'skipped', player: p.id });
  s.current = nextActive(s, victim);
  setPhase(s, { kind: 'play' });
}

/** Efeito da carta jogada e a vez seguinte. */
function applyEffect(s: BState, card: Card, events: BEvent[]): void {
  switch (card.act) {
    case 'pular':
      return skipNext(s, events);
    case 'inverter':
      s.direction = s.direction === 1 ? -1 : 1;
      events.push({ type: 'reversed', direction: s.direction });
      // Com 2 jogadores, inverter é como pular: joga de novo quem inverteu.
      return active(s).length === 2 ? skipNext(s, events) : nextTurn(s, events);
    case 'mais2':
      return skipNext(s, events, 2);
    case 'mais4':
      return skipNext(s, events, 4);
    default:
      return nextTurn(s, events);
  }
}

/** Depois de jogar (e de escolher a cor): com 1 carta, a campainha; senão, o efeito da carta. */
function afterPlay(s: BState, p: BPlayer, card: Card, now: number, events: BEvent[]): void {
  if (p.hand.length === 1) return setPhase(s, { kind: 'bell', until: now + BELL_MS, card });
  applyEffect(s, card, events);
}

function roundWon(s: BState, winners: string[], now: number, events: BEvent[]): void {
  for (const id of winners) byId(s, id)!.crowns++;
  events.push({ type: 'roundWon', winners, round: s.round });
  setPhase(s, { kind: 'roundOver', winners, until: now + ROUND_MS });
}

/** Fim da partida: mais coroas; empate, todos esses vencem. */
function finish(s: BState, events: BEvent[]): void {
  const alive = active(s);
  const best = Math.max(...alive.map((p) => p.crowns));
  const winners = alive.filter((p) => p.crowns === best).map((p) => p.id);
  events.push({ type: 'gameOver', winners });
  setPhase(s, { kind: 'over', winners });
}

function tick(s: BState, now: number, events: BEvent[]): void {
  const ph = s.phase;
  if (!('until' in ph) || now < ph.until) return;
  if (ph.kind === 'bell') {
    // Esqueceu a campainha ("UNO!"): compra 2, e o efeito da carta acontece normalmente.
    const p = s.players[s.current];
    draw(s, p, BELL_PENALTY, events, 'bell');
    return applyEffect(s, ph.card, events);
  }
  if (ph.kind === 'roundOver') {
    // Alguém juntou as vitórias combinadas: acabou a partida. Senão, dá as cartas de novo —
    // joga rodada atrás de rodada até lá, e não um número fixo de rodadas.
    if (active(s).some((p) => p.crowns >= s.wins)) return finish(s, events);
    s.round++;
    s.starter = nextActive(s, s.starter, 1);
    deal(s);
    events.push({ type: 'dealt', round: s.round });
  }
}

function play(s: BState, p: BPlayer, cardId: number, now: number, events: BEvent[]): void {
  const i = p.hand.findIndex((c) => c.id === cardId);
  if (i < 0) throw new MiniRuleError('Essa carta não está na sua mão.');
  const card = p.hand[i];
  if (!canPlay(s, card)) throw new MiniRuleError('Essa carta não combina com a mesa.');
  p.hand.splice(i, 1);
  s.discard.push(card);
  if (card.color) s.color = card.color;
  events.push({ type: 'played', player: p.id, card });
  if (!p.hand.length) return roundWon(s, [p.id], now, events);
  if (!card.color) return setPhase(s, { kind: 'chooseColor', by: p.id, card });
  afterPlay(s, p, card, now, events);
}

function reduce(s0: BState, pid: string | null, move: BMove, now: number): Result<BState, BEvent> {
  const s = structuredClone(s0);
  const events: BEvent[] = [];
  if (move.type === 'tick') {
    tick(s, now, events);
    return { state: s, events };
  }
  const p = pid ? byId(s, pid) : undefined;
  if (!p || p.out) throw new MiniRuleError('Quem é você?');
  const mine = s.players[s.current]?.id === p.id;
  const ph = s.phase;
  switch (move.type) {
    case 'play':
      if (!mine || (ph.kind !== 'play' && !(ph.kind === 'drawn' && ph.card === move.card))) throw new MiniRuleError('Agora não é a sua vez.');
      play(s, p, move.card, now, events);
      break;
    case 'draw': {
      if (!mine || ph.kind !== 'play') throw new MiniRuleError('Agora não é a sua vez.');
      const [card] = draw(s, p, 1, events, 'turn');
      if (card && canPlay(s, card)) setPhase(s, { kind: 'drawn', card: card.id });
      else {
        if (!card) events.push({ type: 'passed', player: p.id });
        nextTurn(s, events);
      }
      break;
    }
    case 'pass':
      if (!mine || ph.kind !== 'drawn') throw new MiniRuleError('Agora não dá para passar.');
      events.push({ type: 'passed', player: p.id });
      nextTurn(s, events);
      break;
    case 'bell':
      if (!mine || ph.kind !== 'bell' || now >= ph.until) throw new MiniRuleError('Agora não é hora da campainha.');
      events.push({ type: 'bell', player: p.id });
      applyEffect(s, ph.card, events);
      break;
    case 'color':
      if (ph.kind !== 'chooseColor' || ph.by !== p.id) throw new MiniRuleError('Agora não é hora de escolher a cor.');
      if (!BCOLORS.includes(move.color)) throw new MiniRuleError('Essa cor não existe.');
      s.color = move.color;
      events.push({ type: 'colorChosen', player: p.id, color: move.color });
      afterPlay(s, p, ph.card, now, events);
      break;
  }
  return { state: s, events };
}

function create(players: MiniSetup[], opts: MiniOptions, seed: number): Result<BState, BEvent> {
  if (players.length < 2 || players.length > 4) throw new MiniRuleError('São 2 a 4 jogadores.');
  const s: BState = {
    v: 2,
    game: 'baralho',
    difficulty: opts.difficulty,
    maxN: difficultyInfo(opts.difficulty).max,
    wins: [1, 3, 5].includes(opts.wins) ? opts.wins : 1,
    round: 1,
    players: players.map((p) => ({ ...p, hand: [], crowns: 0 })),
    current: 0,
    direction: 1,
    starter: opts.first ?? 0,
    pile: [],
    discard: [],
    color: 'azul',
    phase: { kind: 'play' },
    step: 0,
    seed: seed >>> 0,
  };
  deal(s);
  return { state: s, events: [{ type: 'dealt', round: 1 }] };
}

function remove(s0: BState, pid: string): Result<BState, BEvent> {
  const s = structuredClone(s0);
  const events: BEvent[] = [];
  const p = byId(s, pid);
  if (!p || p.out || s.phase.kind === 'over') return { state: s, events };
  const wasCurrent = s.players[s.current]?.id === pid;
  p.out = true;
  s.pile.unshift(...p.hand);
  p.hand = [];
  events.push({ type: 'left', player: pid });
  if (finishIfAlone(s, events)) return { state: s, events };
  const ph = s.phase;
  // A carta que ele jogou já está na mesa; a vez só passa para o próximo.
  if (wasCurrent && (ph.kind === 'play' || ph.kind === 'drawn' || ph.kind === 'bell' || ph.kind === 'chooseColor')) nextTurn(s, events);
  return { state: s, events };
}

function view(s: BState, pid: string | null, now: number): BView {
  const { pile, seed: _seed, phase, players, ...rest } = s;
  const vp: BView['phase'] = structuredClone(phase);
  if ('until' in vp) vp.msLeft = Math.max(0, vp.until - now);
  return {
    ...structuredClone(rest),
    me: pid,
    pileCount: pile.length,
    players: players.map((p) => ({ ...structuredClone(p), hand: p.id === pid ? structuredClone(p.hand) : [], count: p.hand.length })),
    phase: vp,
  };
}

export const baralho: MiniGame<BState, BMove, BEvent, BView> = {
  id: 'baralho',
  create,
  reduce,
  tick: { type: 'tick' },
  nextDeadline: (s) => ('until' in s.phase ? s.phase.until : null),
  view,
  viewEvents: (events, pid) => events.map((e) => (e.type === 'drew' && e.player !== pid ? { ...e, cards: undefined } : e)),
  bot: (s, pid, rnd, now) => baralhoBotPlan(s, pid, rnd, now),
  setBot: (s, pid, bot) => ({ ...s, players: s.players.map((p) => (p.id === pid ? { ...p, bot } : p)) }),
  remove: (s, pid) => remove(s, pid),
  over: (s) => s.phase.kind === 'over',
  scores: (s) => Object.fromEntries(s.players.map((p) => [p.id, p.crowns])),
  winners: (s) => (s.phase.kind === 'over' ? s.phase.winners : []),
};
