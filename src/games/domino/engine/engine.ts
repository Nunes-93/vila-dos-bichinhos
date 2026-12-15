// Dominó da Vila: o dominó de sempre, com as regras clássicas. Motor puro e determinístico
// por semente (estado + jogada -> estado + eventos), sem DOM.
//
// - Baralho de peças: todas as duplas de 0 até o maior número (0|0, 0|1 ... 6|6). "Primeiros
//   passos" vai até 4 (15 peças); os outros níveis vão até 6 (28 peças).
// - Na vez: jogar uma peça que case com uma das duas pontas da mesa. Sem peça que case,
//   compra do monte até achar uma; monte vazio e nada para jogar, passa a vez.
// - A rodada acaba quando alguém joga a última peça ("bateu") ou quando todos passam em
//   seguida (mesa travada) — aí vence quem tem menos pontos na mão.
// - Cada rodada vencida é uma coroa; no fim das rodadas, vence quem tem mais coroas.

import { shuffle } from '../../../engine/rng';
import type { Difficulty } from '../../ids';
import { MiniRuleError, type MiniGame, type MiniOptions, type MiniSetup, type Result } from '../../types';
import { dominoBotPlan } from './bot';
import type { DEvent, DMove, DPlayer, DState, DView, NaMesa, Peca, Phase, Ponta } from './types';

/** Maior número das peças em cada nível (4 = 15 peças, 6 = 28 peças). */
export const MAX_N: Record<Difficulty, number> = { passos: 4, contador: 6, olho: 6 };
/** Festa do fim da rodada antes de dar as peças de novo. */
export const ROUND_MS = 2800;

/** Quantas peças cada um recebe. Nunca pode acabar com o monte: sobram pelo menos 3. */
export function handSize(maxN: number, players: number): number {
  const total = ((maxN + 1) * (maxN + 2)) / 2;
  const cheia = maxN <= 4 ? (players <= 2 ? 5 : 4) : players <= 2 ? 7 : players === 3 ? 6 : 5;
  return Math.max(2, Math.min(cheia, Math.floor((total - 3) / players)));
}

/** O baralho de peças completo: 0|0, 0|1, ..., maxN|maxN. */
export function fullSet(maxN: number): Peca[] {
  const pecas: Peca[] = [];
  let id = 1;
  for (let a = 0; a <= maxN; a++) for (let b = a; b <= maxN; b++) pecas.push({ id: id++, a, b });
  return pecas;
}

/** Pontos de uma mão (a soma das bolinhas): é o desempate quando a mesa trava. */
export const pontos = (hand: Peca[]): number => hand.reduce((n, p) => n + p.a + p.b, 0);

const active = (s: DState): DPlayer[] => s.players.filter((p) => !p.out);
const byId = (s: DState, id: string): DPlayer | undefined => s.players.find((p) => p.id === id);
const vazia = (s: DState): boolean => s.mesa.length === 0;

/** A peça casa com aquela ponta? (Mesa vazia: qualquer peça serve, em qualquer ponta.) */
export function encaixa(s: Pick<DState, 'mesa' | 'esq' | 'dir'>, peca: Peca, ponta: Ponta): boolean {
  if (!s.mesa.length) return true;
  const n = ponta === 'esq' ? s.esq : s.dir;
  return peca.a === n || peca.b === n;
}

/** A peça serve em alguma ponta? */
export const serve = (s: Pick<DState, 'mesa' | 'esq' | 'dir'>, peca: Peca): boolean => encaixa(s, peca, 'esq') || encaixa(s, peca, 'dir');

/** Tem alguma peça na mão que dá para jogar? */
export const temJogada = (s: DState, p: DPlayer): boolean => p.hand.some((peca) => serve(s, peca));

/** Mesa travada: todo mundo que ainda joga já passou desde a última peça. */
const travada = (s: DState): boolean => {
  const vivos = active(s);
  return vivos.length > 0 && vivos.every((p) => s.passed.includes(p.id));
};

function setPhase(s: DState, phase: Phase): void {
  s.phase = phase;
  s.step++;
}

/** Próximo que ainda joga, na ordem da mesa. */
function nextActive(s: DState, from: number): number {
  const n = s.players.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (!s.players[i].out) return i;
  }
  return from;
}

/** Dá as peças da rodada e sorteia de novo o monte. */
function deal(s: DState): void {
  const mao = handSize(s.maxN, active(s).length);
  let pecas: Peca[];
  [pecas, s.seed] = shuffle(fullSet(s.maxN), s.seed);
  for (const p of s.players) p.hand = [];
  for (let k = 0; k < mao; k++) for (const p of active(s)) p.hand.push(pecas.pop()!);
  s.monte = pecas;
  s.mesa = [];
  s.esq = -1;
  s.dir = -1;
  s.passed = [];
  s.current = s.starter;
  setPhase(s, { kind: 'play' });
}

