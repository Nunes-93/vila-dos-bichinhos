// Lado do jogador: conversa com o anfitrião por uma ligação (ClientLink) e guarda o que
// ele mandou (sala de espera, estado da partida). A interface só escuta os avisos.

import type { Action, GameEvent, GameState } from '../engine/types';
import type { MiniEvent, MiniMove, MiniView } from '../games/registry';
import { NET_VERSION, type ClientLink, type HostMsg, type HostSnapshot, type LobbyConfig, type Profile, type RejectReason, type RoomInfo, type SeatInfo } from './protocol';

type Listener<T> = (v: T) => void;

export interface ClientEvents {
  welcome: { playerId: string; room: RoomInfo };
  reject: RejectReason;
  lobby: { room: RoomInfo; seats: SeatInfo[]; config: LobbyConfig; leaderId: string | null };
  start: { state: GameState; seq: number };
  update: { state: GameState; events: GameEvent[]; seq: number };
  refused: string;
  closed: void;
  becomeHost: HostSnapshot;
  moveTo: string;
  /** A ligação caiu sem a sala ter fechado: dá para tentar reconectar. */
  lost: void;
  /** Outro jogador tocou nos dados (rolam juntos em todas as telas). */
  rolling: string;
  /** Jogos novos: a tela deste aparelho mudou (`first`: a partida começou ou voltei para ela). */
  view: { view: MiniView; events: MiniEvent[]; first: boolean };
  /** Alguém quer começar: este aparelho precisa confirmar (ou já confirmou e está esperando). */
  ready: { by: string; waiting: string[] };
  /** Agora não (alguém cancelou, ou a sala mudou e o pedido caiu). */
  readyOff: { by: string | null };
  /** Todos confirmaram: 3, 2, 1... */
  countdown: { ms: number };
}

export class RoomClient {
  myId: string | null = null;
  room: RoomInfo | null = null;
  seats: SeatInfo[] = [];
  config: LobbyConfig | null = null;
  leaderId: string | null = null;
  state: GameState | null = null;
  /** Jogo novo em andamento: o que este aparelho pode ver. */
  mini: MiniView | null = null;
  seq = 0;
  private listeners: { [K in keyof ClientEvents]?: Listener<ClientEvents[K]>[] } = {};
  private ended = false;
  /** A sala está mudando de aparelho: a ligação antiga vai cair, mas não é o fim. */
  moving = false;
  private link!: ClientLink;

  constructor(link: ClientLink) {
    this.attach(link);
  }

  private attach(link: ClientLink): void {
    this.link = link;
    link.onMessage((m) => {
      if (this.link === link) this.handle(m);
    });
    link.onClose(() => {
      if (this.link !== link || this.moving || this.ended) return;
      // Caiu (Wi-Fi, app minimizado...): não é o fim, a sala continua lá.
      this.emit('lost', undefined);
    });
  }

  /** Troca a ligação (a sala mudou de aparelho). Mantém tudo o que já sabe da sala. */
  relink(link: ClientLink): void {
    const old = this.link;
    this.attach(link);
    this.moving = false;
    // A ligação antiga só é desligada depois: as últimas mensagens dela (ex.: "já estou pronto")
    // ainda precisam chegar. Daqui em diante, o que vier por ela é ignorado.
    setTimeout(() => {
      try {
        old.close();
      } catch {
        /* já caiu */
      }
    }, 3000);
  }

  /** Depois do fim: pede para todos voltarem à sala de espera. */
  rematch(): void {
    this.link.send({ t: 'rematch' });
  }

  /** Desistiu de reconectar: encerra de vez. */
  giveUp(): void {
    this.end();
  }

  /** O novo anfitrião avisa o antigo que a sala já está aberta nele. */
  hostReady(address: string): void {
    this.link.send({ t: 'hostReady', address });
  }

  on<K extends keyof ClientEvents>(event: K, cb: Listener<ClientEvents[K]>): () => void {
    const list = (this.listeners[event] ??= []) as Listener<ClientEvents[K]>[];
    list.push(cb);
    return () => {
      const i = list.indexOf(cb);
      if (i >= 0) list.splice(i, 1);
    };
  }

  hello(deviceId: string, profile: Profile, password?: string, canHost = false): void {
    this.link.send({ t: 'hello', v: NET_VERSION, deviceId, password, canHost, ...profile });
  }

