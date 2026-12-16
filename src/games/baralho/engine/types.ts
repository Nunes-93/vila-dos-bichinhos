// Bicho Baralho (regras do UNO, com bichinhos): tipos do motor.

import type { Difficulty } from '../../ids';

/** As 4 cores do baralho (ids da paleta): céu, menta, pêssego e morango. */
export const BCOLORS = ['azul', 'verde', 'laranja', 'vermelho'] as const;
export type BColor = (typeof BCOLORS)[number];

/** Cartas de ação: pular, inverter, +2 (com cor); coringa e coringa +4 (sem cor). */
export type Act = 'pular' | 'inverter' | 'mais2' | 'coringa' | 'mais4';

/**
 * Uma carta. Números: `n` bichinhos (0 a 9) da cor `color`. Ação: `act` (n = -1).
 * Coringas não têm cor (`color` = null).
 */
export interface Card {
  id: number;
  color: BColor | null;
  n: number;
  act?: Act;
}

export interface BPlayer {
  id: string;
  name: string;
  characterId: string;
  colorId: string;
  bot?: boolean;
  /** Saiu da partida (não joga mais). */
  out?: boolean;
  hand: Card[];
  /** Rodadas vencidas. */
  crowns: number;
}

export type Phase =
  /** Vez de `current`: jogar uma carta que combine (cor, número ou símbolo) ou comprar. */
  | { kind: 'play' }
  /** Comprou uma carta que serve: pode jogá-la ou passar. */
  | { kind: 'drawn'; card: number }
  /** Jogou um coringa: escolhe a nova cor (depois vem o efeito da carta). */
  | { kind: 'chooseColor'; by: string; card: Card }
  /** Ficou com 1 carta: tocar na campainha até `until` (é o "UNO!"); senão compra 2. */
  | { kind: 'bell'; until: number; card: Card }
  | { kind: 'roundOver'; winners: string[]; until: number }
  | { kind: 'over'; winners: string[] };

export interface BState {
  v: 2;
  game: 'baralho';
  difficulty: Difficulty;
  /** Maior número do baralho (5 em "Primeiros passos", 9 nos outros). */
  maxN: number;
  /** Vitórias que levam a partida: quem juntar estas coroas primeiro ganha. */
  wins: number;
  round: number;
  players: BPlayer[];
  current: number;
  /** Sentido da vez: 1 = para a frente, -1 = ao contrário (carta Inverter). */
  direction: 1 | -1;
  /** Quem começou a rodada (a próxima começa com o seguinte). */
  starter: number;
  /** Monte de compra (o topo é o fim). */
  pile: Card[];
  /** Mesa (o topo é o fim). */
  discard: Card[];
  /** Cor que vale na mesa (depois de um coringa, a escolhida). */
  color: BColor;
  phase: Phase;
  /** Conta as mudanças de fase (identifica cada decisão do computador). */
  step: number;
  seed: number;
}

export type BMove =
  | { type: 'play'; card: number }
  | { type: 'draw' }
  | { type: 'pass' }
  | { type: 'bell' }
  | { type: 'color'; color: BColor }
  /** Sistema: um prazo venceu (só o anfitrião manda). */
  | { type: 'tick' };

export type BEvent =
  | { type: 'dealt'; round: number }
  | { type: 'played'; player: string; card: Card }
  /** `cards` só vão para quem comprou. */
  | { type: 'drew'; player: string; count: number; cards?: Card[]; reason: 'turn' | 'bell' | 'mais2' | 'mais4' }
  | { type: 'skipped'; player: string }
  | { type: 'reversed'; direction: 1 | -1 }
  | { type: 'passed'; player: string }
  | { type: 'reshuffled' }
  | { type: 'bell'; player: string }
  | { type: 'colorChosen'; player: string; color: BColor }
  | { type: 'roundWon'; winners: string[]; round: number }
  | { type: 'left'; player: string }
  | { type: 'gameOver'; winners: string[] };

/** Fase como o aparelho vê: com quanto tempo falta. */
export type BViewPhase = Phase & { msLeft?: number };

export interface BView extends Omit<BState, 'pile' | 'seed' | 'phase' | 'players'> {
  /** Quem é este aparelho (null: só assiste). */
  me: string | null;
  pileCount: number;
  /** Dos outros jogadores, a mão vem vazia: só `count`. */
  players: (BPlayer & { count: number })[];
  phase: BViewPhase;
}
