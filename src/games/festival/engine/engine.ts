// Festival dos Números: motor puro e determinístico por semente.
//
// 8 rodadas, cada uma um minijogo sorteado (4 de competir e 4 de cooperar, sem repetir o mesmo
// em seguida). Todos jogam ao mesmo tempo. Competir: acerto = estrela, o primeiro a acertar ganha
// a estrela dourada (vale 2). Cooperar: se o time consegue, todos ganham estrela. Errar nunca
// tira nada: a tela mostra o certo e segue. Vence quem somar mais pontos (empate: todos esses).

import { nextRandom, shuffle } from '../../../engine/rng';
import { difficultyInfo } from '../../ids';
import { MiniRuleError, type MiniGame, type MiniOptions, type MiniSetup, type Result } from '../../types';
import { festivalBotPlan } from './bot';
import { COMPETE, COOPERATE, type FEvent, type FMove, type FPlayer, type FState, type FView, type Game, type Kind, type Phase } from './types';

export const ROUNDS = 8;
export const INTRO_MS = 2500;
export const REVEAL_MS = 3200;
export const PLAY_MS: Record<Kind, number> = { feira: 25000, aguia: 10000, mais: 15000, bingo: 0, trem: 30000, foguete: 25000, cesta: 35000 };
export const DRAW_MS = 6000;
export const DRAWS = 4;
export const EQUAL = '=';

const active = (s: FState): FPlayer[] => s.players.filter((p) => !p.out);
const byId = (s: FState, id: string) => s.players.find((p) => p.id === id);

function rand(s: FState): number {
  const [v, seed] = nextRandom(s.seed);
  s.seed = seed;
  return v;
}
const int = (s: FState, a: number, b: number) => a + Math.floor(rand(s) * (b - a + 1));
function mix<T>(s: FState, items: T[]): T[] {
  let out: T[];
  [out, s.seed] = shuffle(items, s.seed);
  return out;
}

function setPhase(s: FState, phase: Phase): void {
  s.phase = phase;
  s.step++;
}

/** Pontos: estrela vale 1, dourada vale 2 (é uma estrela a mais). */
export const points = (p: FPlayer) => p.stars + p.golds;

/** 4 minijogos de competir e 4 de cooperar, embaralhados, sem o mesmo duas vezes seguidas. */
function makeOrder(s: FState): Kind[] {
  const coop = mix(s, COOPERATE);
  const pool = [...mix(s, COMPETE), ...coop, coop[0]];
  for (let tries = 0; tries < 50; tries++) {
    const order = mix(s, pool);
    if (order.every((k, i) => i === 0 || k !== order[i - 1])) return order;
  }
  return pool;
}

/** Três opções com a certa no meio das outras (sem passar de 1..max). */
function numberOptions(s: FState, answer: number, max: number): number[] {
  const near = mix(s, [answer - 2, answer - 1, answer + 1, answer + 2].filter((n) => n >= 1 && n <= Math.max(max, answer + 2)));
  return [answer, ...near.slice(0, 2)].sort((a, b) => a - b);
}

function startGame(s: FState, kind: Kind, now: number): Game {
  const max = s.maxN;
  const ids = active(s).map((p) => p.id);
  const low = max <= 5 ? 1 : 3;
  switch (kind) {
    case 'feira':
      return { kind, target: int(s, Math.max(2, low), max), answers: {} };
    case 'aguia': {
      const count = int(s, Math.max(2, low), max);
      const show = s.difficulty === 'passos' ? 2000 : s.difficulty === 'contador' ? 1600 : 1200;
      return { kind, count, showUntil: now + show, options: numberOptions(s, count, max), answers: {} };
    }
    case 'mais': {
      const plates: Record<string, number> = {};
      for (const id of ids) plates[id] = int(s, 1, max);
      // Às vezes os dois maiores ficam iguais: aí a resposta é "iguais".
      const sorted = [...ids].sort((a, b) => plates[b] - plates[a]);
      if (rand(s) < 0.25 && sorted.length >= 2) plates[sorted[1]] = plates[sorted[0]];
      const best = Math.max(...ids.map((id) => plates[id]));
      const top = ids.filter((id) => plates[id] === best);
      return { kind, plates, answer: top.length > 1 ? EQUAL : top[0], answers: {} };
    }
    case 'bingo': {
      const size = max <= 5 ? 4 : 6;
      const all = Array.from({ length: max }, (_, i) => i + 1);
      const cards: Record<string, number[]> = {};
      for (const id of ids) cards[id] = mix(s, all).slice(0, size).sort((a, b) => a - b);
      const union = [...new Set(Object.values(cards).flat())];
      const draws = mix(s, union).slice(0, DRAWS);
      return { kind, cards, draws, draw: 0, drawUntil: now + DRAW_MS, marks: Object.fromEntries(ids.map((id) => [id, []])), marked: {} };
    }
    case 'trem': {
      const total = max <= 5 ? 4 : 6;
      const order = mix(s, ids);
      const owner: Record<number, string> = {};
      for (let n = 1; n <= total; n++) owner[n] = order[(n - 1) % order.length];
      return { kind, total, owner, next: 1 };
    }
    case 'foguete': {
      const from = max <= 5 ? 5 : 9;
      const start = int(s, 0, ids.length - 1);
      const owner: Record<number, string> = {};
      for (let n = from, k = 0; n >= 1; n--, k++) owner[n] = ids[(start + k) % ids.length];
      return { kind, from, owner, current: from };
    }
    case 'cesta': {
      const target = s.difficulty === 'passos' ? int(s, 6, 9) : s.difficulty === 'contador' ? int(s, 10, 14) : int(s, 8, 12);
      const share = Math.ceil(target / ids.length) + 1;
      return { kind, target, stock: Object.fromEntries(ids.map((id) => [id, share])), put: Object.fromEntries(ids.map((id) => [id, 0])) };
    }
  }
}

