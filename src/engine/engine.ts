// Motor de regras: funções puras (estado + ação -> novo estado + eventos).
// A interface só despacha ações e anima os eventos; nenhuma regra mora na UI.
//
// Os dados entram prontos na ação 'roll' — tanto o dado virtual quanto o físico
// mandam o mesmo par de valores, então o movimento é idêntico nos dois modos.

import { shuffle } from './rng';
import { validSale } from './sale';
import { DEFAULT_CONFIG } from './types';
import type {
  Action,
  CardDef,
  DicePair,
  GameConfig,
  GameEvent,
  GameState,
  PlayerSetup,
  Rules,
  StepResult,
} from './types';

/** Limite de reações em cadeia (carta que anda até outra carta que anda...). */
const MAX_CHAIN = 3;

export class RuleError extends Error {}

export function createGame(
  setups: PlayerSetup[],
  config: GameConfig,
  rules: Rules,
  seed: number,
  /** Quem começa (sorteado por quem abre a partida; 0 = o primeiro da lista). */
  first = 0,
): GameState {
  if (setups.length < 2 || setups.length > 4) throw new RuleError('São 2 a 4 jogadores.');
  let s = seed >>> 0;
  let good: string[];
  let bad: string[];
  [good, s] = shuffle(deckIds(rules.cards, 'good'), s);
  [bad, s] = shuffle(deckIds(rules.cards, 'bad'), s);
  return {
    v: 1,
    config: { ...config },
    players: setups.map((p) => ({
      ...p,
      position: 0,
      travelled: 0,
      laps: 0,
      coins: config.startCoins,
      finished: false,
    })),
    owners: rules.board.map(() => null),
    current: first,
    starter: first,
    phase: { kind: 'roll' },
    piles: { good, bad },
    seed: s,
    finalRound: false,
    bonusRoll: false,
    usedBonus: false,
    turn: 1,
    lastDice: null,
  };
}

/** Eventos para anunciar o começo da partida (vez do primeiro jogador). */
export function openingEvents(state: GameState): GameEvent[] {
  return [{ type: 'turnStart', player: state.current }];
}

export function reduce(prev: GameState, action: Action, rules: Rules): StepResult {
  const state: GameState = structuredClone(prev);
  const events: GameEvent[] = [];
  const ctx: Ctx = { state, rules, events };

  switch (action.type) {
    case 'roll': {
      expectPhase(state, 'roll');
      const dice = validDice(action.dice);
      const total = dice[0] + dice[1];
      const double = dice[0] === dice[1];
      state.lastDice = dice;
      // Dupla sempre dá mais uma jogada: enquanto sair dupla, a mesma criança continua.
      state.bonusRoll = double && state.config.doublesRollAgain;
      events.push({ type: 'rolled', player: state.current, dice, total, double, bonus: state.bonusRoll });
      moveBy(ctx, state.current, total);
      if (resolveLanding(ctx, state.current, 0) === 'done') endTurn(ctx);
      break;
    }
    case 'buy': {
      const phase = expectPhase(state, 'buy');
      const p = state.players[state.current];
      const cost = rules.board[phase.square].cost ?? 0;
      if (p.coins < cost) throw new RuleError('Moedinhas insuficientes.');
      p.coins -= cost;
      state.owners[phase.square] = p.id;
      events.push({ type: 'bought', player: state.current, square: phase.square, cost });
      endTurn(ctx);
      break;
    }
    case 'skip': {
      const phase = expectPhase(state, 'buy');
      events.push({ type: 'declined', player: state.current, square: phase.square });
      endTurn(ctx);
      break;
    }
    case 'gift': {
      expectPhase(state, 'gift');
      if (action.to === state.current || !state.players[action.to] || state.players[action.to].out) throw new RuleError('Escolha um amigo.');
      state.players[action.to].coins += 1;
      events.push({ type: 'gift', from: state.current, to: action.to, amount: 1 });
      endTurn(ctx);
      break;
    }
    case 'sell': {
      // Dívida: vende ao banco só os lugares necessários para pagar (fica com a sobra).
      const phase = expectPhase(state, 'debt');
      const p = state.players[state.current];
      const squares = [...new Set(action.squares)];
      if (!squares.length) throw new RuleError('Escolha pelo menos um lugar.');
      if (squares.some((sq) => state.owners[sq] !== p.id)) throw new RuleError('Esse lugar não é seu.');
      if (!validSale(squares.map((sq) => rules.board[sq].cost ?? 0), phase.amount - p.coins)) {
        throw new RuleError('Venda só o que precisa para pagar.');
      }
      const creditor = state.players[phase.creditor];
      for (const sq of squares) {
        const v = rules.board[sq].cost ?? 0;
        state.owners[sq] = null;
        p.coins += v;
        events.push({ type: 'sold', player: state.current, square: sq, value: v });
      }
      p.coins -= phase.amount;
      creditor.coins += phase.amount;
      events.push({ type: 'rent', from: state.current, to: phase.creditor, square: phase.square, paid: phase.amount, fromBank: 0 });
      endTurn(ctx);
      break;
    }
    case 'timeUp': {
      if (state.phase.kind !== 'over' && !state.finalRound) {
        state.finalRound = true;
        events.push({ type: 'finalRound', player: state.current, reason: 'time' });
      }
      break;
    }
  }
  return { state, events };
}

