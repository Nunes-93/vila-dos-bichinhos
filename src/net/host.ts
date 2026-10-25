// Anfitrião da sala: roda no aparelho que criou a sala e é a "verdade" da partida.
// - recebe os jogadores (com senha, se houver), no máximo 4;
// - garante que cada cor tenha um dono só e que a cor combine com o bichinho;
// - só aceita a jogada de quem é a vez e aplica as regras (motor);
// - manda o estado e os eventos para todos (cada aparelho anima e narra);
// - se alguém cair da rede no meio, o computador joga por ele até ele voltar.
//
// Não depende de rede: quem transporta as mensagens é o Hub (Wi-Fi, abas, ou memória nos testes).

import { createGame, reduce, removePlayer } from '../engine/engine';
import { botDecision } from '../engine/bot';
import { randomSeed } from '../engine/rng';
import { DEFAULT_CONFIG, type Action, type Die, type GameState, type Rules } from '../engine/types';
import { CHARACTERS } from '../data/characters';
import { allowedColors } from '../art/palette';
import {
  MAX_RENT_EXTRA,
  MAX_SEATS,
  NET_VERSION,
  type ClientLink,
  type ClientMsg,
  type HostMsg,
  type LobbyConfig,
  type Profile,
  type RoomInfo,
  type HostSnapshot,
  type RoomPeek,
  type SeatInfo,
} from './protocol';

interface Seat extends SeatInfo {
  deviceId: string;
  clientId: string | null;
  /** Saiu da partida de verdade (não volta). */
  left?: boolean;
}

export interface HostOptions {
  room: RoomInfo;
  password?: string;
  config: LobbyConfig;
  rules: Rules;
  /** Tempo que o computador espera antes de jogar por quem caiu (ms). */
  botDelayMs?: number;
  /** Depois de trocar de anfitrião, tempo para todos reconectarem antes do computador assumir (ms). */
  reconnectGraceMs?: number;
  random?: () => number;
  seed?: number;
}

export const LOCAL_CLIENT = 'local';

export class RoomHost {
  readonly room: RoomInfo;
  config: LobbyConfig;
  seats: Seat[] = [];
  state: GameState | null = null;
  seq = 0;
  private nextSeat = 1;
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  /** Quem assiste sem jogar (o aparelho do anfitrião depois de sair da partida). */
  private watchers = new Set<string>();
  private clock: ReturnType<typeof setTimeout> | null = null;
  private handover: { seatId: string; resolve: (ok: boolean) => void; timer: ReturnType<typeof setTimeout> } | null = null;

  constructor(
    private opts: HostOptions,
    private send: (clientId: string, msg: HostMsg) => void,
  ) {
    this.room = opts.room;
    this.config = { ...opts.config };
  }

  // ---------------------------------------------------------------------------
  // Troca de anfitrião

  /** Quem pode receber a sala: jogadores conectados pelo app (não o próprio anfitrião). */
  heirs(): SeatInfo[] {
    return this.seats.filter((s) => !s.isHost && s.connected && !s.left && s.canHost && s.clientId).map(publicSeat);
  }

  snapshot(newHostDeviceId: string): HostSnapshot {
    return {
      room: this.room,
      password: this.opts.password,
      config: this.config,
      seats: this.seats.map((s) => ({ ...publicSeat(s), deviceId: s.deviceId, left: s.left })),
      state: this.state,
      seq: this.seq,
      nextSeat: this.nextSeat,
      newHostDeviceId,
    };
  }