function playUntil(game: Game, now: number): number {
  if (game.kind === 'aguia') return game.showUntil + PLAY_MS.aguia;
  if (game.kind === 'bingo') return game.drawUntil + (DRAWS - 1) * DRAW_MS;
  return now + PLAY_MS[game.kind];
}

function startRound(s: FState, now: number, events: FEvent[]): void {
  const kind = s.order[s.round - 1];
  setPhase(s, { kind: 'intro', game: kind, until: now + INTRO_MS });
  events.push({ type: 'round', round: s.round, game: kind });
}

/** Estrela para quem acertou (a dourada só para o primeiro da rodada/pergunta). */
function award(s: FState, pid: string, gold: boolean, events: FEvent[]): void {
  const p = byId(s, pid)!;
  p.stars++;
  if (gold) p.golds++;
  events.push({ type: 'right', player: pid, gold });
}

/** Acaba a rodada: resultado por alguns segundos. */
function reveal(s: FState, game: Game, now: number, events: FEvent[], success?: boolean): void {
  let stars: string[] = [];
  let gold: string | null = null;
  if (game.kind === 'feira' || game.kind === 'aguia' || game.kind === 'mais') {
    const right = game.kind === 'feira' ? game.target : game.kind === 'aguia' ? game.count : game.answer;
    const ok = Object.entries(game.answers).filter(([, a]) => a.choice === right).sort((a, b) => a[1].at - b[1].at);
    stars = ok.map(([id]) => id);
    gold = stars[0] ?? null;
  } else if (game.kind === 'bingo') {
    stars = Object.entries(game.marks).filter(([, m]) => m.length).map(([id]) => id);
  } else if (success) {
    stars = active(s).map((p) => p.id);
    for (const id of stars) award(s, id, false, events);
  }
  events.push({ type: 'reveal', stars, gold, success });
  setPhase(s, { kind: 'reveal', game, stars, gold, success, until: now + REVEAL_MS });
}

function finish(s: FState, events: FEvent[]): void {
  const alive = active(s);
  const best = Math.max(...alive.map(points));
  const winners = alive.filter((p) => points(p) === best).map((p) => p.id);
  events.push({ type: 'gameOver', winners });
  setPhase(s, { kind: 'over', winners });
}

/** Todos os que estão jogando já responderam? */
const allAnswered = (s: FState, answers: Record<string, unknown>) => active(s).every((p) => answers[p.id] !== undefined);

function tick(s: FState, now: number, events: FEvent[]): void {
  const ph = s.phase;
  if (ph.kind === 'over') return;
  if (ph.kind === 'play' && ph.game.kind === 'bingo' && now >= ph.game.drawUntil && ph.game.draw < ph.game.draws.length - 1) {
    // Bingo: próxima quantidade.
    ph.game.draw++;
    ph.game.drawUntil = now + DRAW_MS;
    ph.game.marked = {};
    s.step++;
    return;
  }
  if (now < ph.until) return;
  switch (ph.kind) {
    case 'intro': {
      const game = startGame(s, ph.game, now);
      return setPhase(s, { kind: 'play', game, until: playUntil(game, now) });
    }
    case 'play':
      return reveal(s, ph.game, now, events, ph.game.kind === 'trem' || ph.game.kind === 'foguete' || ph.game.kind === 'cesta' ? false : undefined);
    case 'reveal':
      if (s.round >= s.rounds || active(s).length < 2) return finish(s, events);
      s.round++;
      return startRound(s, now, events);
  }
}

