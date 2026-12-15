// Anfitrião da sala: roda no aparelho que criou a sala e é a "verdade" da partida.
// - recebe os jogadores (com senha, se houver), no máximo 4;
// - garante que cada cor tenha um dono só e que a cor combine com o bichinho;
// - só aceita a jogada de quem é a vez e aplica as regras (motor);
// - manda o estado e os eventos para todos (cada aparelho anima e narra);
// - se alguém cair da rede no meio, o computador joga por ele até ele voltar.
// - jogos novos da coleção (src/games/): roda o motor do jogo, controla os prazos, joga pelos
//   bichinhos do computador e manda a cada aparelho só o que ele pode ver.
//
// Não depende de rede: quem transporta as mensagens é o Hub (Wi-Fi, abas, ou memória nos testes).

import { createGame, reduce } from '../engine/engine';
import { botDecision } from '../engine/bot';
import { randomSeed } from '../engine/rng';
import { pickStarter } from '../engine/starter';
import { DEFAULT_CONFIG, type Action, type Die, type GameState, type Rules } from '../engine/types';
import { CHARACTERS } from '../data/characters';
import { MINI_GAMES, type AnyMiniGame, type MiniEvent, type MiniMove } from '../games/registry';
import { allowedColors } from '../art/palette';
import {
  COUNTDOWN_MS,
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
  /** Aparelho ligado agora (null: caiu, saiu, ou é bichinho do computador). */
  clientId: string | null;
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
  /** Quem já começou partidas antes desta sala (sozinho: o app lembra entre uma partida e outra). */
  starters?: string[];
  /** Contagem "3, 2, 1" depois que todos confirmam (ms). */
  countdownMs?: number;
  /** Relógio (ms). Testes trocam por um relógio falso. */
  now?: () => number;
}

export const LOCAL_CLIENT = 'local';

export class RoomHost {
  readonly room: RoomInfo;
  config: LobbyConfig;
  seats: Seat[] = [];
  state: GameState | null = null;
  seq = 0;
  private nextSeat = 1;
  /** Quem já começou uma partida nesta sala (para o sorteio não dar a mesma pessoa duas vezes). */
  private pastStarters: string[] = [];
  private botTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  /** Quem assiste sem jogar (o aparelho do anfitrião depois de sair da partida). */
  private watchers = new Set<string>();
  private clock: ReturnType<typeof setTimeout> | null = null;
  /** Pedido de começar esperando a confirmação de todos (e, depois, a contagem). */
  private asking: { by: string; waiting: Set<string>; timer: ReturnType<typeof setTimeout> | null } | null = null;
  private handover: { seatId: string; resolve: (ok: boolean) => void; timer: ReturnType<typeof setTimeout> } | null = null;
  /** Jogo novo em andamento (o tabuleiro usa `state`). */
  mini: AnyMiniGame | null = null;
  miniState: unknown = null;
  private miniDeadline: ReturnType<typeof setTimeout> | null = null;
  /** Jogada marcada do computador por jogador (e qual decisão ela é). */
  private botPlans = new Map<string, { key: string; timer: ReturnType<typeof setTimeout> }>();

  constructor(
    private opts: HostOptions,
    private send: (clientId: string, msg: HostMsg) => void,
  ) {
    this.room = opts.room;
    this.config = { ...opts.config };
    this.pastStarters = [...(opts.starters ?? [])];
  }

  // ---------------------------------------------------------------------------
  // Troca de anfitrião

  /** Quem pode receber a sala: jogadores conectados pelo app (não o próprio anfitrião). */
  heirs(): SeatInfo[] {
    return this.seats.filter((s) => !s.isHost && s.connected && s.canHost && s.clientId).map(publicSeat);
  }

  snapshot(newHostDeviceId: string): HostSnapshot {
    return {
      room: this.room,
      password: this.opts.password,
      config: this.config,
      seats: this.seats.map((s) => ({ ...publicSeat(s), deviceId: s.deviceId })),
      state: this.state,
      mini: this.mini ? { game: this.mini.id, state: this.miniState } : null,
      seq: this.seq,
      nextSeat: this.nextSeat,
      started: [...this.pastStarters],
      newHostDeviceId,
    };
  }