/** Pontos = moedinhas + preço dos lugares comprados (comprar nunca "perde" ponto). */
export function scores(state: GameState, rules: Rules): number[] {
  return state.players.map((p) => p.coins + placesValue(state, rules, p.id));
}

/** Quanto paga quem cai num lugar de outro: o preço + o extra (padrão 2). */
export function rentOf(state: GameState, cost: number): number {
  return cost + (state.config.rentExtra ?? DEFAULT_CONFIG.rentExtra);
}

export function placesValue(state: GameState, rules: Rules, playerId: string): number {
  return state.owners.reduce((sum, owner, i) => (owner === playerId ? sum + (rules.board[i].cost ?? 0) : sum), 0);
}

export function placesOf(state: GameState, playerId: string): number[] {
  return state.owners.flatMap((owner, i) => (owner === playerId ? [i] : []));
}

export function winners(state: GameState, rules: Rules): number[] {
  const s = scores(state, rules);
  const alive = state.players.map((p) => !p.out);
  const best = Math.max(...s.filter((_, i) => alive[i]));
  return s.flatMap((v, i) => (alive[i] && v === best ? [i] : []));
}

export function activePlayers(state: GameState): number[] {
  return state.players.flatMap((p, i) => (p.out || p.finished ? [] : [i]));
}

// ---------------------------------------------------------------------------

interface Ctx {
  state: GameState;
  rules: Rules;
  events: GameEvent[];
}

function deckIds(cards: CardDef[], deck: 'good' | 'bad'): string[] {
  return cards.filter((c) => c.deck === deck).map((c) => c.id);
}

function expectPhase<K extends GameState['phase']['kind']>(state: GameState, kind: K) {
  if (state.phase.kind !== kind) throw new RuleError(`Agora não é hora de "${kind}".`);
  return state.phase as Extract<GameState['phase'], { kind: K }>;
}

function validDice(dice: DicePair): DicePair {
  const ok = (d: number) => Number.isInteger(d) && d >= 1 && d <= 6;
  if (!Array.isArray(dice) || dice.length !== 2 || !ok(dice[0]) || !ok(dice[1])) {
    throw new RuleError('Cada dado vai de 1 a 6.');
  }
  return [dice[0], dice[1]];
}

/** Anda casa por casa (pra frente ou pra trás), pagando o bônus da partida. */
function moveBy(ctx: Ctx, pi: number, steps: number): void {
  const { state, rules, events } = ctx;
  const p = state.players[pi];
  const n = rules.board.length;
  const dir: 1 | -1 = steps >= 0 ? 1 : -1;
  for (let count = 1; count <= Math.abs(steps); count++) {
    if (dir < 0 && p.travelled === 0) {
      // Ninguém volta para antes da partida na primeira volta.
      events.push({ type: 'blockedAtStart', player: pi });
      break;
    }
    p.travelled += dir;
    p.position = (p.position + dir + n) % n;
    events.push({ type: 'step', player: pi, to: p.position, count, dir });
    if (dir > 0 && p.travelled >= (p.laps + 1) * n) {
      p.laps += 1;
      p.coins += state.config.passStartBonus;
      events.push({ type: 'passStart', player: pi, amount: state.config.passStartBonus, lap: p.laps });
      if (state.config.endMode === 'laps' && p.laps >= state.config.laps) {
        // Chegou! Para exatamente na partida e espera os amigos.
        p.finished = true;
        state.bonusRoll = false;
        events.push({ type: 'finished', player: pi, remaining: state.players.filter((x) => !x.finished).length });
        break;
      }
    }
  }
}