/** Fim da partida: mais coroas; empate, todos esses vencem. */
function finish(s: DState, events: DEvent[]): void {
  const alive = active(s);
  const best = Math.max(...alive.map((p) => p.crowns));
  const winners = alive.filter((p) => p.crowns === best).map((p) => p.id);
  events.push({ type: 'gameOver', winners });
  setPhase(s, { kind: 'over', winners });
}

/** Sobrou um só jogando: ele vence a partida. */
function finishIfAlone(s: DState, events: DEvent[]): boolean {
  if (s.phase.kind === 'over' || active(s).length > 1) return false;
  finish(s, events);
  return true;
}

function roundWon(s: DState, winners: string[], bateu: boolean, now: number, events: DEvent[]): void {
  for (const id of winners) {
    const p = byId(s, id);
    if (p) p.crowns++;
  }
  events.push({ type: 'roundWon', winners, round: s.round, bateu });
  setPhase(s, { kind: 'roundOver', winners, until: now + ROUND_MS, bateu });
}

/** Mesa travada: vence quem tem menos pontos na mão (empate: todos esses). */
function travou(s: DState, now: number, events: DEvent[]): void {
  const alive = active(s);
  const menos = Math.min(...alive.map((p) => pontos(p.hand)));
  roundWon(s, alive.filter((p) => pontos(p.hand) === menos).map((p) => p.id), false, now, events);
}

/** A vez do próximo (pulando quem saiu). */
function nextTurn(s: DState, events: DEvent[]): void {
  if (finishIfAlone(s, events)) return;
  s.current = nextActive(s, s.current);
  setPhase(s, { kind: 'play' });
}

function play(s: DState, p: DPlayer, pecaId: number, ponta: Ponta, now: number, events: DEvent[]): void {
  const i = p.hand.findIndex((x) => x.id === pecaId);
  if (i < 0) throw new MiniRuleError('Essa peça não está na sua mão.');
  const peca = p.hand[i];
  if (!encaixa(s, peca, ponta)) throw new MiniRuleError('Essa peça não casa com essa ponta.');
  p.hand.splice(i, 1);
  s.passed = [];
  const dupla = peca.a === peca.b;
  if (vazia(s)) {
    const naMesa: NaMesa = { ...peca, dupla };
    s.mesa.push(naMesa);
    s.esq = peca.a;
    s.dir = peca.b;
    events.push({ type: 'played', player: p.id, peca: naMesa, ponta });
  } else if (ponta === 'esq') {
    // O lado que casa fica encostado na mesa; o outro vira a ponta nova.
    const casa = peca.b === s.esq ? peca.b : peca.a;
    const sobra = peca.b === s.esq ? peca.a : peca.b;
    const naMesa: NaMesa = { id: peca.id, a: sobra, b: casa, dupla };
    s.mesa.unshift(naMesa);
    s.esq = sobra;
    events.push({ type: 'played', player: p.id, peca: naMesa, ponta });
  } else {
    const casa = peca.a === s.dir ? peca.a : peca.b;
    const sobra = peca.a === s.dir ? peca.b : peca.a;
    const naMesa: NaMesa = { id: peca.id, a: casa, b: sobra, dupla };
    s.mesa.push(naMesa);
    s.dir = sobra;
    events.push({ type: 'played', player: p.id, peca: naMesa, ponta });
  }
  if (!p.hand.length) return roundWon(s, [p.id], true, now, events);
  nextTurn(s, events);
}

/** Compra uma peça do monte (só vale quando não dá para jogar nenhuma). */
function draw(s: DState, p: DPlayer, events: DEvent[]): void {
  if (temJogada(s, p)) throw new MiniRuleError('Você ainda tem peça para jogar.');
  if (!s.monte.length) throw new MiniRuleError('O monte acabou.');
  const peca = s.monte.pop()!;
  p.hand.push(peca);
  events.push({ type: 'drew', player: p.id, count: 1, pecas: [peca] });
  s.step++; // a mão mudou: o computador pensa de novo
}

function pass(s: DState, p: DPlayer, now: number, events: DEvent[]): void {
  if (temJogada(s, p)) throw new MiniRuleError('Você tem peça para jogar.');
  if (s.monte.length) throw new MiniRuleError('Ainda dá para comprar do monte.');
  events.push({ type: 'passed', player: p.id });
  if (!s.passed.includes(p.id)) s.passed.push(p.id);
  // Todo mundo que ainda joga passou: a mesa travou.
  if (travada(s)) return travou(s, now, events);
  nextTurn(s, events);
}