  /** Abre a sala neste aparelho a partir da fotografia (todos vão reconectar). */
  restore(snap: HostSnapshot): void {
    this.config = { ...snap.config };
    this.state = snap.state;
    this.seq = snap.seq;
    this.nextSeat = snap.nextSeat;
    this.seats = snap.seats.map((s) => ({ ...s, clientId: null, connected: false, isHost: s.deviceId === snap.newHostDeviceId }));
    // Dá um tempinho para todos reconectarem; quem não voltar é jogado pelo computador.
    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      if (!this.state) return;
      let changed = false;
      for (const s of this.seats) {
        const p = this.state.players.find((x) => x.id === s.id);
        if (p && !s.connected && !s.left && !p.out && !p.bot) {
          p.bot = true;
          changed = true;
        }
      }
      if (changed) this.broadcastState([]);
      this.scheduleBot();
    }, this.opts.reconnectGraceMs ?? 15000);
  }

  /**
   * O anfitrião sai e passa a sala para outro jogador (que precisa estar no app).
   * Resolve true quando o novo anfitrião avisou que a sala já está aberta nele.
   */
  handOver(seatId: string): Promise<boolean> {
    const heir = this.seats.find((s) => s.id === seatId && s.clientId && s.canHost && !s.isHost);
    const me = this.seats.find((s) => s.isHost);
    if (!heir || this.closed) return Promise.resolve(false);
    // Quem passa a sala sai do jogo (perde tudo, como qualquer um que sai).
    if (me?.clientId) this.leave(me.clientId);
    this.watchers.clear();
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.handover = null;
        resolve(false);
      }, 12000);
      this.handover = { seatId, resolve, timer };
      this.send(heir.clientId!, { t: 'becomeHost', snapshot: this.snapshot(heir.deviceId) });
    });
  }

  private hostReady(clientId: string, address: string): void {
    const h = this.handover;
    const heir = this.seats.find((s) => s.clientId === clientId);
    if (!h || !heir || heir.id !== h.seatId) return;
    clearTimeout(h.timer);
    this.handover = null;
    // Avisa todo mundo para ir para o novo endereço e encerra esta sala sem "fechar" para ninguém.
    for (const id of this.targets()) this.send(id, { t: 'moveTo', address });
    this.closed = true;
    if (this.clock) clearTimeout(this.clock);
    h.resolve(true);
  }

  get started(): boolean {
    return this.state !== null;
  }

  receive(clientId: string, msg: ClientMsg): void {
    if (this.closed) return;
    switch (msg.t) {
      case 'hello':
        return this.hello(clientId, msg);
      case 'pick':
        return this.pick(clientId, msg);
      case 'action':
        return this.action(clientId, msg.action);
      case 'rolling':
        return this.rolling(clientId);
      case 'config':
        if (this.isLeader(clientId)) this.setConfig(msg.config);
        return;
      case 'start':
        if (this.isLeader(clientId)) this.start();
        return;
      case 'leave':
        return this.leave(clientId);
      case 'bye':
        return this.disconnect(clientId);
      case 'peek':
        return this.send(clientId, { t: 'info', info: this.peek(msg.deviceId) });
      case 'rematch':
        if (this.isLeader(clientId) || clientId === LOCAL_CLIENT) this.rematch();
        return;
      case 'hostReady':
        return this.hostReady(clientId, msg.address);
    }
  }

  /** Quem manda na sala de espera: o primeiro jogador conectado. */
  leaderId(): string | null {
    return this.seats.find((s) => s.connected && !s.left)?.id ?? null;
  }

  private isLeader(clientId: string): boolean {
    const seat = this.seats.find((s) => s.clientId === clientId);
    return !!seat && seat.id === this.leaderId();
  }

  /**
   * Sair de verdade. Na sala de espera, libera a vaga. Na partida, perde tudo
   * (os lugares voltam para a cidade) e a partida continua para os outros.
   * O aparelho do anfitrião continua cuidando da sala e passa a só assistir.
   */
  leave(clientId: string): void {
    const seat = this.seats.find((s) => s.clientId === clientId);
    if (!seat || this.closed) return;
    if (seat.isHost) this.watchers.add(clientId);
    if (!this.state) {
      this.seats = this.seats.filter((s) => s !== seat);
      this.broadcastLobby();
      return;
    }
    seat.left = true;
    seat.connected = false;
    seat.clientId = null;
    const index = this.state.players.findIndex((x) => x.id === seat.id);
    const { state, events } = removePlayer(this.state, index, this.opts.rules);
    this.state = state;
    this.broadcastState(events);
    this.scheduleBot();
  }

  /** Ligação caiu sem querer: na partida, o computador joga por ele até ele voltar. */
  disconnect(clientId: string): void {
    this.watchers.delete(clientId);
    const seat = this.seats.find((s) => s.clientId === clientId);
    if (!seat || this.closed) return;
    seat.clientId = null;
    seat.connected = false;
    if (!this.state) {
      // Ainda na sala de espera: libera a vaga (e a cor).
      this.seats = this.seats.filter((s) => s !== seat);
      this.broadcastLobby();
      return;
    }
    const p = this.state.players.find((x) => x.id === seat.id);
    if (p) p.bot = true; // o computador assume até ele voltar
    this.broadcastState([]);
    this.scheduleBot();
  }

  setConfig(config: LobbyConfig): void {
    if (this.state) return;
    this.config = { ...config, rentExtra: Math.min(MAX_RENT_EXTRA, Math.max(0, Math.round(config.rentExtra ?? DEFAULT_CONFIG.rentExtra))) };
    this.broadcastLobby();
  }

  canStart(): boolean {
    return !this.state && this.seats.filter((s) => s.connected).length >= 2;
  }

  start(): boolean {
    if (!this.canStart()) return false;
    // Por enquanto só o tabuleiro joga em rede; os outros jogos da coleção entram aqui.
    if ((this.config.game ?? 'vila') !== 'vila') return false;
    const setups = this.seats.filter((s) => s.connected).map((s) => ({ id: s.id, name: s.name, characterId: s.characterId, colorId: s.colorId }));
    this.state = createGame(setups, { ...DEFAULT_CONFIG, ...this.config }, this.opts.rules, this.opts.seed ?? randomSeed());
    // "Por tempo": quem conta o tempo é o anfitrião; quando acaba, fecha a rodada para todos.
    if (this.config.endMode === 'time') {
      this.clock = setTimeout(() => {
        this.clock = null;
        this.apply({ type: 'timeUp' }, null);
      }, this.config.minutes * 60_000);
    }
    this.seq = 1;
    for (const id of this.targets()) this.send(id, { t: 'start', state: this.state, seq: this.seq });
    return true;
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.botTimer) clearTimeout(this.botTimer);
    if (this.clock) clearTimeout(this.clock);
    for (const id of this.targets()) this.send(id, { t: 'closed' });
  }

  /** Depois do fim: todos voltam para a sala de espera (mesmos jogadores) para jogar de novo. */
  rematch(): void {
    if (!this.state || this.state.phase.kind !== 'over' || this.closed) return;
    this.state = null;
    if (this.botTimer) clearTimeout(this.botTimer);
    if (this.clock) clearTimeout(this.clock);
    this.botTimer = null;
    this.clock = null;
    // Ficam na sala só os que estão conectados; quem saiu ou caiu libera a vaga.
    this.seats = this.seats.filter((s) => s.connected && !s.left && s.clientId);
    for (const s of this.seats) s.left = false;
    this.watchers.clear();
    this.broadcastLobby();
  }

  /** Prévia para a lista de salas (sem entrar). */
  peek(deviceId?: string): RoomPeek {
    const players = this.seats.filter((s) => s.connected || this.state).filter((s) => !s.left);
    return {
      players: players.map((s) => ({ name: s.name, characterId: s.characterId, colorId: s.colorId })),
      max: MAX_SEATS,
      started: this.started,
      locked: this.room.locked,
      rejoin: !!deviceId && this.seats.some((s) => s.deviceId === deviceId && !s.left),
    };
  }

  lobby(): HostMsg {
    return { t: 'lobby', room: this.room, seats: this.seats.map(publicSeat), config: this.config, leaderId: this.leaderId() };
  }

  private targets(): string[] {
    const ids = new Set<string>(this.watchers);
    for (const s of this.seats) if (s.clientId) ids.add(s.clientId);
    return [...ids];
  }

  // ---------------------------------------------------------------------------

  private hello(clientId: string, msg: Extract<ClientMsg, { t: 'hello' }>): void {
    if (msg.v !== NET_VERSION) return this.send(clientId, { t: 'reject', reason: 'version' });
    const isHost = clientId === LOCAL_CLIENT;
    // Voltando (caiu da rede, fechou o app ou a sala mudou de aparelho): retoma a mesma vaga
    // sem pedir senha de novo — menos quem saiu de verdade.
    const back = this.seats.find((s) => s.deviceId === msg.deviceId);
    if (!back && !isHost && this.opts.password && msg.password !== this.opts.password) {
      return this.send(clientId, { t: 'reject', reason: 'password' });
    }
    if (back?.left) return this.send(clientId, { t: 'reject', reason: 'started' });
    if (back) {
      if (msg.canHost !== undefined) back.canHost = msg.canHost;
      back.clientId = clientId;
      back.connected = true;
      this.send(clientId, { t: 'welcome', playerId: back.id, room: this.room });
      if (this.state) {
        const p = this.state.players.find((x) => x.id === back.id);
        if (p) p.bot = false;
        if (this.botTimer && this.state.players[this.state.current].id === back.id) {
          clearTimeout(this.botTimer);
          this.botTimer = null;
        }
        this.send(clientId, { t: 'start', state: this.state, seq: this.seq });
        this.broadcastState([]);
      } else {
        this.broadcastLobby();
      }
      return;
    }
    if (this.state) return this.send(clientId, { t: 'reject', reason: 'started' });
    this.watchers.delete(clientId); // anfitrião que tinha saído e entrou de novo
    if (this.seats.length >= MAX_SEATS) return this.send(clientId, { t: 'reject', reason: 'full' });

    const seat: Seat = {
      id: `p${this.nextSeat++}`,
      deviceId: msg.deviceId,
      clientId,
      isHost,
      canHost: msg.canHost ?? false,
      connected: true,
      name: cleanName(msg.name),
      characterId: msg.characterId,
      colorId: '',
    };
    this.assignLook(seat, msg);
    this.seats.push(seat);
    this.send(clientId, { t: 'welcome', playerId: seat.id, room: this.room });
    this.broadcastLobby();
  }

  private pick(clientId: string, msg: Profile): void {
    const seat = this.seats.find((s) => s.clientId === clientId);
    if (!seat || this.state) return;
    const taken = this.takenColors(seat);
    const okColor = allowedColors(msg.characterId).includes(msg.colorId) && !taken.has(msg.colorId);
    seat.name = cleanName(msg.name);
    if (okColor) {
      seat.characterId = msg.characterId;
      seat.colorId = msg.colorId;
    } else {
      this.send(clientId, { t: 'refused', reason: 'color' });
    }
    this.broadcastLobby();
  }

  private action(clientId: string, action: Action): void {
    const seat = this.seats.find((s) => s.clientId === clientId);
    if (!seat || !this.state) return;
    const current = this.state.players[this.state.current];
    if (current.id !== seat.id) return this.send(clientId, { t: 'refused', reason: 'turn' });
    this.apply(action, clientId);
  }

  /** Repassa para os outros aparelhos que quem está na vez começou a rolar os dados. */
  private rolling(clientId: string): void {
    const seat = this.seats.find((s) => s.clientId === clientId);
    if (!seat || !this.state || this.state.phase.kind !== 'roll') return;
    if (this.state.players[this.state.current].id !== seat.id) return;
    for (const id of this.targets()) if (id !== clientId) this.send(id, { t: 'rolling', playerId: seat.id });
  }

  private apply(action: Action, clientId: string | null): void {
    if (!this.state) return;
    try {
      const { state, events } = reduce(this.state, action, this.opts.rules);
      this.state = state;
      this.broadcastState(events);
      this.scheduleBot();
    } catch {
      if (clientId) this.send(clientId, { t: 'refused', reason: 'rule' });
    }
  }

  /** Quem caiu da rede: o computador joga por ele, depois de uma pausa. */
  private scheduleBot(): void {
    if (!this.state || this.state.phase.kind === 'over' || this.botTimer || this.closed) return;
    const current = this.state.players[this.state.current];
    if (!current.bot) return;
    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      if (!this.state || !this.state.players[this.state.current].bot) return;
      const rnd = this.opts.random ?? Math.random;
      const die = () => (1 + Math.floor(rnd() * 6)) as Die;
      const action = botDecision(this.state, this.opts.rules) ?? { type: 'roll', dice: [die(), die()] };
      this.apply(action, null);
    }, this.opts.botDelayMs ?? 3500);
  }

  private broadcastState(events: import('../engine/types').GameEvent[]): void {
    if (!this.state) return;
    this.seq++;
    for (const id of this.targets()) this.send(id, { t: 'update', state: this.state, events, seq: this.seq });
  }

  private broadcastLobby(): void {
    const msg = this.lobby();
    for (const id of this.targets()) this.send(id, msg);
  }

  private takenColors(except?: Seat): Set<string> {
    return new Set(this.seats.filter((s) => s !== except).map((s) => s.colorId));
  }

  /** Cor que combina com o bichinho e ainda está livre (troca o bichinho se precisar). */
  private assignLook(seat: Seat, want: Profile): void {
    const taken = this.takenColors(seat);
    const fits = (id: string, color: string) => allowedColors(id).includes(color) && !taken.has(color);
    if (CHARACTERS.some((c) => c.id === want.characterId) && fits(want.characterId, want.colorId)) {
      seat.characterId = want.characterId;
      seat.colorId = want.colorId;
      return;
    }
    const order = [want.characterId, ...CHARACTERS.map((c) => c.id).filter((id) => id !== want.characterId)];
    for (const id of order) {
      const color = allowedColors(id).find((c) => !taken.has(c));
      if (color) {
        seat.characterId = id;
        seat.colorId = color;
        return;
      }
    }
  }
}

