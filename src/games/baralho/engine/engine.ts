// Bicho Baralho: motor puro e determinístico por semente (estado + jogada -> estado + eventos).
//
// Regras (próprias, sem cartas de punição):
// - 5 cartas para cada um, uma na mesa, o resto no monte.
// - Na vez, joga uma carta da MESMA COR ou da MESMA QUANTIDADE da mesa. Sem carta que sirva,
//   compra 1; se a comprada servir, pode jogá-la (ou passar).
// - MAIS 1 / MENOS 1: mesma cor com a quantidade vizinha vale uma estrela.
// - "Atenção!" (uma por cor, serve sempre): todos respondem uma pergunta de 5 s sobre a mesa;
//   quem acerta descarta 1 carta. Depois, quem jogou escolhe a nova cor.
// - Ficou com 1 carta: tocar na campainha em até 3 s; senão compra 1.
// - Vence a rodada quem zerar a mão (coroa). Partida de 1, 3 ou 5 rodadas; empate em coroas
//   desempata nas estrelas; empate de novo, mais de um vencedor.

import { nextRandom, shuffle } from '../../../engine/rng';
import { difficultyInfo } from '../../ids';
import { baralhoBotPlan } from './bot';
import { MiniRuleError, type MiniGame, type MiniOptions, type MiniSetup, type Result } from '../../types';
import { BCOLORS, type BEvent, type BMove, type BPlayer, type BState, type BView, type Card, type Choice, type Phase, type Question } from './types';

export const HAND_SIZE = 5;
export const BELL_MS = 3000;
export const ANSWER_MS = 5000;
export const SPREAD_MS = 2000;
export const RESULT_MS = 2500;
export const ROUND_MS = 3500;

/** Baralho: 4 cores × quantidades 1 a `maxN`, duas de cada, mais uma "Atenção!" por cor. */
export function makeDeck(maxN: number): Card[] {
  const cards: Card[] = [];
  let id = 1;
  for (const color of BCOLORS) {
    for (let n = 1; n <= maxN; n++) for (let k = 0; k < 2; k++) cards.push({ id: id++, color, n });
    cards.push({ id: id++, color, n: 0 });
  }
  return cards;
}

const top = (s: BState): Card => s.discard[s.discard.length - 1];
const active = (s: BState): BPlayer[] => s.players.filter((p) => !p.out);
const byId = (s: BState, id: string): BPlayer | undefined => s.players.find((p) => p.id === id);

/** A carta combina com a mesa? ("Atenção!" serve sempre.) */
export function canPlay(s: Pick<BState, 'discard' | 'color'>, card: Card): boolean {
  if (card.n === 0) return true;
  const t = s.discard[s.discard.length - 1];
  return card.color === s.color || (!!t && t.n !== 0 && card.n === t.n);
}

/** Mesma cor da carta da mesa e um a mais ou um a menos: estrela. */
export function isStar(tableCard: Card | undefined, card: Card): boolean {
  return !!tableCard && card.n !== 0 && tableCard.n !== 0 && card.color === tableCard.color && Math.abs(card.n - tableCard.n) === 1;
}

function rand(s: BState): number {
  const [v, seed] = nextRandom(s.seed);
  s.seed = seed;
  return v;
}

function setPhase(s: BState, phase: Phase): void {
  s.phase = phase;
  s.step++;
}