function tick(s: DState, now: number, events: DEvent[]): void {
  const ph = s.phase;
  if (ph.kind !== 'roundOver' || now < ph.until) return;
  if (s.round >= s.rounds) return finish(s, events);
  s.round++;
  s.starter = nextActive(s, s.starter);
  deal(s);
  events.push({ type: 'dealt', round: s.round });
}

function reduce(s0: DState, pid: string | null, move: DMove, now: number): Result<DState, DEvent> {
  const s = structuredClone(s0);
  const events: DEvent[] = [];
  if (move.type === 'tick') {
    tick(s, now, events);
    return { state: s, events };
  }
  const p = pid ? byId(s, pid) : undefined;
  if (!p || p.out) throw new MiniRuleError('Quem é você?');
  if (s.phase.kind !== 'play') throw new MiniRuleError('Agora não dá para jogar.');
  if (s.players[s.current]?.id !== p.id) throw new MiniRuleError('Agora não é a sua vez.');
  switch (move.type) {
    case 'play':
      play(s, p, move.peca, move.ponta, now, events);
      break;
    case 'draw':
      draw(s, p, events);
      break;
    case 'pass':
      pass(s, p, now, events);
      break;
  }
  return { state: s, events };
}

function create(players: MiniSetup[], opts: MiniOptions, seed: number): Result<DState, DEvent> {
  if (players.length < 2 || players.length > 4) throw new MiniRuleError('São 2 a 4 jogadores.');
  const s: DState = {
    v: 1,
    game: 'domino',
    difficulty: opts.difficulty,
    maxN: MAX_N[opts.difficulty] ?? MAX_N.passos,
    rounds: [1, 3, 5].includes(opts.rounds) ? opts.rounds : 1,
    round: 1,
    players: players.map((p) => ({ ...p, hand: [], crowns: 0 })),
    current: 0,
    monte: [],
    mesa: [],
    esq: -1,
    dir: -1,
    starter: opts.first ?? 0,
    passed: [],
    phase: { kind: 'play' },
    step: 0,
    seed: seed >>> 0,
  };
  deal(s);
  return { state: s, events: [{ type: 'dealt', round: 1 }] };
}

function remove(s0: DState, pid: string, now: number): Result<DState, DEvent> {
  const s = structuredClone(s0);
  const events: DEvent[] = [];
  const p = byId(s, pid);
  if (!p || p.out || s.phase.kind === 'over') return { state: s, events };
  const wasCurrent = s.players[s.current]?.id === pid;
  p.out = true;
  // As peças dele voltam para o monte: a rodada continua para os outros.
  s.monte.unshift(...p.hand);
  p.hand = [];
  events.push({ type: 'left', player: pid });
  // Quem saiu também sai da conta de quem passou (os outros continuam valendo). E, se as peças
  // dele encheram o monte de novo, ninguém mais está travado: dá para comprar.
  s.passed = s.monte.length ? [] : s.passed.filter((id) => id !== pid);
  if (finishIfAlone(s, events)) return { state: s, events };
  if (s.phase.kind === 'play') {
    // Era o último que faltava jogar: com um a menos, a mesa já travou.
    if (travada(s)) travou(s, now, events);
    else if (wasCurrent) nextTurn(s, events);
  }
  return { state: s, events };
}

function view(s: DState, pid: string | null, now: number): DView {
  const { monte, seed: _seed, phase, players, ...rest } = s;
  const vp: DView['phase'] = structuredClone(phase);
  if ('until' in vp) vp.msLeft = Math.max(0, vp.until - now);
  return {
    ...structuredClone(rest),
    me: pid,
    monteCount: monte.length,
    players: players.map((p) => ({ ...structuredClone(p), hand: p.id === pid ? structuredClone(p.hand) : [], count: p.hand.length })),
    phase: vp,
  };
}

export const domino: MiniGame<DState, DMove, DEvent, DView> = {
  id: 'domino',
  create,
  reduce,
  tick: { type: 'tick' },
  nextDeadline: (s) => ('until' in s.phase ? s.phase.until : null),
  view,
  viewEvents: (events, pid) => events.map((e) => (e.type === 'drew' && e.player !== pid ? { ...e, pecas: undefined } : e)),
  bot: (s, pid, rnd, now) => dominoBotPlan(s, pid, rnd, now),
  setBot: (s, pid, bot) => ({ ...s, players: s.players.map((p) => (p.id === pid ? { ...p, bot } : p)) }),
  remove,
  over: (s) => s.phase.kind === 'over',
  scores: (s) => Object.fromEntries(s.players.map((p) => [p.id, p.crowns])),
  winners: (s) => (s.phase.kind === 'over' ? s.phase.winners : []),
};
