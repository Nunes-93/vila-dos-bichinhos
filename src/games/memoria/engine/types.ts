// Memória da Vila: tipos do motor. Jogo da memória clássico — as duas cartas do par são
// IGUAIS (morango com morango, flor com flor), com coisas do mundo da Vila. Sem números:
// a criança casa pela figura, que é o que o jogo da memória treina.

import type { Difficulty } from '../../ids';

/**
 * As figuras das cartas (cada par usa uma, e nenhuma se repete em dois pares, para nunca
 * haver dúvida do que casa com o quê). Os desenhos estão em ../ui/art.ts.
 */
export const MOTIFS = [
  'morango',
  'sorvete',
  'bolo',
  'flor',
  'borboleta',
  'peixe',
  'pizza',
  'pipoca',
  'cachorro',
  'ursinho',
  'estrela',
  'moeda',
  'maca',
  'biscoito',
  'bola',
  'foguete',
  'carrossel',
  'circo',
  'pao',
  'presente',
] as const;
export type Motif = (typeof MOTIFS)[number];

/** Quantos pares tem o tabuleiro em cada nível (mais pares = mais difícil de lembrar). */
export const PAIRS: Record<Difficulty, number> = { passos: 6, contador: 9, olho: 12 };

/** A frente de uma carta: a figura e a cor do miolo (as duas cartas do par são idênticas). */
export interface Face {
  motif: Motif;
  colorId: string;
}

export interface MCard {
  id: number;
  /** As duas cartas do mesmo par têm o mesmo `pair` (e a mesma figura). */
  pair: number;
  face: Face;
  /** Quem achou o par: a carta fica virada para cima até o fim. */
  found?: string;
}

export interface MPlayer {
  id: string;
  name: string;
  characterId: string;
  colorId: string;
  bot?: boolean;
  /** Saiu da partida (não joga mais). */
  out?: boolean;
  /** Pares achados. */
  pairs: number;
}

export type Phase =
  /** Vez de `current`: virar a primeira e a segunda carta. */
  | { kind: 'look' }
  /** Achou um par: festa, e joga de novo. */
  | { kind: 'pair'; by: string; cards: [number, number]; motif: Motif; until: number }
  /** Não era par: as duas voltam a virar para baixo e a vez passa. */
  | { kind: 'miss'; by: string; cards: [number, number]; until: number }
  | { kind: 'over'; winners: string[] };

export interface MState {
  v: 2;
  game: 'memoria';
  difficulty: Difficulty;
  /** Tamanho do tabuleiro (as cartas vêm na ordem das casas). */
  cols: number;
  rows: number;
  players: MPlayer[];
  current: number;
  cards: MCard[];
  /** Cartas viradas para cima nesta jogada (0, 1 ou 2). */
  up: number[];
  /**
   * O que cada bichinho-robô LEMBRA: id da carta -> figura. Ele vê o que todo mundo vê, mas só
   * guarda parte (e esquece), para não ser imbatível. Nunca vai para a tela de ninguém.
   */
  memory: Record<string, Record<number, Motif>>;
  phase: Phase;
  /** Conta as mudanças de fase (identifica cada decisão do computador). */
  step: number;
  seed: number;
}

export type MMove =
  | { type: 'flip'; card: number }
  /** Sistema: um prazo venceu (só o anfitrião manda). */
  | { type: 'tick' };

export type MEvent =
  | { type: 'dealt'; pairs: number }
  /** Virou uma carta (todo mundo vê: é o que faz a criança lembrar). */
  | { type: 'flipped'; player: string; card: MCard }
  | { type: 'pair'; player: string; cards: [number, number]; motif: Motif }
  | { type: 'miss'; player: string; cards: [number, number] }
  /** As duas voltaram para baixo. */
  | { type: 'hid'; cards: [number, number] }
  | { type: 'left'; player: string }
  | { type: 'gameOver'; winners: string[] };

/** Carta como o aparelho vê: virada para baixo, a frente vem vazia. */
export interface MViewCard {
  id: number;
  face: Face | null;
  found?: string;
}

export type MViewPhase = Phase & { msLeft?: number };

export interface MView extends Omit<MState, 'cards' | 'memory' | 'seed' | 'phase'> {
  /** Quem é este aparelho (null: só assiste). */
  me: string | null;
  cards: MViewCard[];
  /** Quantos pares ainda faltam no tabuleiro. */
  left: number;
  phase: MViewPhase;
}
