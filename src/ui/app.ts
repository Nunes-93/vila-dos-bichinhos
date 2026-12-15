// Navegação entre telas e persistência (configurações, partida em andamento, histórico).

import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { createGame } from '../engine/engine';
import { randomSeed } from '../engine/rng';
import { pickStarter } from '../engine/starter';
import { DEFAULT_CONFIG, type GameState } from '../engine/types';
import { setVolume } from '../audio/sound';
import { loadHistory, loadJSON, loadSettings, removeKey, saveJSON, saveSettings, type Settings } from '../storage/storage';
import { GameScreen, RULES } from './game/game-screen';
import { endScreen } from './screens/end';
import { homeScreen } from './screens/home';
import { setupScreen, type SetupResult } from './screens/setup';
import { networkScreen, type NetworkChoice } from './screens/network';
import { lobbyScreen } from './screens/lobby';
import { getLan, type Lan } from '../net/lan';
import { keepAwake } from '../native/screen';
import type { GameId } from '../games/ids';
import type { MiniView } from '../games/registry';
import { finalScores, miniScreen, scoreIcon, type MiniScreen } from '../games/screens';
import { podiumScreen, type MiniHooks } from '../games/ui/shared';
import { HostHub } from '../net/host';
import { RoomClient } from '../net/client';
import type { RejectReason } from '../net/protocol';
import { parseAddress } from '../net/share';
import { h, button } from './dom';
import { scores, winners } from '../engine/engine';

const REJECT_TEXT: Record<RejectReason, string> = {
  password: 'Senha errada. Pergunte a senha para quem criou a sala.',
  full: 'A sala está cheia (já tem 4 jogadores).',
  started: 'A partida dessa sala já começou.',
  version: 'Os aparelhos estão com versões diferentes do jogo. Atualize os dois.',
};

/** Sala em que este aparelho está jogando (para voltar se cair ou fechar o app). */
interface LastRoom {
  host: string;
  port: number;
  name: string;
}

interface NetSession {
  lan: Lan;
  /** Endereço da sala (para reconectar). */
  target?: LastRoom;
  client: RoomClient;
  hub?: HostHub;
  address?: string;
  password?: string;
  hello?: () => void;
  reconnecting?: boolean;
  /** Saiu da partida e está na tela inicial, mas a sala continua (a vaga é do computador). */
  away?: boolean;
}

export class App {
  private settings!: Settings;
  private game: GameScreen | null = null;
  private net: NetSession | null = null;
  /** Sala de espera na tela (para redesenhar quando este aparelho vira anfitrião). */
  private lobbyShown: NetSession | null = null;
  /** Placar final da partida em rede na tela (para "jogar de novo"). */
  private endShown: NetSession | null = null;
  private screenCleanup: (() => void) | null = null;
  /** Tela de um jogo novo da coleção (Bicho Baralho...). */
  private miniShown: MiniScreen | null = null;
  /** "Sozinho" nos jogos novos: a sala só neste aparelho, com os bichinhos do computador. */
  private soloHub: HostHub | null = null;
  /** Quem já começou as partidas contra o computador (o sorteio não repete quem começou). */
  private soloStarters: string[] = [];

  constructor(private stage: HTMLElement) {}

  async init(): Promise<void> {
    this.settings = await loadSettings();
    this.applyAudio();
    await this.showHome();
    this.listenBackButton();
  }

  /**
   * Botão "voltar" do Android: na partida não faz nada (criança não sai sem querer;
   * o adulto sai pelo menu da engrenagem). Nas outras telas volta ao início; no início, fecha.
   */
  private listenBackButton(): void {
    if (!Capacitor.isNativePlatform()) return;
    void CapApp.addListener('backButton', () => {
      const screen = this.stage.firstElementChild;
      if (this.game || this.miniShown) return;
      if (this.stage.querySelector('.overlay')) {
        this.stage.querySelector('.overlay')?.remove();
        return;
      }
      if (screen?.classList.contains('home-screen')) void CapApp.exitApp();
      else if (this.net) this.leaveNet();
      else void this.showHome();
    });
  }

  private applyAudio(): void {
    setVolume(this.settings.sound ? this.settings.volume : 0);
  }

