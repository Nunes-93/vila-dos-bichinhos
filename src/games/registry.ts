// Motores dos jogos novos, pelo id do catálogo. O anfitrião da sala usa este mapa para rodar
// qualquer um deles (o tabuleiro tem o caminho próprio, em src/engine/).

import { baralho } from './baralho/engine/engine';
import type { BEvent, BMove, BView } from './baralho/engine/types';
import { cozinha } from './cozinha/engine/engine';
import type { CEvent, CMove, CView } from './cozinha/engine/types';
import { domino } from './domino/engine/engine';
import type { DEvent, DMove, DView } from './domino/engine/types';
import type { GameId } from './ids';
import { memoria } from './memoria/engine/engine';
import type { MEvent, MMove, MView } from './memoria/engine/types';
import type { MiniGame } from './types';

/** Jogadas, telas e eventos de todos os jogos novos (cada etapa acrescenta o seu). */
export type MiniMove = BMove | MMove | CMove | DMove;
export type MiniView = BView | MView | CView | DView;
export type MiniEvent = BEvent | MEvent | CEvent | DEvent;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyMiniGame = MiniGame<any, MiniMove, MiniEvent, MiniView>;

export const MINI_GAMES: Partial<Record<GameId, AnyMiniGame>> = {
  baralho,
  memoria,
  cozinha,
  domino,
};
