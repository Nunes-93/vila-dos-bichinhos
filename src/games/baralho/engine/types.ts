// Bicho Baralho: tipos do motor (estado, jogadas, eventos e o que cada aparelho vê).

import type { Difficulty } from '../../ids';

/** As 4 cores do baralho (ids da paleta): céu, menta, pêssego e morango. */
export const BCOLORS = ['azul', 'verde', 'laranja', 'vermelho'] as const;
export type BColor = (typeof BCOLORS)[number];

/** Uma carta: `n` bichinhos da cor `color`. `n` = 0 é a carta "Atenção!" (uma por cor). */
export interface Card {
  id: number;
  color: BColor;
  n: number;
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
  /** Estrelas de "mais 1 / menos 1" (desempatam). */
  stars: number;
}

/** Pergunta da "Atenção!" (todos respondem ao mesmo tempo). `answer` some na tela até o fim. */
export type Question =
  | { kind: 'count'; shown: Card; options: number[]; answer?: number }
  | { kind: 'color'; spread: Card[]; options: BColor[]; answer?: BColor }
  | { kind: 'fewest'; options: string[]; answer?: string };

export type Choice = number | string;

export type Phase =
  /** Vez de `current`: jogar uma carta que combine (cor ou quantidade) ou comprar. */
  | { kind: 'play' }
  /** Comprou uma carta que serve: pode jogá-la ou passar. */
  | { kind: 'drawn'; card: number }
  /** Ficou com 1 carta: tocar na campainha até `until`. */
  | { kind: 'bell'; until: number }
  /** Pergunta para todos. Na de cores, a pilha fica espalhada até `showUntil`. */
  | { kind: 'attention'; by: string; q: Question; showUntil: number; until: number; answers: Record<string, Choice> }
  | { kind: 'attentionResult'; by: string; q: Question; correct: string[]; answers: Record<string, Choice>; until: number }
  /** Quem jogou a "Atenção!" escolhe a nova cor da mesa. */
  | { kind: 'chooseColor'; by: string }
  | { kind: 'roundOver'; winners: string[]; until: number }
  | { kind: 'over'; winners: string[] };

export interface BState {
  v: 1;
  game: 'baralho';
  difficulty: Difficulty;
  /** Maior quantidade do baralho (5 em "Primeiros passos", 9 nos outros). */
  maxN: number;
  rounds: number;
  round: number;
  players: BPlayer[];
  current: number;
  /** Quem começou a rodada (a próxima começa com o seguinte). */
  starter: number;
  /** Monte de compra (o topo é o fim). */
  pile: Card[];
  /** Mesa (o topo é o fim). */
  discard: Card[];
  /** Cor que vale na mesa (depois de uma "Atenção!" pode ser outra que a da carta). */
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
  | { type: 'answer'; choice: Choice }
  | { type: 'color'; color: BColor }
  /** Sistema: um prazo venceu (só o anfitrião manda). */
  | { type: 'tick' };

export type BEvent =
  | { type: 'dealt'; round: number }
  | { type: 'played'; player: string; card: Card; star: boolean }
  /** `card` só vai para quem comprou. */
  | { type: 'drew'; player: string; card?: Card; reason: 'turn' | 'bell' }
  | { type: 'passed'; player: string }
  | { type: 'reshuffled' }
  | { type: 'bell'; player: string }
  | { type: 'attention'; by: string; kind: Question['kind'] }
  | { type: 'attentionResult'; correct: string[]; discarded: Record<string, number> }
  | { type: 'colorChosen'; player: string; color: BColor }
  | { type: 'roundWon'; winners: string[]; round: number }
  | { type: 'left'; player: string }
  | { type: 'gameOver'; winners: string[] };

/** Fase como o aparelho vê: com quanto tempo falta, e a resposta escondida até o fim. */
export type BViewPhase = Phase & { msLeft?: number; showLeft?: number };

export interface BView extends Omit<BState, 'pile' | 'seed' | 'phase' | 'players'> {
  /** Quem é este aparelho (null: só assiste). */
  me: string | null;
  pileCount: number;
  /** Dos outros jogadores, a mão vem vazia: só `count`. */
  players: (BPlayer & { count: number })[];
  phase: BViewPhase;
}