function resolveLanding(ctx: Ctx, pi: number, depth: number): 'done' | 'wait' {
  const { state, rules, events } = ctx;
  const p = state.players[pi];
  const square = rules.board[p.position];
  events.push({ type: 'landed', player: pi, square: p.position });

  switch (square.kind) {
    case 'start':
      return 'done';

    case 'place': {
      const owner = state.owners[p.position];
      const cost = square.cost ?? 0;
      if (owner === null) {
        if (p.coins >= cost) {
          state.phase = { kind: 'buy', square: p.position };
          events.push({ type: 'offerBuy', player: pi, square: p.position, cost });
          return 'wait';
        }
        events.push({ type: 'cantAfford', player: pi, square: p.position, cost });
        return 'done';
      }
      if (owner === p.id) {
        events.push({ type: 'ownPlace', player: pi, square: p.position });
        return 'done';
      }
      const to = state.players.findIndex((x) => x.id === owner);
      // Aluguel: preço do lugar + 2 (em qualquer modo). Ex.: comprou por 3, quem cai paga 5.
      const rent = rentOf(state, cost);
      if (p.coins < rent) {
        // Sem moedas suficientes: se moedas + lugares cobrem a dívida, vende ou entrega lugares.
        // Se não dá para pagar de jeito nenhum, sai do jogo na hora.
        if (placesOf(state, p.id).length > 0 && p.coins + placesValue(state, rules, p.id) >= rent) {
          state.phase = { kind: 'debt', square: p.position, creditor: to, amount: rent };
          events.push({ type: 'debt', player: pi, creditor: to, square: p.position, amount: rent });
          return 'wait';
        }
        return goBankrupt(ctx, pi, to) ? 'wait' : 'done';
      }
      const paid = Math.min(rent, p.coins);
      p.coins -= paid;
      state.players[to].coins += rent;
      events.push({ type: 'rent', from: pi, to, square: p.position, paid, fromBank: rent - paid });
      return 'done';
    }

    case 'goodCard':
    case 'badCard': {
      if (depth >= MAX_CHAIN) return 'done';
      const card = drawCard(ctx, square.kind === 'goodCard' ? 'good' : 'bad');
      events.push({ type: 'card', player: pi, cardId: card.id });
      return applyCard(ctx, pi, card, depth);
    }

    case 'jump': {
      if (depth >= MAX_CHAIN) return 'done';
      const steps = square.steps ?? 2;
      events.push({ type: 'jump', player: pi, steps });
      moveBy(ctx, pi, steps);
      return resolveLanding(ctx, pi, depth + 1);
    }

    case 'gift':
      state.phase = { kind: 'gift' };
      events.push({ type: 'askGift', player: pi });
      return 'wait';

    case 'dance':
      p.coins += 1;
      events.push({ type: 'dance', player: pi, amount: 1 });
      return 'done';
  }
}

function drawCard(ctx: Ctx, deck: 'good' | 'bad'): CardDef {
  const { state, rules } = ctx;
  if (state.piles[deck].length === 0) {
    const [pile, seed] = shuffle(deckIds(rules.cards, deck), state.seed);
    state.piles[deck] = pile;
    state.seed = seed;
  }
  const id = state.piles[deck].pop();
  const card = rules.cards.find((c) => c.id === id);
  if (!card) throw new RuleError(`Carta desconhecida: ${id}`);
  return card;
}

