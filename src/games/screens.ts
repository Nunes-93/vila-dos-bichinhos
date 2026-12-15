// Telas dos jogos novos, pelo id do catálogo (o tabuleiro tem a GameScreen própria).

import { crown } from '../art/icons';
import { BaralhoScreen } from './baralho/ui/screen';
import { CozinhaScreen } from './cozinha/ui/screen';
import { prato } from './cozinha/ui/art';
import { DominoScreen } from './domino/ui/screen';
import { MemoriaScreen } from './memoria/ui/screen';
import { pairIcon } from './memoria/ui/cards';
import type { GameId } from './ids';
import type { MiniView } from './registry';
import type { MiniHooks, PodiumPlayer } from './ui/shared';

export interface MiniScreen {
  el: HTMLElement;
  destroy(): void;
}

export function miniScreen(game: GameId, hooks: MiniHooks): MiniScreen | null {
  if (game === 'baralho') return new BaralhoScreen(hooks);
  if (game === 'memoria') return new MemoriaScreen(hooks);
  if (game === 'cozinha') return new CozinhaScreen(hooks);
  if (game === 'domino') return new DominoScreen(hooks);
  return null;
}

/** Desenho do ponto no pódio e no histórico (coroa, par de cartas, prato servido). */
export function scoreIcon(game: GameId): string {
  return game === 'memoria' ? pairIcon : game === 'cozinha' ? prato : crown;
}

/** Placar final de um jogo novo, para o pódio e o histórico. */
export function finalScores(view: MiniView): { players: PodiumPlayer[]; winners: string[] } {
  const winners = view.phase.kind === 'over' ? view.phase.winners : [];
  return {
    players: view.players.map((p) => ({ id: p.id, name: p.name, characterId: p.characterId, colorId: p.colorId, bot: p.bot, score: 'crowns' in p ? p.crowns : 'pairs' in p ? p.pairs : p.served })),
    winners,
  };
}
