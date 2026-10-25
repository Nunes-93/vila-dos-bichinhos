// Motores dos jogos novos, pelo id do catálogo. O anfitrião da sala usa este mapa para rodar
// qualquer um deles (o tabuleiro tem o caminho próprio, em src/engine/).

import { baralho } from './baralho/engine/engine';
import type { BEvent, BMove, BView } from './baralho/engine/types';
import type { GameId } from './ids';
import type { MiniGame } from './types';

/** Jogadas, telas e eventos de todos os jogos novos (cada etapa acrescenta o seu). */
export type MiniMove = BMove;
export type MiniView = BView;
export type MiniEvent = BEvent;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyMiniGame = MiniGame<any, MiniMove, MiniEvent, MiniView>;

export const MINI_GAMES: Partial<Record<GameId, AnyMiniGame>> = {
  baralho,
};