function play(s: FState, p: FPlayer, move: FMove, now: number, events: FEvent[]): void {
  const ph = s.phase;
  if (ph.kind !== 'play' || now >= ph.until) throw new MiniRuleError('Agora não é hora de jogar.');
  const g = ph.game;
  const firstRight = (answers: Record<string, { choice: number | string }>, right: number | string) =>
    !Object.entries(answers).some(([id, a]) => id !== p.id && a.choice === right);
  switch (move.type) {
    case 'deliver': {
      if (g.kind !== 'feira') break;
      if (g.answers[p.id]) throw new MiniRuleError('Você já entregou.');
      const count = Math.max(0, Math.round(move.count));
      g.answers[p.id] = { choice: count, at: now };
      events.push({ type: 'answered', player: p.id });
      if (count === g.target) award(s, p.id, firstRight(g.answers, g.target), events);
      else events.push({ type: 'miss', player: p.id, right: g.target });
      if (allAnswered(s, g.answers)) reveal(s, g, now, events);
      return;
    }
    case 'answer': {
      if (g.kind !== 'aguia' && g.kind !== 'mais') break;
      if (g.answers[p.id]) throw new MiniRuleError('Você já respondeu.');
      if (g.kind === 'aguia' && now < g.showUntil) throw new MiniRuleError('Espere os passarinhos passarem.');
      const options: (number | string)[] = g.kind === 'aguia' ? g.options : [...Object.keys(g.plates), EQUAL];
      if (!options.includes(move.choice)) throw new MiniRuleError('Essa resposta não existe.');
      g.answers[p.id] = { choice: move.choice, at: now };
      events.push({ type: 'answered', player: p.id });
      const right = g.kind === 'aguia' ? g.count : g.answer;
      if (move.choice === right) award(s, p.id, firstRight(g.answers, right), events);
      else events.push({ type: 'miss', player: p.id, right });
      if (allAnswered(s, g.answers)) reveal(s, g, now, events);
      return;
    }
    case 'mark': {
      if (g.kind !== 'bingo') break;
      if (!g.cards[p.id]?.includes(move.n)) throw new MiniRuleError('Esse número não está na sua cartela.');
      if (g.marked[p.id] !== undefined) throw new MiniRuleError('Você já marcou agora.');
      const right = g.draws[g.draw];
      g.marked[p.id] = move.n;
      if (move.n === right) {
        g.marks[p.id].push(move.n);
        const first = !Object.entries(g.marked).some(([id, n]) => id !== p.id && n === right);
        award(s, p.id, first, events);
      } else events.push({ type: 'miss', player: p.id, right });
      return;
    }
    case 'wagon': {
      if (g.kind !== 'trem') break;
      if (g.owner[move.n] !== p.id) throw new MiniRuleError('Esse vagão não é seu.');
      if (move.n !== g.next) {
        events.push({ type: 'miss', player: p.id, right: g.next });
        return;
      }
      g.next++;
      s.step++;
      events.push({ type: 'progress', player: p.id });
      if (g.next > g.total) {
        events.push({ type: 'teamWin' });
        reveal(s, g, now, events, true);
      }
      return;
    }
    case 'count': {
      if (g.kind !== 'foguete') break;
      if (g.owner[move.n] !== p.id) throw new MiniRuleError('Esse número não é seu.');
      if (move.n !== g.current) {
        events.push({ type: 'miss', player: p.id, right: g.current });
        return;
      }
      g.current--;
      s.step++;
      events.push({ type: 'progress', player: p.id });
      if (g.current === 0) {
        events.push({ type: 'teamWin' });
        reveal(s, g, now, events, true);
      }
      return;
    }
    case 'put': {
      if (g.kind !== 'cesta') break;
      const mine = g.put[p.id] ?? 0;
      const next = mine + move.delta;
      if (next < 0 || next > (g.stock[p.id] ?? 0)) throw new MiniRuleError('Não tem mais fruta.');
      g.put[p.id] = next;
      s.step++;
      events.push({ type: 'progress', player: p.id });
      const total = Object.values(g.put).reduce((a, b) => a + b, 0);
      if (total === g.target) {
        events.push({ type: 'teamWin' });
        reveal(s, g, now, events, true);
      }
      return;
    }
  }
  throw new MiniRuleError('Essa jogada não é deste minijogo.');
}

function reduce(s0: FState, pid: string | null, move: FMove, now: number): Result<FState, FEvent> {
  const s = structuredClone(s0);
  const events: FEvent[] = [];
  if (move.type === 'tick') {
    tick(s, now, events);
    return { state: s, events };
  }
  const p = pid ? byId(s, pid) : undefined;
  if (!p || p.out) throw new MiniRuleError('Quem é você?');
  play(s, p, move, now, events);
  return { state: s, events };
}

