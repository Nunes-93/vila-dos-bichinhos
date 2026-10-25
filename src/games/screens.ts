// Telas dos jogos novos, pelo id do catálogo (o tabuleiro tem a GameScreen própria).

import { crown, star } from '../art/icons';
import { BaralhoScreen } from './baralho/ui/screen';
import { FestivalScreen } from './festival/ui/screen';
import type { GameId } from './ids';
import type { MiniView } from './registry';
import type { MiniHooks, PodiumPlayer } from './ui/shared';

export interface MiniScreen {
  el: HTMLElement;
  destroy(): void;
}

export function miniScreen(game: GameId, hooks: MiniHooks): MiniScreen | null {
  if (game === 'baralho') return new BaralhoScreen(hooks);
  if (game === 'festival') return new FestivalScreen(hooks);
  return null;
}

/** Desenho do ponto no pódio e no histórico (coroa = rodada vencida; estrela = acerto). */
export function scoreIcon(game: GameId): string {
  return game === 'festival' ? star : crown;
}

/** Placar final de um jogo novo, para o pódio e o histórico. */
export function finalScores(view: MiniView): { players: PodiumPlayer[]; winners: string[] } {
  const winners = view.phase.kind === 'over' ? view.phase.winners : [];
  return {
    players: view.players.map((p) => ({ id: p.id, name: p.name, characterId: p.characterId, colorId: p.colorId, bot: p.bot, score: 'crowns' in p ? p.crowns : p.stars + p.golds })),
    winners,
  };
}
