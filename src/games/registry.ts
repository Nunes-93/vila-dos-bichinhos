// Motores dos jogos novos, pelo id do catálogo. O anfitrião da sala usa este mapa para rodar
// qualquer um deles (o tabuleiro tem o caminho próprio, em src/engine/).

import { baralho } from './baralho/engine/engine';
import type { BEvent, BMove, BView } from './baralho/engine/types';
import { festival } from './festival/engine/engine';
import type { FEvent, FMove, FView } from './festival/engine/types';
import type { GameId } from './ids';
import { memoria } from './memoria/engine/engine';
import type { MEvent, MMove, MView } from './memoria/engine/types';
import type { MiniGame } from './types';

/** Jogadas, telas e eventos de todos os jogos novos (cada etapa acrescenta o seu). */
export type MiniMove = BMove | FMove | MMove;
export type MiniView = BView | FView | MView;
export type MiniEvent = BEvent | FEvent | MEvent;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyMiniGame = MiniGame<any, MiniMove, MiniEvent, MiniView>;

export const MINI_GAMES: Partial<Record<GameId, AnyMiniGame>> = {
  baralho,
  festival,
  memoria,
};
