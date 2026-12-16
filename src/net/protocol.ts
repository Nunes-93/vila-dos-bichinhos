// Mensagens trocadas entre os aparelhos numa partida em rede (Wi-Fi local).
// O aparelho que cria a sala é o "anfitrião": guarda a partida e decide tudo.
// Os outros só mandam pedidos (entrar, escolher bichinho, jogar) e recebem o estado.

import type { Action, GameConfig, GameEvent, GameState } from '../engine/types';
import type { Difficulty, GameId } from '../games/ids';
import type { MiniEvent, MiniMove, MiniView } from '../games/registry';

/** 3: todos confirmam antes de começar (aparelhos com o app antigo recebem 'version'). */
export const NET_VERSION = 4;

/** Contagem "3, 2, 1" depois que todos confirmam. */
export const COUNTDOWN_MS = 3200;
export const SERVICE_TYPE = '_vilamoedinhas._tcp';
export const DEFAULT_PORT = 47621;
export const MAX_SEATS = 4;

export interface RoomInfo {
  name: string;
  locked: boolean;
}

/** Uma vaga na sala (um aparelho = um jogador). */
export interface SeatInfo {
  id: string;
  name: string;
  characterId: string;
  colorId: string;
  connected: boolean;
  isHost: boolean;
  /** Este aparelho pode virar o servidor da sala (app no tablet/celular; o navegador não pode). */
  canHost: boolean;
  /** Bichinho do computador (no "sozinho contra o computador"). */
  bot?: boolean;
}

/** "Fotografia" da sala inteira, para passar o comando a outro aparelho. */
export interface HostSnapshot {
  room: RoomInfo;
  password?: string;
  config: LobbyConfig;
  seats: (SeatInfo & { deviceId: string })[];
  state: import('../engine/types').GameState | null;
  /** Partida de um jogo novo da coleção (estado completo, só entre anfitriões). */
  mini?: { game: GameId; state: unknown } | null;
  seq: number;
  nextSeat: number;
  /** Quem já começou uma partida nesta sala (o sorteio de quem começa não repete). */
  started?: string[];
  /** Aparelho que vai virar o novo anfitrião. */
  newHostDeviceId: string;
}

/** O que quem manda na sala escolhe para a partida (vale para todos os aparelhos). */
/** Aluguel = preço + até 10 moedinhas (escolha de quem configura a sala). */
export const MAX_RENT_EXTRA = 10;

export type LobbyConfig = Pick<GameConfig, 'endMode' | 'laps' | 'minutes' | 'doublesRollAgain'> & {
  /** Aluguel = preço do lugar + isto (0 a 10; padrão 4). */
  rentExtra?: number;
  /** Qual jogo da coleção a sala vai jogar (sem isto: o tabuleiro). */
  game?: GameId;
  /** Dificuldade dos jogos de contar (vale para todos da sala). */
  difficulty?: Difficulty;
  /** Bicho Baralho e Dominó: quantas vitórias levam a partida (1, 3 ou 5). */
  wins?: number;
};

/** Prévia da sala mostrada na lista, antes de entrar. */
export interface RoomPeek {
  players: { name: string; characterId: string; colorId: string }[];
  max: number;
  started: boolean;
  locked: boolean;
  /** Este aparelho já é jogador desta partida (caiu e pode voltar). */
  rejoin?: boolean;
}

export interface Profile {
  name: string;
  characterId: string;
  colorId: string;
}

export type ClientMsg =
  | ({ t: 'hello'; v: number; deviceId: string; password?: string; canHost?: boolean } & Profile)
  | ({ t: 'pick' } & Profile)
  | { t: 'action'; action: Action }
  /** Jogada num jogo novo da coleção (Bicho Baralho...). */
  | { t: 'move'; move: MiniMove }
  /** Tocou nos dados: os outros aparelhos começam a rolar junto (o resultado vem na jogada). */
  | { t: 'rolling' }
  /** Quem manda na sala de espera (líder) pode mudar o fim da partida e começar. */
  | { t: 'config'; config: LobbyConfig }
  | { t: 'start' }
  /** Resposta ao pedido de começar: vamos (true) ou agora não (false). */
  | { t: 'ready'; ok: boolean }
  /** Sair de verdade: perde tudo; a sala e a partida continuam para os outros. */
  | { t: 'leave' }
  /** Ligação encerrada sem sair (ex.: app em segundo plano). */
  | { t: 'bye' }
  /** Espiar a sala antes de entrar (quantos, quem, se já começou, se eu posso voltar). */
  | { t: 'peek'; deviceId?: string }
  /** Depois do fim: voltar todos para a sala de espera para jogar de novo. */
  | { t: 'rematch' }
  /** O novo anfitrião avisa que a sala já está aberta nele, neste endereço. */
  | { t: 'hostReady'; address: string };

export type RejectReason = 'password' | 'full' | 'started' | 'version';

export type HostMsg =
  | { t: 'welcome'; playerId: string; room: RoomInfo }
  /** Alguém pediu para começar: cada aparelho confirma. `waiting`: quem ainda não respondeu. */
  | { t: 'ready'; by: string; waiting: string[] }
  /** Agora não: quem cancelou (ou null, quando a sala mudou e o pedido caiu). */
  | { t: 'readyOff'; by: string | null }
  /** Todos confirmaram: a contagem começou em todos os aparelhos. */
  | { t: 'countdown'; ms: number }
  | { t: 'reject'; reason: RejectReason }
  | { t: 'lobby'; room: RoomInfo; seats: SeatInfo[]; config: LobbyConfig; leaderId: string | null }
  | { t: 'start'; state: GameState; seq: number }
  | { t: 'update'; state: GameState; events: GameEvent[]; seq: number }
  /** Jogos novos: o que este aparelho pode ver (a própria mão; dos outros, só a quantidade). */
  | { t: 'view'; view: MiniView; events: MiniEvent[]; seq: number }
  | { t: 'refused'; reason: string }
  /** Quem está na vez tocou nos dados. */
  | { t: 'rolling'; playerId: string }
  | { t: 'info'; info: RoomPeek }
  /** Você vai cuidar da sala agora: abra-a com esta fotografia. */
  | { t: 'becomeHost'; snapshot: HostSnapshot }
  /** A sala mudou de aparelho: reconecte neste endereço. */
  | { t: 'moveTo'; address: string }
  | { t: 'closed' };

/** Ligação de um jogador com o anfitrião (rede de verdade, ou interna no próprio aparelho). */
export interface ClientLink {
  send(msg: ClientMsg): void;
  onMessage(cb: (msg: HostMsg) => void): void;
  onClose(cb: () => void): void;
  close(): void;
}