function nextActive(s: BState, from: number): number {
  for (let k = 1; k <= s.players.length; k++) {
    const i = (from + k) % s.players.length;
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

function drawOne(s: BState, p: BPlayer, events: BEvent[], reason: 'turn' | 'bell'): Card | null {
  refill(s, events);
  const card = s.pile.pop();
  if (!card) return null;
  p.hand.push(card);
  sortHand(p);
  events.push({ type: 'drew', player: p.id, card, reason });
  return card;
}

/** Mão arrumada por cor e quantidade (fica mais fácil achar a carta). */
function sortHand(p: BPlayer): void {
  p.hand.sort((a, b) => BCOLORS.indexOf(a.color) - BCOLORS.indexOf(b.color) || a.n - b.n);
}

function deal(s: BState): void {
  [s.pile, s.seed] = shuffle(makeDeck(s.maxN), s.seed);
  s.discard = [];
  for (const p of s.players) p.hand = [];
  for (let k = 0; k < HAND_SIZE; k++) for (const p of active(s)) p.hand.push(s.pile.pop()!);
  for (const p of s.players) sortHand(p);
  // A mesa começa com uma carta de bichinhos (uma "Atenção!" volta para baixo do monte).
  let first = s.pile.pop()!;
  while (first.n === 0) {
    s.pile.unshift(first);
    first = s.pile.pop()!;
  }
  s.discard.push(first);
  s.color = first.color;
  s.current = s.players[s.starter]?.out ? nextActive(s, s.starter) : s.starter;
  setPhase(s, { kind: 'play' });
}

function nextTurn(s: BState, events: BEvent[]): void {
  if (finishIfAlone(s, events)) return;
  s.current = nextActive(s, s.current);
  setPhase(s, { kind: 'play' });
}

/** Depois da jogada (e da escolha de cor): com 1 carta, a campainha; senão, a vez passa. */
function afterPlay(s: BState, p: BPlayer, now: number, events: BEvent[]): void {
  if (p.hand.length === 1) setPhase(s, { kind: 'bell', until: now + BELL_MS });
  else nextTurn(s, events);
}

function roundWon(s: BState, winners: string[], now: number, events: BEvent[]): void {
  for (const id of winners) byId(s, id)!.crowns++;
  events.push({ type: 'roundWon', winners, round: s.round });
  setPhase(s, { kind: 'roundOver', winners, until: now + ROUND_MS });
}

/** Fim da partida: mais coroas; empate, mais estrelas; empate de novo, todos esses vencem. */
function finish(s: BState, events: BEvent[]): void {
  const alive = active(s);
  const best = Math.max(...alive.map((p) => p.crowns));
  let tied = alive.filter((p) => p.crowns === best);
  const stars = Math.max(...tied.map((p) => p.stars));
  tied = tied.filter((p) => p.stars === stars);
  const winners = tied.map((p) => p.id);
  events.push({ type: 'gameOver', winners });
  setPhase(s, { kind: 'over', winners });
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

function options<T>(answer: T, pool: T[], count: number, s: BState): T[] {
  const others = pool.filter((x) => x !== answer);
  let picked: T[];
  [picked, s.seed] = shuffle(others, s.seed);
  const opts = [answer, ...picked.slice(0, count - 1)];
  return opts.sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : 0));
}

/** Escolhe a pergunta da "Atenção!" entre as que têm uma resposta só. */
function makeQuestion(s: BState): Question {
  const numbers = s.discard.filter((c) => c.n !== 0);
  const shown = numbers[numbers.length - 1];
  const candidates: Question[] = [];
  if (shown) {
    const pool = Array.from({ length: s.maxN }, (_, i) => i + 1);
    candidates.push({ kind: 'count', shown, options: options(shown.n, pool, 3, s), answer: shown.n });
  }
  const spread = numbers.slice(-8);
  if (spread.length >= 3) {
    const tally = BCOLORS.map((c) => spread.filter((x) => x.color === c).length);
    const most = Math.max(...tally);
    if (tally.filter((t) => t === most).length === 1) candidates.push({ kind: 'color', spread, options: [...BCOLORS], answer: BCOLORS[tally.indexOf(most)] });
  }
  const alive = active(s);
  const fewest = Math.min(...alive.map((p) => p.hand.length));
  const least = alive.filter((p) => p.hand.length === fewest);
  if (alive.length >= 2 && least.length === 1) candidates.push({ kind: 'fewest', options: alive.map((p) => p.id), answer: least[0].id });
  return candidates[Math.floor(rand(s) * candidates.length)];
}

function startAttention(s: BState, by: string, now: number, events: BEvent[]): void {
  const q = makeQuestion(s);
  const showUntil = now + (q.kind === 'color' ? SPREAD_MS : 0);
  setPhase(s, { kind: 'attention', by, q, showUntil, until: showUntil + ANSWER_MS, answers: {} });
  events.push({ type: 'attention', by, kind: q.kind });
}

/** Acaba a pergunta: quem acertou descarta a carta de mais bichinhos (vai para baixo da mesa). */
function resolveAttention(s: BState, now: number, events: BEvent[]): void {
  if (s.phase.kind !== 'attention') return;
  const { by, q, answers } = s.phase;
  const correct = active(s)
    .filter((p) => answers[p.id] !== undefined && answers[p.id] === q.answer)
    .map((p) => p.id);
  const discarded: Record<string, number> = {};
  for (const id of correct) {
    const p = byId(s, id)!;
    if (!p.hand.length) continue;
    const pick = p.hand.reduce((best, c, i) => (c.n > p.hand[best].n ? i : best), 0);
    const [card] = p.hand.splice(pick, 1);
    s.discard.unshift(card);
    discarded[id] = card.id;
  }
  events.push({ type: 'attentionResult', correct, discarded });
  const emptied = active(s).filter((p) => p.hand.length === 0).map((p) => p.id);
  if (emptied.length) return roundWon(s, emptied, now, events);
  setPhase(s, { kind: 'attentionResult', by, q, correct, answers, until: now + RESULT_MS });
}

function tick(s: BState, now: number, events: BEvent[]): void {
  const ph = s.phase;
  if (!('until' in ph) || now < ph.until) return;
  switch (ph.kind) {
    case 'bell': {
      const p = s.players[s.current];
      drawOne(s, p, events, 'bell');
      return nextTurn(s, events);
    }
    case 'attention':
      return resolveAttention(s, now, events);
    case 'attentionResult': {
      const by = byId(s, ph.by);
      if (!by || by.out) return nextTurn(s, events);
      return setPhase(s, { kind: 'chooseColor', by: ph.by });
    }
    case 'roundOver':
      if (s.round >= s.rounds) return finish(s, events);
      s.round++;
      s.starter = nextActive(s, s.starter);
      deal(s);
      events.push({ type: 'dealt', round: s.round });
      return;
  }
}

function play(s: BState, p: BPlayer, cardId: number, now: number, events: BEvent[]): void {
  const i = p.hand.findIndex((c) => c.id === cardId);
  if (i < 0) throw new MiniRuleError('Essa carta não está na sua mão.');
  const card = p.hand[i];
  if (!canPlay(s, card)) throw new MiniRuleError('Essa carta não combina com a mesa.');
  const star = isStar(top(s), card);
  p.hand.splice(i, 1);
  s.discard.push(card);
  s.color = card.color;
  if (star) p.stars++;
  events.push({ type: 'played', player: p.id, card, star });
  if (!p.hand.length) return roundWon(s, [p.id], now, events);
  if (card.n === 0) return startAttention(s, p.id, now, events);
  afterPlay(s, p, now, events);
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
      if (p.hand.some((c) => canPlay(s, c))) throw new MiniRuleError('Você tem uma carta que serve.');
      const card = drawOne(s, p, events, 'turn');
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
      nextTurn(s, events);
      break;
    case 'answer': {
      if (ph.kind !== 'attention' || now >= ph.until) throw new MiniRuleError('Agora não tem pergunta.');
      if (ph.answers[p.id] !== undefined) throw new MiniRuleError('Você já respondeu.');
      if (!(ph.q.options as Choice[]).includes(move.choice)) throw new MiniRuleError('Essa resposta não existe.');
      ph.answers[p.id] = move.choice;
      // Todos responderam: não precisa esperar o tempo acabar.
      if (active(s).every((x) => ph.answers[x.id] !== undefined)) resolveAttention(s, now, events);
      break;
    }
    case 'color':
      if (ph.kind !== 'chooseColor' || ph.by !== p.id) throw new MiniRuleError('Agora não é hora de escolher a cor.');
      if (!BCOLORS.includes(move.color)) throw new MiniRuleError('Essa cor não existe.');
      s.color = move.color;
      events.push({ type: 'colorChosen', player: p.id, color: move.color });
      afterPlay(s, p, now, events);
      break;
  }
  return { state: s, events };
}