  /** Abre a sala neste aparelho a partir da fotografia (todos vão reconectar). */
  restore(snap: HostSnapshot): void {
    this.config = { ...snap.config };
    this.state = snap.state;
    this.mini = snap.mini ? (MINI_GAMES[snap.mini.game] ?? null) : null;
    this.miniState = this.mini ? snap.mini!.state : null;
    this.seq = snap.seq;
    this.nextSeat = snap.nextSeat;
    this.pastStarters = [...(snap.started ?? [])];
    this.seats = snap.seats.map((s) => ({ ...s, clientId: null, connected: false, isHost: s.deviceId === snap.newHostDeviceId }));
    // Dá um tempinho para todos reconectarem; quem não voltar é jogado pelo computador.
    this.botTimer = setTimeout(() => {
      this.botTimer = null;
      if (!this.state) return;
      let changed = false;
      for (const s of this.seats) {
        const p = this.state.players.find((x) => x.id === s.id);
        if (p && !s.connected && !p.out && !p.bot) {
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
    // Quem passa a sala sai da partida: o computador joga pela vaga dele, que fica guardada.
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
    return this.state !== null || this.miniState !== null;
  }

  private now(): number {
    return this.opts.now?.() ?? Date.now();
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
      case 'move':
        return this.miniMove(clientId, msg.move);
      case 'rolling':
        return this.rolling(clientId);
      case 'config':
        if (this.isLeader(clientId)) this.setConfig(msg.config);
        return;
      case 'start':
        if (this.isLeader(clientId)) this.askStart(clientId);
        return;
      case 'ready':
        return this.answerReady(clientId, msg.ok);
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
    return this.seats.find((s) => s.connected)?.id ?? null;
  }

  private isLeader(clientId: string): boolean {
    const seat = this.seats.find((s) => s.clientId === clientId);
    return !!seat && seat.id === this.leaderId();
  }

  /**
   * Sair. Na sala de espera, libera a vaga. Na partida JÁ COMEÇADA, a vaga fica guardada: o
   * computador joga por ele e ele volta quando quiser (quem estava na partida quando ela
   * começou pode voltar a qualquer momento, com o mesmo aparelho).
   * O aparelho do anfitrião continua cuidando da sala e passa a só assistir.
   */
  leave(clientId: string): void {
    const seat = this.seats.find((s) => s.clientId === clientId);
    if (!seat || this.closed) return;
    if (seat.isHost) this.watchers.add(clientId);
    if (!this.started) {
      this.seats = this.seats.filter((s) => s !== seat);
      this.asksSeatGone(seat.id);
      this.broadcastLobby();
      return;
    }
    this.handToBot(seat);
  }

  /** Ligação caiu sem querer: na partida, o computador joga por ele até ele voltar. */
  disconnect(clientId: string): void {
    this.watchers.delete(clientId);
    const seat = this.seats.find((s) => s.clientId === clientId);
    if (!seat || this.closed) return;
    if (!this.started) {
      // Ainda na sala de espera: libera a vaga (e a cor).
      seat.clientId = null;
      seat.connected = false;
      this.seats = this.seats.filter((s) => s !== seat);
      this.asksSeatGone(seat.id);
      this.broadcastLobby();
      return;
    }
    this.handToBot(seat);
  }

  /** A vaga continua na partida, jogada pelo computador, até o aparelho voltar. */
  private handToBot(seat: Seat): void {
    seat.clientId = null;
    seat.connected = false;
    if (this.mini) {
      this.miniState = this.mini.setBot(this.miniState, seat.id, true);
      return this.miniChanged([]);
    }
    if (!this.state) return;
    const p = this.state.players.find((x) => x.id === seat.id);
    if (p) p.bot = true;
    this.broadcastState([]);
    this.scheduleBot();
  }

  setConfig(config: LobbyConfig): void {
    if (this.started) return;
    this.config = { ...config, rentExtra: Math.min(MAX_RENT_EXTRA, Math.max(0, Math.round(config.rentExtra ?? DEFAULT_CONFIG.rentExtra))) };
    this.broadcastLobby();
  }

  canStart(): boolean {
    return !this.started && this.seats.filter((s) => s.connected).length >= 2;
  }

  /** Bichinho do computador ocupando uma vaga (no "sozinho contra o computador"). */
  addBot(profile: Profile): string | null {
    if (this.started || this.seats.length >= MAX_SEATS) return null;
    const id = `p${this.nextSeat++}`;
    const seat: Seat = { id, deviceId: `bot-${id}`, clientId: null, isHost: false, canHost: false, connected: true, bot: true, name: '', characterId: profile.characterId, colorId: '' };
    this.assignLook(seat, profile);
    this.seats.push(seat);
    this.broadcastLobby();
    return id;
  }

  /** Quem já começou partidas nesta sala (o app guarda isto entre uma partida e outra). */
  get starters(): string[] {
    return [...this.pastStarters];
  }

  /**
   * Sorteia quem começa: só entre quem ainda NÃO começou nesta sala. Quando todos já começaram,
   * a lista zera (menos o último, para ninguém começar duas vezes seguidas).
   */
  private nextStarter(ids: string[]): number {
    const { index, past } = pickStarter(ids, this.pastStarters, this.opts.random ?? Math.random);
    this.pastStarters = past;
    return index;
  }

  /**
   * O primeiro da lista tocou em "Começar": ninguém começa antes de todos confirmarem (pode ter
   * gente ainda escolhendo o bichinho). Quando todos dizem que sim, vem a contagem 3, 2, 1.
   */
  askStart(clientId: string): void {
    const seat = this.seats.find((s) => s.clientId === clientId);
    if (!seat || this.asking || this.closed || !this.canStart()) return;
    const others = this.seats.filter((s) => s.connected && s.clientId && s.id !== seat.id).map((s) => s.id);
    this.asking = { by: seat.id, waiting: new Set(others), timer: null };
    this.sendAsk();
    if (!others.length) this.beginCountdown();
  }

  private sendAsk(): void {
    const a = this.asking;
    if (!a) return;
    for (const id of this.targets()) this.send(id, { t: 'ready', by: a.by, waiting: [...a.waiting] });
  }

  private answerReady(clientId: string, ok: boolean): void {
    const seat = this.seats.find((s) => s.clientId === clientId);
    if (!seat || !this.asking || this.asking.timer) return; // depois da contagem não dá mais
    if (!ok) return this.cancelStart(seat.id);
    this.asking.waiting.delete(seat.id);
    if (this.asking.waiting.size) return this.sendAsk();
    this.beginCountdown();
  }

  /** Agora não: todos os aparelhos fecham a pergunta e recebem o aviso de quem cancelou. */
  cancelStart(by: string | null): void {
    const a = this.asking;
    if (!a) return;
    if (a.timer) clearTimeout(a.timer);
    this.asking = null;
    for (const id of this.targets()) this.send(id, { t: 'readyOff', by });
  }

  private beginCountdown(): void {
    const a = this.asking;
    if (!a) return;
    const ms = this.opts.countdownMs ?? COUNTDOWN_MS;
    for (const id of this.targets()) this.send(id, { t: 'countdown', ms });
    a.timer = setTimeout(() => {
      this.asking = null;
      this.start();
    }, ms);
  }

  /** Alguém entrou, saiu ou caiu enquanto esperava: ajusta (ou desfaz) o pedido de começar. */
  private asksSeatGone(seatId: string): void {
    const a = this.asking;
    if (!a || a.timer) return;
    if (a.by === seatId) return this.cancelStart(null);
    if (!a.waiting.delete(seatId)) return;
    if (a.waiting.size) return this.sendAsk();
    this.beginCountdown();
  }

  start(): boolean {
    if (!this.canStart()) return false;
    const game = this.config.game ?? 'vila';
    if (game !== 'vila') return this.startMini(game);
    const setups = this.seats.filter((s) => s.connected).map((s) => ({ id: s.id, name: s.name, characterId: s.characterId, colorId: s.colorId }));
    const first = this.nextStarter(setups.map((s) => s.id));
    this.state = createGame(setups, { ...DEFAULT_CONFIG, ...this.config }, this.opts.rules, this.opts.seed ?? randomSeed(), first);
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
    if (this.asking?.timer) clearTimeout(this.asking.timer);
    this.asking = null;
    if (this.botTimer) clearTimeout(this.botTimer);
    if (this.clock) clearTimeout(this.clock);
    this.stopMiniTimers();
    for (const id of this.targets()) this.send(id, { t: 'closed' });
  }

  /** Depois do fim: todos voltam para a sala de espera (mesmos jogadores) para jogar de novo. */
  rematch(): void {
    const over = this.state ? this.state.phase.kind === 'over' : this.mini ? this.mini.over(this.miniState) : false;
    if (!over || this.closed) return;
    this.state = null;
    this.stopMiniTimers();
    this.mini = null;
    this.miniState = null;
    if (this.botTimer) clearTimeout(this.botTimer);
    if (this.clock) clearTimeout(this.clock);
    this.botTimer = null;
    this.clock = null;
    // Ficam na sala só os que estão conectados; quem saiu ou caiu libera a vaga.
    this.seats = this.seats.filter((s) => s.connected && (s.clientId || s.bot));
    this.watchers.clear();
    this.broadcastLobby();
  }

  /** Prévia para a lista de salas (sem entrar). */
  peek(deviceId?: string): RoomPeek {
    const players = this.seats.filter((s) => s.connected || this.state);
    return {
      players: players.map((s) => ({ name: s.name, characterId: s.characterId, colorId: s.colorId })),
      max: MAX_SEATS,
      started: this.started,
      locked: this.room.locked,
      rejoin: !!deviceId && this.seats.some((s) => s.deviceId === deviceId),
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
    // Voltando (saiu, caiu da rede, fechou o app ou a sala mudou de aparelho): retoma a mesma
    // vaga, sem pedir senha de novo. Quem estava na partida quando ela começou volta quando quiser.
    const back = this.seats.find((s) => s.deviceId === msg.deviceId);
    if (!back && !isHost && this.opts.password && msg.password !== this.opts.password) {
      return this.send(clientId, { t: 'reject', reason: 'password' });
    }
    if (back) {
      if (msg.canHost !== undefined) back.canHost = msg.canHost;
      back.clientId = clientId;
      back.connected = true;
      this.watchers.delete(clientId); // tem vaga de novo: não é mais só quem assiste
      this.send(clientId, { t: 'welcome', playerId: back.id, room: this.room });
      this.send(clientId, this.lobby()); // quem volta recebe de novo a sala e as regras
      if (this.mini) {
        this.clearBot(back.id);
        this.miniState = this.mini.setBot(this.miniState, back.id, false);
        this.send(clientId, this.viewFor(back.id, []));
        this.miniChanged([]);
      } else if (this.state) {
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
    if (this.started) return this.send(clientId, { t: 'reject', reason: 'started' });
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
    // Chegou gente nova no meio do pedido de começar: desfaz (ela também precisa escolher).
    this.cancelStart(null);
    this.send(clientId, { t: 'welcome', playerId: seat.id, room: this.room });
    this.broadcastLobby();
  }

  private pick(clientId: string, msg: Profile): void {
    const seat = this.seats.find((s) => s.clientId === clientId);
    if (!seat || this.started) return;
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

  // ---------------------------------------------------------------------------
  // Jogos novos da coleção

  private startMini(game: NonNullable<LobbyConfig['game']>): boolean {
    const engine = MINI_GAMES[game];
    if (!engine) return false;
    const setups = this.seats
      .filter((s) => s.connected)
      .map((s) => ({ id: s.id, name: s.name, characterId: s.characterId, colorId: s.colorId, ...(s.bot ? { bot: true } : {}) }));
    const opts = { difficulty: this.config.difficulty ?? 'passos', rounds: this.config.rounds ?? 1, first: this.nextStarter(setups.map((s) => s.id)) } as const;
    const { state, events } = engine.create(setups, opts, this.opts.seed ?? randomSeed(), this.now());
    this.mini = engine;
    this.miniState = state;
    this.seq = 0;
    this.miniChanged(events);
    return true;
  }

  private miniMove(clientId: string, move: MiniMove): void {
    const seat = this.seats.find((s) => s.clientId === clientId);
    if (!seat || !this.mini || move.type === 'tick') return; // o "tempo acabou" é só do anfitrião
    this.applyMini(seat.id, move, clientId);
  }

  private applyMini(pid: string | null, move: MiniMove, clientId: string | null): void {
    if (!this.mini || this.closed) return;
    try {
      const { state, events } = this.mini.reduce(this.miniState, pid, move, this.now());
      this.miniState = state;
      this.miniChanged(events);
    } catch {
      if (clientId) this.send(clientId, { t: 'refused', reason: 'rule' });
    }
  }

  private viewFor(pid: string | null, events: MiniEvent[]): HostMsg {
    const mini = this.mini!;
    return { t: 'view', view: mini.view(this.miniState, pid, this.now()), events: mini.viewEvents(events, pid), seq: this.seq };
  }

  /** Mudou a partida: manda a cada aparelho a tela dele e marca prazos e jogadas do computador. */
  private miniChanged(events: MiniEvent[]): void {
    if (!this.mini) return;
    this.seq++;
    for (const id of this.targets()) {
      const seat = this.seats.find((s) => s.clientId === id);
      this.send(id, this.viewFor(seat?.id ?? null, events));
    }
    this.scheduleMini();
  }

  private scheduleMini(): void {
    const mini = this.mini;
    if (!mini || this.closed) return;
    if (this.miniDeadline) clearTimeout(this.miniDeadline);
    this.miniDeadline = null;
    if (mini.over(this.miniState)) return this.stopMiniTimers();
    const now = this.now();
    const at = mini.nextDeadline(this.miniState);
    if (at !== null) {
      this.miniDeadline = setTimeout(() => {
        this.miniDeadline = null;
        this.applyMini(null, mini.tick, null);
      }, Math.max(0, at - now));
    }
    // O computador joga pelos bichinhos-robô e por quem caiu da rede.
    const rnd = this.opts.random ?? Math.random;
    for (const seat of this.seats) {
      const byComputer = seat.bot || !seat.clientId;
      const plan = byComputer ? mini.bot(this.miniState, seat.id, rnd, now) : null;
      const had = this.botPlans.get(seat.id);
      if (had && plan && had.key === plan.key) continue; // a mesma decisão já está marcada
      if (had) this.clearBot(seat.id);
      if (!plan) continue;
      const timer = setTimeout(() => {
        this.botPlans.delete(seat.id);
        this.applyMini(seat.id, plan.move, null);
      }, plan.delayMs);
      this.botPlans.set(seat.id, { key: plan.key, timer });
    }
  }

  private clearBot(id: string): void {
    const had = this.botPlans.get(id);
    if (had) clearTimeout(had.timer);
    this.botPlans.delete(id);
  }

  private stopMiniTimers(): void {
    if (this.miniDeadline) clearTimeout(this.miniDeadline);
    this.miniDeadline = null;
    for (const id of [...this.botPlans.keys()]) this.clearBot(id);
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
  return { id: s.id, name: s.name, characterId: s.characterId, colorId: s.colorId, connected: s.connected, isHost: s.isHost, canHost: s.canHost, ...(s.bot ? { bot: true } : {}) };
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
