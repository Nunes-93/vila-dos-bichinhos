// Festival dos Números: tipos do motor. Partida de 8 rodadas; cada rodada é um minijogo de
// 20 a 40 s sorteado, e todos jogam ao mesmo tempo vendo a mesma pergunta.

import type { Difficulty } from '../../ids';

/** Os 7 minijogos: 4 de competir (cada um por si) e 3 de cooperar (todos juntos). */
export type Kind = 'feira' | 'aguia' | 'mais' | 'bingo' | 'trem' | 'foguete' | 'cesta';
export const COMPETE: Kind[] = ['feira', 'aguia', 'mais', 'bingo'];
export const COOPERATE: Kind[] = ['trem', 'foguete', 'cesta'];

export interface FPlayer {
  id: string;
  name: string;
  characterId: string;
  colorId: string;
  bot?: boolean;
  out?: boolean;
  /** Estrelas (acertos) e estrelas douradas (primeiro a acertar). */
  stars: number;
  golds: number;
}

/** Resposta de um jogador: o quê e quando chegou ao anfitrião (ordem de chegada). */
export interface Answer {
  choice: number | string;
  at: number;
}

/** O que cada minijogo guarda durante a rodada. */
export type Game =
  /** O bichinho pede `target` frutas; cada um toca as frutas na própria tela e entrega. */
  | { kind: 'feira'; target: number; answers: Record<string, Answer> }
  /** `count` passarinhos passam voando até `showUntil`: quantos eram? */
  | { kind: 'aguia'; count: number; showUntil: number; options: number[]; answers: Record<string, Answer> }
  /** Pratos de biscoitos de cada jogador: quem tem mais? ("=" quando são iguais). */
  | { kind: 'mais'; plates: Record<string, number>; answer: string; answers: Record<string, Answer> }
  /** Cada um tem uma cartela; aparece uma quantidade e quem tem o número marca. */
  | { kind: 'bingo'; cards: Record<string, number[]>; draws: number[]; draw: number; drawUntil: number; marks: Record<string, number[]>; marked: Record<string, number> }
  /** Vagões numerados repartidos; cada um põe o seu quando for a vez daquele número. */
  | { kind: 'trem'; total: number; owner: Record<number, string>; next: number }
  /** Contagem regressiva em revezamento: o número da vez acende no aparelho de quem toca. */
  | { kind: 'foguete'; from: number; owner: Record<number, string>; current: number }
  /** Pedido grande: cada um tem uma parte e põe na cesta; o total tem que fechar exato. */
  | { kind: 'cesta'; target: number; stock: Record<string, number>; put: Record<string, number> };

export type Phase =
  /** Mostra qual é o minijogo da rodada. */
  | { kind: 'intro'; game: Kind; until: number }
  | { kind: 'play'; game: Game; until: number }
  /** Resultado da rodada: quem ganhou estrela (e a dourada), ou se o time conseguiu. */
  | { kind: 'reveal'; game: Game; stars: string[]; gold: string | null; success?: boolean; until: number }
  | { kind: 'over'; winners: string[] };

export interface FState {
  v: 1;
  game: 'festival';
  difficulty: Difficulty;
  maxN: number;
  rounds: number;
  round: number;
  /** Minijogo de cada rodada (sorteado no começo). */
  order: Kind[];
  players: FPlayer[];
  phase: Phase;
  step: number;
  seed: number;
}

export type FMove =
  /** Feira: entrega as frutas tocadas. */
  | { type: 'deliver'; count: number }
  /** Olho de Águia e Quem tem mais. */
  | { type: 'answer'; choice: number | string }
  /** Bingo: marca um número da própria cartela. */
  | { type: 'mark'; n: number }
  /** Trem: põe o seu vagão. */
  | { type: 'wagon'; n: number }
  /** Foguete: toca o número da vez. */
  | { type: 'count'; n: number }
  /** Cesta: põe (+1) ou tira (-1) uma fruta da sua parte. */
  | { type: 'put'; delta: 1 | -1 }
  | { type: 'tick' };

export type FEvent =
  | { type: 'round'; round: number; game: Kind }
  | { type: 'answered'; player: string }
  /** Jogada certa (com estrela, e dourada se foi o primeiro). */
  | { type: 'right'; player: string; gold: boolean }
  /** Jogada que não era: a tela mostra o certo e segue. */
  | { type: 'miss'; player: string; right: number | string }
  | { type: 'progress'; player: string }
  | { type: 'teamWin' }
  | { type: 'reveal'; stars: string[]; gold: string | null; success?: boolean }
  | { type: 'left'; player: string }
  | { type: 'gameOver'; winners: string[] };

export type FViewPhase = Phase & { msLeft?: number; showLeft?: number; drawLeft?: number };

export interface FView extends Omit<FState, 'seed' | 'phase' | 'order'> {
  me: string | null;
  phase: FViewPhase;
}