  pick(profile: Profile): void {
    this.link.send({ t: 'pick', ...profile });
  }

  act(action: Action): void {
    this.link.send({ t: 'action', action });
  }

  /** Jogada num jogo novo da coleção. */
  move(move: MiniMove): void {
    this.link.send({ t: 'move', move });
  }

  /** Avisa os outros que comecei a rolar os dados. */
  rolling(): void {
    this.link.send({ t: 'rolling' });
  }

  /** Sou eu quem pode começar a partida? */
  get isLeader(): boolean {
    return !!this.myId && this.myId === this.leaderId;
  }

  /** Estou jogando (tenho vaga)? Depois de sair, o aparelho só assiste. */
  get playing(): boolean {
    return !!this.myId && this.seats.some((s) => s.id === this.myId);
  }

  setConfig(config: LobbyConfig): void {
    this.link.send({ t: 'config', config });
  }

  /** Pede para começar: todos na sala vão confirmar antes. */
  startGame(): void {
    this.link.send({ t: 'start' });
  }

  /** Responde ao pedido de começar: vamos (true) ou agora não (false). */
  ready(ok: boolean): void {
    this.link.send({ t: 'ready', ok });
  }

  /** Sai da partida/sala de verdade (perde tudo); a sala continua para os outros. */
  forfeit(): void {
    this.link.send({ t: 'leave' });
  }

  leave(): void {
    if (this.ended) return;
    this.ended = true;
    this.link.send({ t: 'bye' });
    this.link.close();
    this.emit('closed', undefined);
  }

  private end(): void {
    if (this.ended) return;
    this.ended = true;
    this.emit('closed', undefined);
  }

  private emit<K extends keyof ClientEvents>(event: K, value: ClientEvents[K]): void {
    for (const cb of [...(this.listeners[event] ?? [])]) (cb as Listener<ClientEvents[K]>)(value);
  }

  private handle(m: HostMsg): void {
    switch (m.t) {
      case 'welcome':
        this.myId = m.playerId;
        this.room = m.room;
        return this.emit('welcome', { playerId: m.playerId, room: m.room });
      case 'reject':
        return this.emit('reject', m.reason);
      case 'lobby':
        // Voltou para a sala de espera depois de uma partida (jogar de novo).
        // (a sala de espera só é enviada quando não há partida em andamento)
        if (this.state || this.mini) {
          this.state = null;
          this.mini = null;
          this.seq = 0;
        }
        this.room = m.room;
        this.seats = m.seats;
        this.config = m.config;
        this.leaderId = m.leaderId;
        return this.emit('lobby', { room: m.room, seats: m.seats, config: m.config, leaderId: m.leaderId });
      case 'start':
        // Reconexão (ex.: sala mudou de aparelho) com a partida já na tela: vira atualização.
        if (this.state) {
          if (m.seq <= this.seq) return;
          this.state = m.state;
          this.seq = m.seq;
          return this.emit('update', { state: m.state, events: [], seq: m.seq });
        }
        this.state = m.state;
        this.seq = m.seq;
        return this.emit('start', { state: m.state, seq: m.seq });
      case 'update':
        if (m.seq <= this.seq) return; // repetida/atrasada
        this.state = m.state;
        this.seq = m.seq;
        return this.emit('update', { state: m.state, events: m.events, seq: m.seq });
      case 'refused':
        return this.emit('refused', m.reason);
      case 'closed':
        return this.end();
      case 'becomeHost':
        return this.emit('becomeHost', m.snapshot);
      case 'moveTo':
        this.moving = true;
        return this.emit('moveTo', m.address);
      case 'rolling':
        return this.emit('rolling', m.playerId);
      case 'ready':
        return this.emit('ready', { by: m.by, waiting: m.waiting });
      case 'readyOff':
        return this.emit('readyOff', { by: m.by });
      case 'countdown':
        return this.emit('countdown', { ms: m.ms });
      case 'view': {
        const first = !this.mini;
        if (!first && m.seq < this.seq) return; // atrasada
        this.mini = m.view;
        this.seq = m.seq;
        return this.emit('view', { view: m.view, events: m.events, first });
      }
      case 'info':
        return;
    }
  }
}