  private updateSettings(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch };
    this.applyAudio();
    void saveSettings(this.settings);
  }

  private mount(el: HTMLElement): void {
    this.screenCleanup?.();
    this.screenCleanup = null;
    this.lobbyShown = null;
    this.endShown = null;
    const kind = el.classList.contains('game-screen') ? 'game' : el.classList.contains('setup-screen') || el.classList.contains('adult-screen') ? 'setup' : el.classList.contains('end-screen') ? 'end' : 'other';
    document.body.dataset.screen = kind;
    document.documentElement.dataset.screen = kind; // a margem de segurança da partida mexe no tamanho do rem
    // Tela acesa só na partida, na sala de espera, no fim da partida e enquanto estiver numa sala.
    keepAwake(!!this.net || kind === 'game' || kind === 'end' || el.classList.contains('lobby-screen'));
    this.game?.destroy();
    this.game = null;
    this.miniShown?.destroy();
    this.miniShown = null;
    // Saiu da partida sozinho de um jogo novo: a sala local acaba junto.
    if (this.soloHub && !el.classList.contains('game-screen')) this.closeSolo();
    this.stage.replaceChildren(el);
  }

  async showHome(): Promise<void> {
    // Dois jeitos de voltar: a sala está de pé AQUI (saí da partida pela engrenagem) ou é a
    // última sala em que este aparelho entrou (aí reconecta).
    const aqui = this.net?.away ? this.net : null;
    const lastRoom = this.net ? null : await loadJSON<LastRoom | null>('lastRoom', null);
    this.mount(
      homeScreen({
        netRoom: aqui
          ? { name: aqui.hub?.host.room.name ?? 'sua sala', onBack: () => this.backToRoom(aqui) }
          : lastRoom
          ? {
              name: lastRoom.name,
              onBack: () => void this.enterRoom(getLan(), { join: { ...lastRoom, locked: false, password: '' } }),
            }
          : undefined,
        onGame: (id) => void this.showSetup(id),
        onExit: Capacitor.isNativePlatform() ? () => void CapApp.exitApp() : undefined,
        onNetwork: () => void this.showNetwork(),
      }),
    );
  }

  async showSetup(game: GameId = 'vila'): Promise<void> {
    this.mount(setupScreen(this.settings, (r) => this.newGame(r), () => void this.showHome(), undefined, game));
  }

  // ---------------------------------------------------------------------------
  // Jogar em rede (mesmo Wi-Fi)

  async showNetwork(): Promise<void> {
    const lan = getLan();
    const deviceId = await this.deviceId();
    this.mount(networkScreen(lan, deviceId, (c) => void this.enterRoom(lan, c), () => this.showRoomSetup(lan), () => void this.showHome()));
  }

  /** Criar sala: as regras passo a passo (uma pergunta por tela) e, no fim, o nome e a senha. */
  private showRoomSetup(lan: Lan): void {
    const myName = this.settings.solo.name || this.settings.lastPlayers[0]?.name || 'Vila';
    this.mount(
      setupScreen(this.settings, () => {}, () => void this.showNetwork(), {
        defaultName: `Sala de ${myName}`,
        onCreate: (config, name, password, pick) => {
          this.updateSettings({ config, rentExtra: config.rentExtra, ...(pick.game === 'vila' ? {} : { difficulty: pick.difficulty, rounds: pick.rounds }) });
          void this.enterRoom(lan, { create: { name, password, game: pick.game, difficulty: pick.difficulty, rounds: pick.rounds } });
        },
      }),
    );
  }

  private async deviceId(): Promise<string> {
    // Modo de teste (?lan=dev): cada aba finge ser um aparelho diferente.
    if (new URLSearchParams(location.search).get('lan') === 'dev') {
      let tab = sessionStorage.getItem('vila-dev-device');
      if (!tab) sessionStorage.setItem('vila-dev-device', (tab = `tab-${Math.random().toString(36).slice(2)}`));
      return tab;
    }
    let id = await loadJSON<string | null>('device', null);
    if (!id) {
      id = `d-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      await saveJSON('device', id);
    }
    return id;
  }

  private async enterRoom(lan: Lan, choice: NetworkChoice): Promise<void> {
    const deviceId = await this.deviceId();
    const solo = this.settings.solo;
    const profile = { name: solo.name ?? '', characterId: solo.characterId, colorId: solo.colorId ?? '' };
    let client: RoomClient;
    let hub: HostHub | undefined;
    let address: string | undefined;
    try {
      if (choice.create) {
        const cfg = this.settings.config;
        hub = new HostHub({
          room: { name: choice.create.name, locked: !!choice.create.password },
          password: choice.create.password || undefined,
          config: { endMode: cfg.endMode, laps: cfg.laps, minutes: cfg.minutes, doublesRollAgain: cfg.doublesRollAgain, rentExtra: cfg.rentExtra ?? DEFAULT_CONFIG.rentExtra, game: choice.create.game ?? 'vila', difficulty: choice.create.difficulty, rounds: choice.create.rounds },
          rules: RULES,
        });
        address = (await lan.host(hub.host.room, hub)).address;
        client = new RoomClient(hub.localLink());
      } else {
        client = new RoomClient(await lan.connect(choice.join!.host, choice.join!.port));
      }
    } catch {
      this.notice('Não consegui conectar. Confira se os aparelhos estão no mesmo Wi-Fi.');
      if (choice.join) await removeKey('lastRoom'); // a sala não existe mais
      return this.showNetwork();
    }
    const target = choice.join ? { host: choice.join.host, port: choice.join.port, name: choice.join.name } : undefined;
    const session: NetSession = { lan, client, hub, address, target, password: choice.create?.password || undefined };
    if (target) void saveJSON('lastRoom', target);
    this.net = session;
    client.on('reject', (r) => {
      if (session.hub && client.state) return; // anfitrião assistindo
      void removeKey('lastRoom');
      this.net = null;
      client.leave();
      void lan.stopHost();
      void this.showHome();
      this.notice(REJECT_TEXT[r]);
    });
    client.on('closed', () => {
      if (this.net !== session) return;
      void removeKey('lastRoom');
      this.net = null;
      void lan.stopHost();
      this.applyAudio();
      void this.showHome();
      this.notice('A sala fechou.');
    });
    client.on('start', ({ state, seq }) => this.playNetGame(session, state, seq <= 1));
    // Jogos novos: a tela abre quando chega a primeira "view" (a partida começou ou voltei para ela).
    client.on('view', ({ first }) => {
      if (first && this.net === session) this.playMiniNet(session);
    });
    // Troca de anfitrião: este aparelho recebe a sala, ou a sala mudou de aparelho.
    client.on('becomeHost', (snap) => void this.takeOver(session, snap));
    client.on('moveTo', (address) => void this.followRoom(session, address));
    // Caiu (Wi-Fi oscilou, app minimizado): tenta voltar sozinho para a mesma vaga.
    client.on('lost', () => void this.reconnect(session));
    // "Jogar de novo": o anfitrião mandou todos de volta para a sala de espera.
    client.on('lobby', () => {
      if (this.net === session && this.endShown === session && !client.state) this.showLobby(session);
    });
    session.hello = () => client.hello(deviceId, profile, choice.join?.password, lan.canHost);
    if (choice.join) session.target = { ...target!, host: choice.join.host };
    // A sala de espera entra ANTES do "oi": quem está voltando para uma partida que já rola
    // recebe a resposta na hora, e a tela da partida tem que ficar por cima — não embaixo.
    this.showLobby(session);
    session.hello();
  }

  private showLobby(session: NetSession): void {
    const lobby = lobbyScreen({
      client: session.client,
      hub: session.hub,
      address: session.address,
      password: session.password,
      onLeave: () => this.leaveNet(),
      onRejoin: session.hub ? () => session.hello?.() : undefined,
      onCloseRoom: session.hub ? () => this.closeRoom() : undefined,
      onName: (name) => this.updateSettings({ solo: { ...this.settings.solo, name } }),
    });
    this.mount(lobby.el);
    this.lobbyShown = session;
    this.screenCleanup = lobby.destroy;
  }

  private playNetGame(session: NetSession, state: GameState, fresh: boolean): void {
    const myId = session.client.myId;
    if (!myId) return;
    // Lembra o bichinho/cor/nome escolhidos para a próxima vez.
    const mine = state.players.find((p) => p.id === myId);
    if (mine) this.updateSettings({ solo: { ...this.settings.solo, name: mine.name, characterId: mine.characterId, colorId: mine.colorId } });
    const game = new GameScreen(
      state,
      {
        settings: () => this.settings,
        updateSettings: (p) => this.updateSettings(p),
        exit: () => this.leaveNet(),
        netLeave: () => this.exitToHome(),
        isHost: () => !!session.hub,
        gameOver: (s) => void this.finishNet(s),
      },
      0,
      { client: session.client, myId },
    );
    this.mount(game.el);
    this.game = game;
    void game.start(fresh);
  }

  private async finishNet(state: GameState): Promise<void> {
    const sc = scores(state, RULES);
    const history = await loadHistory();
    history.unshift({
      date: new Date().toISOString(),
      game: 'vila',
      players: state.players.map((p, i) => ({ name: p.name, characterId: p.characterId, colorId: p.colorId, score: sc[i], bot: p.bot })),
      winners: winners(state, RULES),
    });
    await saveJSON('history', history.slice(0, 50));
    const s = this.net;
    if (!s) return;
    // Quem manda na sala (o primeiro da lista) pode chamar todos para jogar de novo.
    const again = s.client.isLeader || !!s.hub ? () => s.client.rematch() : null;
    this.mount(endScreen(state, RULES, again, () => this.leaveNet()));
    this.endShown = s;
  }

  /**
   * Sair da sala/partida. Na partida já começada a vaga fica guardada (o computador joga) e
   * dá para voltar depois; na sala de espera, a vaga é liberada.
   * Se este aparelho cuida da sala, ele continua cuidando dela e passa a assistir.
   */
  /**
   * Engrenagem: "Sair do jogo" é sempre voltar para a tela inicial, num toque só. Quem cuida da
   * sala fecha a sala ao sair (a sala vive neste aparelho, então não dá para sair e deixá-la de pé).
   */
  private exitToHome(): void {
    const s = this.net;
    const over = s?.client.state?.phase.kind === 'over' || s?.client.mini?.phase.kind === 'over';
    const emPartida = !!s?.client.state || !!s?.client.mini;
    // Sem partida rolando (sala de espera ou pódio) não há vaga para guardar: quem cuida da
    // sala fecha a sala, os outros só saem.
    if (s?.hub && (!emPartida || over)) return this.closeRoom();
    if (s?.hub) {
      // A sala vive neste aparelho: ele continua servindo os amigos com o jogo na tela inicial,
      // e o computador joga a vaga daqui até a pessoa voltar.
      s.away = true;
      s.client.forfeit();
      this.endShown = null;
      void this.showHome();
      return;
    }
    this.leaveNet();
  }

  /** Voltou para a partida que estava rolando: a vaga sai do computador e volta para cá. */
  private backToRoom(s: NetSession): void {
    if (this.net !== s) return void this.showHome();
    s.away = false;
    s.hello?.();
    const over = s.client.state?.phase.kind === 'over' || s.client.mini?.phase.kind === 'over';
    if (over || (!s.client.state && !s.client.mini)) return this.showLobby(s);
    if (s.client.mini) return this.playMiniNet(s);
    if (s.client.state) this.playNetGame(s, s.client.state, false);
  }

  private leaveNet(): void {
    const s = this.net;
    // A sala vive no aparelho de quem a criou: ele não "sai" dela, fecha. Quem quer só dar uma
    // saída da partida usa a engrenagem, que passa pelo exitToHome e deixa a sala de pé.
    if (s?.hub) return this.closeRoom();
    const over = s?.client.state?.phase.kind === 'over' || s?.client.mini?.phase.kind === 'over';
    // Saiu de uma partida que está rolando: a vaga fica guardada, então o aparelho lembra a sala
    // e a tela inicial mostra "Voltar para a sala".
    const canReturn = !!s && !!s.target && !over && (!!s.client.state || !!s.client.mini);
    if (!canReturn) void removeKey('lastRoom');
    this.net = null;
    if (s) {
      s.client.forfeit();
      s.client.leave();
    }
    this.applyAudio();
    void this.showHome();
  }

  /** Este aparelho recebeu a sala: abre o servidor aqui e todos vêm para cá. */
  private async takeOver(s: NetSession, snap: import('../net/protocol').HostSnapshot): Promise<void> {
    try {
      const hub = HostHub.fromSnapshot(snap, RULES);
      const { address } = await s.lan.host(hub.host.room, hub);
      s.client.hostReady(address); // avisa o anfitrião antigo (ele manda todos para cá)
      s.hub = hub;
      s.address = address;
      s.password = snap.password;
      s.client.relink(hub.localLink());
      s.hello?.();
      if (this.lobbyShown === s) this.showLobby(s);
      this.notice('Agora este aparelho cuida da sala. Não feche o app enquanto os amigos jogam!');
    } catch {
      /* não deu para abrir aqui: o anfitrião antigo continua com a sala */
    }
  }

  /** A sala mudou de aparelho: reconecta no novo endereço (algumas tentativas). */
  private async followRoom(s: NetSession, address: string): Promise<void> {
    if (s.hub) return; // sou eu o novo anfitrião
    const found = parseAddress(address);
    if (!found) return;
    for (let i = 0; i < 6; i++) {
      try {
        const link = await s.lan.connect(found.host, found.port);
        s.client.relink(link);
        s.hello?.();
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    if (this.net !== s) return;
    this.net = null;
    void this.showHome();
    this.notice('Não consegui chegar na sala nova. Confira o Wi-Fi.');
  }

  /** A ligação caiu: tenta voltar para a mesma sala (e a mesma vaga) por até ~40 s. */
  private async reconnect(s: NetSession): Promise<void> {
    if (!s.target || s.reconnecting) return;
    s.reconnecting = true;
    const wait = h('div', { class: 'overlay notice reconnecting' }, h('div', { class: 'modal' }, h('div', { class: 'gate-text big searching' }, 'Reconectando…'), h('div', { class: 'adult-hint' }, 'O Wi-Fi caiu. Voltando para a mesma vaga.'), button('Desistir', () => {
      s.reconnecting = false;
    }, 'small-btn ghost', 'Desistir')));
    this.stage.append(wait);
    for (let i = 0; i < 20 && s.reconnecting && this.net === s; i++) {
      try {
        const link = await s.lan.connect(s.target.host, s.target.port);
        s.client.relink(link);
        s.hello?.();
        wait.remove();
        s.reconnecting = false;
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
    wait.remove();
    s.reconnecting = false;
    if (this.net !== s) return;
    this.net = null;
    s.client.giveUp();
    this.applyAudio();
    void this.showHome();
    this.notice('Não deu para voltar agora. Na tela inicial, toque em "Voltar para a sala" quando o Wi-Fi voltar.');
  }

  /** Só o anfitrião: fecha a sala para todos. */
  private closeRoom(): void {
    const s = this.net;
    this.net = null;
    void removeKey('lastRoom');
    if (s) {
      s.hub?.host.close();
      s.client.leave();
      void s.lan.stopHost();
    }
    this.applyAudio();
    void this.showHome();
  }

  /** Aviso simples com um botão grande de OK. */
  private notice(text: string): void {
    const ov = h('div', { class: 'overlay notice' }, h('div', { class: 'modal' }, h('div', { class: 'gate-text big' }, text), button('OK', () => ov.remove(), 'small-btn', 'OK')));
    setTimeout(() => this.stage.append(ov), 50);
  }

  private newGame(r: SetupResult): void {
    if (r.pick.game !== 'vila') {
      this.updateSettings({ solo: r.solo, difficulty: r.pick.difficulty, rounds: r.pick.rounds });
      void this.playMiniSolo(r);
      return;
    }
    this.updateSettings({ config: r.config, solo: r.solo, rentExtra: r.config.rentExtra });
    const setups = r.players.map((p, i) => ({ id: `p${i + 1}`, name: p.name, characterId: p.characterId, colorId: p.colorId, bot: !!p.bot }));
    // Quem começa é sorteado, pulando quem já começou (ninguém começa duas vezes seguidas).
    const { index, past } = pickStarter(setups.map((s) => s.id), this.soloStarters);
    this.soloStarters = past;
    const state = createGame(setups, r.config, RULES, randomSeed(), index);
    this.playGame(state, 0, true);
  }

  private playGame(state: GameState, elapsedMs: number, fresh: boolean): void {
    const game = new GameScreen(state, {
      settings: () => this.settings,
      updateSettings: (p) => this.updateSettings(p),
      exit: () => void this.showHome(),
      gameOver: (s) => void this.finish(s),
    }, elapsedMs);
    this.mount(game.el);
    this.game = game;
    void game.start(fresh);
  }

  private async finish(state: GameState): Promise<void> {
    const sc = scores(state, RULES);
    const history = await loadHistory();
    history.unshift({
      date: new Date().toISOString(),
      game: 'vila',
      players: state.players.map((p, i) => ({ name: p.name, characterId: p.characterId, colorId: p.colorId, score: sc[i], bot: p.bot })),
      winners: winners(state, RULES),
    });
    await saveJSON('history', history.slice(0, 50));
    this.mount(
      endScreen(
        state,
        RULES,
        () =>
          this.newGame({
            players: state.players.map((p) => ({ name: p.name, characterId: p.characterId, colorId: p.colorId ?? '', bot: p.bot })),
            config: this.settings.config,
            solo: this.settings.solo,
            pick: { game: 'vila', difficulty: 'passos', rounds: 1 },
          }),
        () => void this.showHome(),
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // Jogos novos da coleção (Bicho Baralho...)

  /** Sozinho: uma sala só neste aparelho; os bichinhos do computador ocupam as outras vagas. */
  private async playMiniSolo(r: SetupResult): Promise<void> {
    this.closeSolo();
    const kid = r.players.find((p) => !p.bot) ?? r.players[0];
    const hub = new HostHub({
      room: { name: 'Sozinho', locked: false },
      config: { endMode: 'broke', laps: 3, minutes: 12, doublesRollAgain: true, game: r.pick.game, difficulty: r.pick.difficulty, rounds: r.pick.rounds },
      rules: RULES,
      starters: this.soloStarters,
    });
    this.soloHub = hub;
    const client = new RoomClient(hub.localLink());
    await new Promise<void>((done) => {
      const off = client.on('welcome', () => {
        off();
        done();
      });
      client.hello('este-aparelho', { name: kid.name, characterId: kid.characterId, colorId: kid.colorId });
    });
    for (const b of r.players.filter((p) => p.bot)) hub.host.addBot({ name: '', characterId: b.characterId, colorId: b.colorId });
    client.on('view', ({ first }) => {
      if (!first || this.soloHub !== hub) return;
      this.showMini(r.pick.game, {
        client,
        onExit: () => void this.showHome(),
        exitNote: () => 'A casinha volta para a tela inicial e a partida acaba.',
        onOver: (view) => void this.finishMini(r.pick.game, view, () => void this.playMiniSolo(r), () => void this.showHome()),
      });
    });
    hub.host.start();
    this.soloStarters = hub.host.starters;
  }

  private closeSolo(): void {
    this.soloHub?.host.close();
    this.soloHub = null;
  }

  /** Em rede: a partida de um jogo novo começou (ou este aparelho voltou para ela). */
  private playMiniNet(session: NetSession): void {
    // A tela que chegou já diz qual jogo é; a configuração da sala pode nem ter chegado ainda
    // em quem está voltando para uma partida que começou sem ele na tela.
    const game = session.client.mini?.game ?? session.client.config?.game ?? 'vila';
    this.showMini(game, {
      client: session.client,
      onExit: () => this.exitToHome(),
      exitNote: () =>
        session.hub
          ? 'O computador joga por você e a sala continua neste aparelho. É só não fechar o jogo.'
          : 'O computador joga por você, e você pode voltar quando quiser.',
      onOver: (view) => {
        const again = session.client.isLeader || !!session.hub ? () => session.client.rematch() : null;
        // Marcar DEPOIS de montar o pódio: finishMini é assíncrono e o mount() zera o endShown.
        // Sem isto, "Jogar de novo" voltava a sala para a espera e a tela ficava parada no pódio.
        void this.finishMini(game, view, again, () => this.leaveNet()).then(() => {
          if (this.net === session) this.endShown = session;
        });
      },
    });
  }

  private showMini(game: GameId, hooks: MiniHooks): void {
    const screen = miniScreen(game, hooks);
    if (!screen) return;
    this.mount(screen.el);
    this.miniShown = screen;
  }

  /** Fim de um jogo novo: histórico e pódio. */
  private async finishMini(game: GameId, view: MiniView, again: (() => void) | null, home: () => void): Promise<void> {
    const { players, winners: win } = finalScores(view);
    const history = await loadHistory();
    history.unshift({
      date: new Date().toISOString(),
      game,
      players: players.map((p) => ({ name: p.name, characterId: p.characterId, colorId: p.colorId, score: p.score, bot: p.bot })),
      winners: players.flatMap((p, i) => (win.includes(p.id) ? [i] : [])),
    });
    await saveJSON('history', history.slice(0, 50));
    this.mount(podiumScreen(players, win, scoreIcon(game), again, home));
  }

}