function create(players: MiniSetup[], opts: MiniOptions, seed: number): Result<BState, BEvent> {
  if (players.length < 2 || players.length > 4) throw new MiniRuleError('São 2 a 4 jogadores.');
  const s: BState = {
    v: 1,
    game: 'baralho',
    difficulty: opts.difficulty,
    maxN: difficultyInfo(opts.difficulty).max,
    rounds: [1, 3, 5].includes(opts.rounds) ? opts.rounds : 1,
    round: 1,
    players: players.map((p) => ({ ...p, hand: [], crowns: 0, stars: 0 })),
    current: 0,
    starter: 0,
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

function remove(s0: BState, pid: string, now: number): Result<BState, BEvent> {
  const s = structuredClone(s0);
  const events: BEvent[] = [];
  const p = byId(s, pid);
  if (!p || p.out || s.phase.kind === 'over') return { state: s, events };
  p.out = true;
  s.pile.unshift(...p.hand);
  p.hand = [];
  events.push({ type: 'left', player: pid });
  if (finishIfAlone(s, events)) return { state: s, events };
  const ph = s.phase;
  const wasCurrent = s.players[s.current]?.id === pid;
  if (ph.kind === 'attention') {
    delete ph.answers[pid];
    if (active(s).every((x) => ph.answers[x.id] !== undefined)) resolveAttention(s, now, events);
  } else if (ph.kind === 'chooseColor' && ph.by === pid) nextTurn(s, events);
  else if (wasCurrent && (ph.kind === 'play' || ph.kind === 'drawn' || ph.kind === 'bell')) nextTurn(s, events);
  return { state: s, events };
}

function view(s: BState, pid: string | null, now: number): BView {
  const { pile, seed: _seed, phase, players, ...rest } = s;
  const vp: BView['phase'] = structuredClone(phase);
  if ('until' in vp) vp.msLeft = Math.max(0, vp.until - now);
  if (vp.kind === 'attention') {
    vp.showLeft = Math.max(0, vp.showUntil - now);
    delete vp.q.answer;
    // Dos outros, só se já responderam (não o quê).
    vp.answers = Object.fromEntries(Object.entries(vp.answers).map(([id, c]) => [id, id === pid ? c : '?']));
  }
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
  viewEvents: (events, pid) => events.map((e) => (e.type === 'drew' && e.player !== pid ? { ...e, card: undefined } : e)),
  bot: (s, pid, rnd, now) => baralhoBotPlan(s, pid, rnd, now),
  setBot: (s, pid, bot) => ({ ...s, players: s.players.map((p) => (p.id === pid ? { ...p, bot } : p)) }),
  remove,
  over: (s) => s.phase.kind === 'over',
  scores: (s) => Object.fromEntries(s.players.map((p) => [p.id, p.crowns])),
  winners: (s) => (s.phase.kind === 'over' ? s.phase.winners : []),
};