function create(players: MiniSetup[], opts: MiniOptions, seed: number, now: number): Result<FState, FEvent> {
  if (players.length < 2 || players.length > 4) throw new MiniRuleError('São 2 a 4 jogadores.');
  const s: FState = {
    v: 1,
    game: 'festival',
    difficulty: opts.difficulty,
    maxN: difficultyInfo(opts.difficulty).max,
    rounds: ROUNDS,
    round: 1,
    order: [],
    players: players.map((p) => ({ ...p, stars: 0, golds: 0 })),
    phase: { kind: 'over', winners: [] },
    step: 0,
    seed: seed >>> 0,
  };
  s.order = makeOrder(s);
  const events: FEvent[] = [];
  startRound(s, now, events);
  return { state: s, events };
}

/** Saiu: as partes dele (vagões, números, frutas) passam para os outros, e a partida segue. */
function remove(s0: FState, pid: string, now: number): Result<FState, FEvent> {
  const s = structuredClone(s0);
  const events: FEvent[] = [];
  const p = byId(s, pid);
  if (!p || p.out || s.phase.kind === 'over') return { state: s, events };
  p.out = true;
  events.push({ type: 'left', player: pid });
  const alive = active(s).map((x) => x.id);
  if (alive.length < 2) {
    finish(s, events);
    return { state: s, events };
  }
  const ph = s.phase;
  if (ph.kind === 'play') {
    const g = ph.game;
    let k = 0;
    const heir = () => alive[k++ % alive.length];
    if (g.kind === 'trem' || g.kind === 'foguete') for (const n of Object.keys(g.owner)) if (g.owner[+n] === pid) g.owner[+n] = heir();
    if (g.kind === 'cesta') {
      const left = g.stock[pid] ?? 0;
      delete g.stock[pid];
      for (let i = 0; i < left; i++) g.stock[heir()]++;
      // O que ele já tinha posto continua na cesta, por conta de quem herdou a primeira parte.
      g.put[alive[0]] = (g.put[alive[0]] ?? 0) + (g.put[pid] ?? 0);
      g.stock[alive[0]] += g.put[pid] ?? 0;
      delete g.put[pid];
    }
    if ((g.kind === 'feira' || g.kind === 'aguia' || g.kind === 'mais') && allAnswered(s, g.answers)) reveal(s, g, now, events);
    s.step++;
  }
  return { state: s, events };
}

function view(s: FState, pid: string | null, now: number): FView {
  const { seed: _seed, order: _order, phase, ...rest } = s;
  const vp: FView['phase'] = structuredClone(phase);
  if ('until' in vp) vp.msLeft = Math.max(0, vp.until - now);
  if (vp.kind === 'play') {
    const g = vp.game;
    // Das respostas dos outros, só se já responderam (não o quê). A certa fica escondida até o fim.
    if ('answers' in g) g.answers = Object.fromEntries(Object.entries(g.answers).map(([id, a]) => [id, id === pid ? a : { choice: '?', at: 0 }]));
    if (g.kind === 'mais') g.answer = '?';
    if (g.kind === 'aguia') vp.showLeft = Math.max(0, g.showUntil - now);
    if (g.kind === 'bingo') {
      vp.drawLeft = Math.max(0, g.drawUntil - now);
      g.cards = pid && g.cards[pid] ? { [pid]: g.cards[pid] } : {};
    }
  }
  return { ...structuredClone(rest), me: pid, phase: vp };
}

export const festival: MiniGame<FState, FMove, FEvent, FView> = {
  id: 'festival',
  create,
  reduce,
  tick: { type: 'tick' },
  nextDeadline: (s) => {
    const ph = s.phase;
    if (ph.kind === 'over') return null;
    if (ph.kind === 'play' && ph.game.kind === 'bingo' && ph.game.draw < ph.game.draws.length - 1) return Math.min(ph.until, ph.game.drawUntil);
    return ph.until;
  },
  view,
  viewEvents: (events) => events,
  bot: (s, pid, rnd, now) => festivalBotPlan(s, pid, rnd, now),
  setBot: (s, pid, bot) => ({ ...s, players: s.players.map((p) => (p.id === pid ? { ...p, bot } : p)) }),
  remove,
  over: (s) => s.phase.kind === 'over',
  scores: (s) => Object.fromEntries(s.players.map((p) => [p.id, points(p)])),
  winners: (s) => (s.phase.kind === 'over' ? s.phase.winners : []),
};
