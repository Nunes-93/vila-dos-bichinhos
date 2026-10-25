// "Cabeça" do computador: decide o que fazer quando é a vez dele.
// Função pura, para poder testar.

import { bestSale } from './sale';
import type { Action, GameState, Rules } from './types';

/**
 * Decisão do computador para a fase atual. Na fase de rolar devolve null:
 * a interface rola os dados virtuais com a animação normal.
 */
export function botDecision(state: GameState, rules: Rules): Action | null {
  const me = state.players[state.current];
  switch (state.phase.kind) {
    case 'buy': {
      // Tem moedinha para pagar o lugar? Compra.
      const cost = rules.board[state.phase.square].cost ?? 0;
      return me.coins >= cost ? { type: 'buy' } : { type: 'skip' };
    }
    case 'debt': {
      // Vende a combinação mais barata que paga a dívida (a mesma que a tela recomenda).
      const mine = state.owners.flatMap((o, i) => (o === me.id ? [{ square: i, cost: rules.board[i].cost ?? 0 }] : []));
      return { type: 'sell', squares: bestSale(mine, state.phase.amount - me.coins) };
    }
    case 'gift': {
      const alive = (i: number) => i !== state.current && !state.players[i].out;
      const kid = state.players.findIndex((p, i) => alive(i) && !p.bot);
      const any = state.players.findIndex((_, i) => alive(i));
      return { type: 'gift', to: kid >= 0 ? kid : any };
    }
    default:
      return null;
  }
}