function publicSeat(s: Seat): SeatInfo {
  return { id: s.id, name: s.name, characterId: s.characterId, colorId: s.colorId, connected: s.connected, isHost: s.isHost, canHost: s.canHost };
}

function cleanName(name: string): string {
  return (name ?? '').trim().slice(0, 12);
}

// -----------------------------------------------------------------------------
// Hub: liga o anfitrião às ligações (rede, abas ou memória) e ao próprio aparelho.

export class HostHub {
  readonly host: RoomHost;
  private deliver = new Map<string, (msg: HostMsg) => void>();

  constructor(opts: HostOptions, snapshot?: HostSnapshot) {
    this.host = new RoomHost(opts, (clientId, msg) => this.deliver.get(clientId)?.(msg));
    if (snapshot) this.host.restore(snapshot);
  }

  /** Abre aqui uma sala que veio de outro aparelho. */
  static fromSnapshot(snap: HostSnapshot, rules: Rules, extra: Partial<HostOptions> = {}): HostHub {
    return new HostHub({ room: snap.room, password: snap.password, config: snap.config, rules, ...extra }, snap);
  }

  /** Um aparelho ligou (pela rede): as mensagens dele chegam por `receive`. */
  attach(clientId: string, deliver: (msg: HostMsg) => void): void {
    this.deliver.set(clientId, deliver);
  }

  receive(clientId: string, msg: ClientMsg): void {
    this.host.receive(clientId, msg);
  }

  detach(clientId: string): void {
    this.deliver.delete(clientId);
    this.host.disconnect(clientId);
  }

  /** Ligação do próprio aparelho do anfitrião (sem rede). */
  localLink(): ClientLink {
    let onMsg: (m: HostMsg) => void = () => {};
    let onClose: () => void = () => {};
    this.attach(LOCAL_CLIENT, (m) => queueMicrotask(() => onMsg(m)));
    return {
      send: (m) => queueMicrotask(() => this.receive(LOCAL_CLIENT, m)),
      onMessage: (cb) => (onMsg = cb),
      onClose: (cb) => (onClose = cb),
      close: () => {
        this.detach(LOCAL_CLIENT);
        onClose();
      },
    };
  }
}
