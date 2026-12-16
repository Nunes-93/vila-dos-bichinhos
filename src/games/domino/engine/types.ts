// Dominó da Vila: tipos do motor. É o dominó de sempre — casar o número da ponta —, com as
// bolinhas arrumadas como num dado e uma cor para cada número, para a criança casar olhando.

import type { Difficulty } from '../../ids';

/**
 * Uma peça: dois lados, `a` e `b`, de 0 até o maior número do jogo. No baralho de peças
 * `a <= b` (a peça 2|5 e a 5|2 são a mesma); na mesa ela aparece virada para encaixar.
 */
export interface Peca {
  id: number;
  a: number;
  b: number;
}

/** Peça já na mesa, virada: `a` é o número do lado esquerdo e `b` o do lado direito. */
export interface NaMesa extends Peca {
  /** Carretão (os dois lados iguais): na mesa fica atravessado. */
  dupla: boolean;
}

/** As duas pontas da mesa. */
export type Ponta = 'esq' | 'dir';

/**
 * A mão de um jogador virada para cima no fim da rodada travada, com a soma das bolinhas.
 * É o que deixa conferir na tela por que ganhou quem ganhou, em vez de ter de acreditar.
 * A bucha de branco (0|0) soma zero, como no dominó de verdade: não vale dez nem nada.
 */
export interface MaoAberta {
  player: string;
  hand: Peca[];
  pontos: number;
}

export interface DPlayer {
  id: string;
  name: string;
  characterId: string;
  colorId: string;
  bot?: boolean;
  /** Saiu da partida (não joga mais). */
  out?: boolean;
  hand: Peca[];
  /** Rodadas vencidas. */
  crowns: number;
}

export type Phase =
  /** Vez de `current`: jogar uma peça que case, comprar do monte ou passar. */
  | { kind: 'play' }
  /**
   * Rodada acabou (bateu ou travou): festa antes de dar as peças de novo. Quando travou,
   * `maos` traz a mão de todo mundo virada para cima, da menor soma para a maior.
   */
  | { kind: 'roundOver'; winners: string[]; until: number; bateu: boolean; maos?: MaoAberta[] }
  | { kind: 'over'; winners: string[] };

export interface DState {
  v: 1;
  game: 'domino';
  difficulty: Difficulty;
  /** Vitórias que levam a partida: quem juntar estas coroas primeiro ganha. */
  wins: number;
  round: number;
  players: DPlayer[];
  current: number;
  /** Peças ainda não entregues (o monte de compra). */
  monte: Peca[];
  /** A mesa, da ponta esquerda para a direita. */
  mesa: NaMesa[];
  /** Número aberto em cada ponta (sem peça na mesa, os dois valem -1). */
  esq: number;
  dir: number;
  /** Quem começou a rodada (a próxima começa com o seguinte). */
  starter: number;
  /** Quem já passou desde a última peça jogada (todos os que ainda jogam = mesa travada). */
  passed: string[];
  phase: Phase;
  /** Conta as mudanças de fase (identifica cada decisão do computador). */
  step: number;
  seed: number;
}

export type DMove =
  | { type: 'play'; peca: number; ponta: Ponta }
  | { type: 'draw' }
  | { type: 'pass' }
  /** Sistema: um prazo venceu (só o anfitrião manda). */
  | { type: 'tick' };

export type DEvent =
  | { type: 'dealt'; round: number }
  | { type: 'played'; player: string; peca: NaMesa; ponta: Ponta }
  /** `pecas` só vai para quem comprou. */
  | { type: 'drew'; player: string; count: number; pecas?: Peca[] }
  | { type: 'passed'; player: string }
  /** `bateu` = alguém acabou as peças; senão a mesa travou e ganhou quem tinha menos pontos. */
  | { type: 'roundWon'; winners: string[]; round: number; bateu: boolean }
  | { type: 'left'; player: string }
  | { type: 'gameOver'; winners: string[] };

/** Fase como o aparelho vê: com quanto tempo falta. */
export type DViewPhase = Phase & { msLeft?: number };

export interface DView extends Omit<DState, 'monte' | 'seed' | 'phase' | 'players'> {
  /** Quem é este aparelho (null: só assiste). */
  me: string | null;
  monteCount: number;
  /** Dos outros jogadores, a mão vem vazia: só `count`. */
  players: (DPlayer & { count: number })[];
  phase: DViewPhase;
}
