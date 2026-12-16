// Contrato dos jogos novos da coleção (Bicho Baralho, Memória da Vila, Cozinha da Vila).
// Cada jogo tem um motor puro e determinístico por semente: estado + jogada -> novo estado +
// eventos, sem DOM. Quem roda o motor é sempre o anfitrião da sala (RoomHost) — inclusive
// no "sozinho contra o computador", que é uma sala só neste aparelho, com bichinhos-robô.
//
// O tempo entra como parâmetro (`now`, em ms do relógio do anfitrião): prazos ficam no estado
// e o anfitrião manda a jogada de sistema `tick` quando um prazo vence.

import type { Difficulty, GameId } from './ids';

export interface MiniSetup {
  id: string;
  name: string;
  characterId: string;
  colorId: string;
  bot?: boolean;
}

export interface MiniOptions {
  difficulty: Difficulty;
  /** Quantas vitórias levam a partida (1, 3 ou 5): joga rodada atrás de rodada até alguém chegar lá. */
  wins: number;
  /** Quem começa (índice na lista de jogadores; sorteado por quem abre a partida). */
  first?: number;
}

/** O que o computador vai fazer por um jogador, e quando. */
export interface BotPlan<M> {
  move: M;
  delayMs: number;
}

export interface Result<S, E> {
  state: S;
  events: E[];
}

/** Erro de regra: a jogada não vale (o anfitrião responde "recusada"). */
export class MiniRuleError extends Error {}

export interface MiniGame<S, M, E, V> {
  id: GameId;
  create(players: MiniSetup[], opts: MiniOptions, seed: number, now: number): Result<S, E>;
  /** Jogada de um jogador (`pid`) ou do sistema (`pid` = null, só para `tick`). */
  reduce(state: S, pid: string | null, move: M, now: number): Result<S, E>;
  /** Jogada de sistema enviada quando o prazo de `nextDeadline` vence. */
  tick: M;
  nextDeadline(state: S): number | null;
  /** O que cada aparelho pode ver (a própria mão; dos outros, só a quantidade). */
  view(state: S, pid: string | null, now: number): V;
  viewEvents(events: E[], pid: string | null): E[];
  /**
   * Decisão do computador por `pid` neste momento (ou null: nada a fazer). `key` identifica a
   * decisão: enquanto ela não muda, o anfitrião não sorteia de novo.
   */
  bot(state: S, pid: string, rnd: () => number, now: number): (BotPlan<M> & { key: string }) | null;
  setBot(state: S, pid: string, bot: boolean): S;
  /** Saiu de verdade: some da partida e a partida continua para os outros. */
  remove(state: S, pid: string, now: number): Result<S, E>;
  over(state: S): boolean;
  /** Para o histórico: pontos de cada jogador e quem venceu. */
  scores(state: S): Record<string, number>;
  winners(state: S): string[];
}