function applyCard(ctx: Ctx, pi: number, card: CardDef, depth: number): 'done' | 'wait' {
  const { state, rules, events } = ctx;
  const p = state.players[pi];
  const e = card.effect;
  switch (e.type) {
    case 'coins': {
      if (e.amount >= 0) {
        p.coins += e.amount;
        events.push({ type: 'coins', player: pi, delta: e.amount });
      } else {
        // Carta ruim fica mais leve: perde só o que tem; sem moedinha, escapa.
        const lost = Math.min(-e.amount, p.coins);
        if (lost > 0) {
          p.coins -= lost;
          events.push({ type: 'coins', player: pi, delta: -lost });
        } else {
          events.push({ type: 'escaped', player: pi });
        }
      }
      return 'done';
    }
    case 'move':
      moveBy(ctx, pi, e.steps);
      return resolveLanding(ctx, pi, depth + 1);
    case 'goToStart': {
      const n = rules.board.length;
      const steps = (n - p.position) % n;
      if (steps === 0) return 'done';
      events.push({ type: 'rocket', player: pi, to: 0 });
      moveBy(ctx, pi, steps);
      return resolveLanding(ctx, pi, depth + 1);
    }
    case 'everyoneGains':
      state.players.forEach((x, i) => {
        if (x.out) return; // quem saiu não ganha mais nada
        x.coins += e.amount;
        events.push({ type: 'coins', player: i, delta: e.amount });
      });
      return 'done';
    case 'fromEach':
      state.players.forEach((x, i) => {
        if (i === pi || x.out) return;
        const paid = Math.min(e.amount, x.coins);
        x.coins -= paid;
        p.coins += e.amount;
        events.push({ type: 'transfer', from: i, to: pi, paid, fromBank: e.amount - paid });
      });
      return 'done';
    case 'giveNext': {
      // Próximo amigo que ainda está jogando.
      let to = (pi + 1) % state.players.length;
      while (to !== pi && state.players[to].out) to = (to + 1) % state.players.length;
      if (to === pi) return 'done';
      const paid = Math.min(e.amount, p.coins);
      if (paid === 0) {
        events.push({ type: 'escaped', player: pi });
        return 'done';
      }
      p.coins -= paid;
      state.players[to].coins += paid;
      events.push({ type: 'transfer', from: pi, to, paid, fromBank: 0 });
      return 'done';
    }
  }
}

/**
 * Um jogador sai da partida (rede): perde as moedas e os lugares voltam a ficar livres.
 * Se era a vez dele, a vez passa. Quando sobra um só, a partida acaba e ele vence.
 */
export function removePlayer(prev: GameState, playerIndex: number, rules: Rules): StepResult {
  const state: GameState = structuredClone(prev);
  const events: GameEvent[] = [];
  const ctx: Ctx = { state, rules, events };
  const p = state.players[playerIndex];
  if (!p || p.out || state.phase.kind === 'over') return { state, events };
  p.out = true;
  p.coins = 0;
  const freed = placesOf(state, p.id);
  for (const sq of freed) state.owners[sq] = null;
  const remaining = state.players.filter((x) => !x.out).length;
  events.push({ type: 'left', player: playerIndex, remaining, freed });
  if (remaining <= 1) finishGame(ctx);
  else if (state.current === playerIndex) {
    state.bonusRoll = false;
    endTurn(ctx);
  }
  return { state, events };
}

/** Sai do jogo: entrega as moedas que tem ao dono da casa. Devolve true se o jogo acabou. */
function goBankrupt(ctx: Ctx, pi: number, creditor: number): boolean {
  const { state, events } = ctx;
  const p = state.players[pi];
  const coins = p.coins;
  state.players[creditor].coins += coins;
  p.coins = 0;
  p.out = true;
  state.bonusRoll = false;
  // Os lugares de quem saiu voltam para o jogo, para outros comprarem.
  const freed = placesOf(state, p.id);
  for (const sq of freed) state.owners[sq] = null;
  const remaining = state.players.filter((x) => !x.out).length;
  events.push({ type: 'bankrupt', player: pi, creditor, coins, remaining, freed });
  if (remaining <= 1) {
    finishGame(ctx);
    return true;
  }
  return false;
}

function finishGame(ctx: Ctx): void {
  const { state, rules, events } = ctx;
  state.phase = { kind: 'over' };
  state.bonusRoll = false;
  events.push({ type: 'gameOver', scores: scores(state, rules), winners: winners(state, rules) });
}

function endTurn(ctx: Ctx): void {
  const { state, events } = ctx;
  const players = state.players;
  if (state.bonusRoll && !players[state.current].finished && !players[state.current].out) {
    state.bonusRoll = false;
    state.usedBonus = true;
    state.phase = { kind: 'roll' };
    events.push({ type: 'rollAgain', player: state.current });
    return;
  }
  state.bonusRoll = false;
  state.usedBonus = false;
  if (players.every((p) => p.finished || p.out)) {
    finishGame(ctx);
    return;
  }
  // Próximo jogador que ainda não chegou; quem chegou só espera.
  for (let i = 1; i <= players.length; i++) {
    const next = (state.current + i) % players.length;
    // A última rodada fecha quando a vez volta para quem começou.
    if (state.finalRound && next === (state.starter ?? 0)) {
      finishGame(ctx);
      return;
    }
    if (players[next].finished || players[next].out) continue;
    state.current = next;
    state.turn += 1;
    state.phase = { kind: 'roll' };
    events.push({ type: 'turnStart', player: next });
    return;
  }
}
