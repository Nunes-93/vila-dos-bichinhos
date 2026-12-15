// Tela da partida: despacha ações para o motor e "encena" os eventos devolvidos
// (pulos, moedinhas voando, cartas, narração) antes de pedir a próxima ação.

import { openingEvents, reduce } from '../../engine/engine';
import type { Action, DicePair, GameEvent, GameState, Rules } from '../../engine/types';
import type { RoomClient } from '../../net/client';
import { botDecision } from '../../engine/bot';
import { BOARD } from '../../data/board';
import { CARDS } from '../../data/cards';
import { look } from '../look';
import { squareArtFor } from '../../art';
import { cardArt } from '../../art/cards';
import { check, coin, cross, dieFace, flag, gear, home, note, robot, star } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { speak } from '../../audio/speech';
import type { Settings } from '../../storage/storage';
import { button, center, h, svg, wait } from '../dom';
import { holdToOpen } from '../screens/adult-gate';
import { say } from '../phrases';
import { BoardView } from './board-view';
import { diceResult, remoteDice, virtualDice } from './dice-ui';
import { bump, celebrate, confetti, flyCoins, wave } from './fx';
import { coinCount, Overlays, type Who } from './overlays';
import { Panels } from './panels';

export const RULES: Rules = { board: BOARD, cards: CARDS };

export interface GameHooks {
  settings: () => Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  save: (state: GameState, elapsedMs: number) => void;
  exit: () => void;
  /** Rede: sair da partida (perde tudo; a partida continua para os outros). */
  netLeave?: () => void;
  /** Rede, só no aparelho que criou a sala: fecha a sala para todos. */
  closeRoom?: () => void;
  /** Rede: este aparelho cuida da sala agora? (muda se a sala passar para outro aparelho) */
  isHost?: () => boolean;
  gameOver: (state: GameState) => void;
}

/** Partida em rede: as jogadas vão para o anfitrião e o estado volta para todos. */
export interface NetGame {
  client: RoomClient;
  myId: string;
}

export class GameScreen {
  readonly el: HTMLElement;
  private updates: { state: GameState; events: GameEvent[] }[] = [];
  private pumping = false;
  private unsubscribe: (() => void)[] = [];
  private state: GameState;
  private board: BoardView;
  private panels: Panels;
  private overlays: Overlays;
  private action: HTMLElement;
  private timerEl: HTMLElement;
  private busy = false;
  private destroyed = false;
  private coinsView: number[];
  private jumping = false;
  private flying = false;
  /** Em rede: dados de quem está jogando em outro aparelho (rolam quando a jogada chega). */
  private remote: { player: number; start: () => void; roll: (d: DicePair) => Promise<void> } | null = null;
  private clock = 0;
  private elapsed: number;
  private pendingTimeUp = false;

  constructor(state: GameState, private hooks: GameHooks, elapsedMs = 0, private net?: NetGame) {
    this.state = state;
    this.elapsed = elapsedMs;
    this.coinsView = state.players.map((p) => p.coins);
    this.board = new BoardView(state);
    this.panels = new Panels(state);
    this.panels.sync(state);

    this.action = h('div', { class: 'action' });
    // Menu do adulto: segurar a engrenagem por 3 segundos.
    const menuBtn = h('button', { class: 'btn corner-btn menu-btn', type: 'button', 'aria-label': 'Menu do adulto (segure)', html: svg(gear) });
    holdToOpen(menuBtn, () => this.openMenu());
    this.timerEl = h('div', { class: 'timer hidden' });
    this.board.center.append(this.panels.el, this.action, menuBtn, this.timerEl);

    const overlayLayer = h('div', { class: 'overlay-layer' });
    this.overlays = new Overlays(overlayLayer);
    this.el = h('div', { class: 'screen game-screen' }, this.board.el, overlayLayer);

    this.board.setCurrent(state.current);
    this.panels.setCurrent(state.current);
    if (net) {
      // Cada atualização do anfitrião entra na fila e é animada na ordem.
      this.unsubscribe.push(
        net.client.on('update', (u) => {
          this.updates.push({ state: u.state, events: u.events });
          void this.pump();
        }),
        // Outro jogador tocou nos dados: os dados dele rolam aqui também (o resultado vem depois).
        net.client.on('rolling', (playerId) => {
          if (this.remote && this.state.players[this.remote.player]?.id === playerId) this.remote.start();
        }),
        net.client.on('refused', () => {
          if (this.pumping) return;
          this.busy = false;
          this.renderPhase();
        }),
      );
    }
    if (state.config.endMode === 'time' && !net) {
      this.timerEl.classList.remove('hidden');
      this.clock = window.setInterval(() => this.tick(), 1000);
      this.updateTimer();
    }
  }

  /** Começa a partida (nova) ou retoma uma partida salva. */
  async start(fresh: boolean): Promise<void> {
    if (fresh) {
      this.busy = true;
      await this.play(openingEvents(this.state));
      this.busy = false;
    }
    this.renderPhase();
  }

  destroy(): void {
    this.destroyed = true;
    for (const off of this.unsubscribe) off();
    clearInterval(this.clock);
    this.el.remove();
  }

  // -------------------------------------------------------------------------

  private async dispatch(action: Action): Promise<void> {
    if (this.busy || this.destroyed) return;
    this.busy = true;
    if (this.net) {
      // Em rede, quem aplica a regra é o anfitrião; a resposta chega como atualização.
      this.net.client.act(action);
      return;
    }
    try {
      await this.apply(action);
      if (this.pendingTimeUp && this.state.phase.kind !== 'over') {
        this.pendingTimeUp = false;
        await this.apply({ type: 'timeUp' });
      }
    } catch (err) {
      console.warn('Ação recusada pelo motor:', err);
    } finally {
      this.busy = false;
    }
    if (!this.destroyed) this.renderPhase();
  }

  /** Rede: anima as atualizações do anfitrião, uma de cada vez, na ordem. */
  private async pump(): Promise<void> {
    if (this.pumping) return;
    this.pumping = true;
    this.busy = true;
    while (this.updates.length && !this.destroyed) {
      const u = this.updates.shift()!;
      this.overlays.clear();
      this.state = u.state;
      await this.play(u.events);
      this.coinsView = u.state.players.map((p) => p.coins);
      this.panels.sync(u.state);
      this.board.syncOwners(u.state);
      u.state.players.forEach((p, i) => {
        this.board.placePawn(i, p.position);
        this.board.setOut(i, !!p.out);
      });
    }
    this.pumping = false;
    this.busy = false;
    if (!this.destroyed) this.renderPhase();
  }

  private async apply(action: Action): Promise<void> {
    const { state, events } = reduce(this.state, action, RULES);
    this.state = state;
    this.hooks.save(state, this.elapsed);
    await this.play(events);
    // Corrige qualquer diferença entre a animação e o estado real.
    this.coinsView = state.players.map((p) => p.coins);
    this.panels.sync(state);
    this.board.syncOwners(state);
    state.players.forEach((p, i) => this.board.placePawn(i, p.position));
  }

  private renderPhase(): void {
    const s = this.state;
    const p = s.players[s.current];
    const ch = look(p);
    this.overlays.clear();
    // Em rede, quem decide pelo computador é o anfitrião; aqui só se joga a própria vez.
    const bot = !this.net && !!p.bot;
    const decision = bot ? botDecision(s, RULES) : null;
    this.remote = null;
    if (this.net && s.phase.kind !== 'over' && p.id !== this.net.myId) {
      const watching = !s.players.some((x) => x.id === this.net!.myId && !x.out);
      // Vez de outro aparelho: os mesmos dados dele aparecem aqui (sem toque) e rolam junto.
      const dice = s.phase.kind === 'roll' ? remoteDice({ color: ch.color, dot: ch.dot }, s.lastDice ?? undefined) : null;
      if (dice) this.remote = { player: s.current, start: dice.start, roll: dice.roll };
      this.setAction(
        this.hero(s.current),
        ...(dice ? [dice.el] : []),
        ...(watching ? [h('div', { class: 'watch-note' }, this.hooks.isHost?.() ? 'Você está assistindo. Este aparelho cuida da sala: não feche o app.' : 'Você está assistindo.')] : []),
      );
      // Todo mundo vê a mesma tela: a janela da decisão dele abre aqui também, só para olhar.
      this.mirror(s);
      return;
    }
    switch (s.phase.kind) {
      case 'roll': {
        const colors = { color: ch.color, dot: ch.dot };
        const roll = (d: DicePair) => void this.dispatch({ type: 'roll', dice: d });
        // Em rede, avisa os outros aparelhos para os dados rolarem juntos.
        const started = this.net ? () => this.net!.client.rolling() : undefined;
        const dice = virtualDice(colors, roll, bot ? 1500 : 0, started, s.lastDice ?? undefined);
        this.setAction(this.hero(s.current), dice);
        break;
      }
      case 'buy': {
        const square = s.phase.square;
        const sq = BOARD[square];
        this.setAction(this.hero(s.current));
        const auto = decision ? decision.type === 'buy' : undefined;
        void this.overlays.buy(sq, sq.cost ?? 0, auto).then((yes) => this.dispatch({ type: yes ? 'buy' : 'skip' }));
        break;
      }
      case 'gift': {
        this.setAction(this.hero(s.current));
        const friends = this.who().filter((w) => w.index !== s.current && !s.players[w.index].out);
        const auto = decision?.type === 'gift' ? decision.to : undefined;
        void this.overlays.gift(friends, squareArtFor('gift'), auto).then((to) => this.dispatch({ type: 'gift', to }));
        break;
      }
      case 'debt': {
        const phase = s.phase;
        this.setAction(this.hero(s.current));
        const places = s.owners.flatMap((o, i) => (o === p.id ? [{ square: BOARD[i], index: i, color: ch.color }] : []));
        const auto = decision?.type === 'sell' ? decision.squares : undefined;
        void this.overlays.debt(places, s.players[phase.creditor], phase.amount, p.coins, auto).then((squares) => this.dispatch({ type: 'sell', squares }));
        break;
      }
      case 'over':
        this.hooks.gameOver(s);
        break;
    }
  }

  /**
   * Em rede, na vez de outro aparelho: abre aqui a MESMA janela que ele está vendo (comprar,
   * presente, dívida), sem toque e sem fechar. Todo mundo acompanha a decisão e espera junto.
   */
  private mirror(s: GameState): void {
    const p = s.players[s.current];
    const who = { characterId: p.characterId, colorId: p.colorId };
    switch (s.phase.kind) {
      case 'buy': {
        const sq = BOARD[s.phase.square];
        void this.overlays.buy(sq, sq.cost ?? 0, undefined, who);
        break;
      }
      case 'gift': {
        const friends = this.who().filter((w) => w.index !== s.current && !s.players[w.index].out);
        void this.overlays.gift(friends, squareArtFor('gift'), undefined, who);
        break;
      }
      case 'debt': {
        const phase = s.phase;
        const places = s.owners.flatMap((o, i) => (o === p.id ? [{ square: BOARD[i], index: i, color: look(p).color }] : []));
        void this.overlays.debt(places, s.players[phase.creditor], phase.amount, p.coins, undefined, who);
        break;
      }
    }
  }

  /** O personagem comemora no painel, no peão e (se for a vez dele) no centro. */
  private party(i: number, ms = 1900): void {
    const id = this.state.players[i].characterId;
    celebrate(this.panels.avatar(i), id, ms);
    celebrate(this.board.pawn(i).querySelector('.pawn-body'), id, ms);
    if (i === this.state.current) celebrate(this.action.querySelector('.hero'), id, ms);
  }

  private setAction(...children: HTMLElement[]): void {
    this.action.replaceChildren(...children);
  }

  private hero(i: number): HTMLElement {
    const p = this.state.players[i];
    const ch = look(p);
    // Tocar no personagem: ele dá um pulinho.
    const el = button(svg(ch.art, 'character'), () => void bump(el, 'bump', 400), 'hero', look(p).name);
    el.style.setProperty('--pc', ch.color);
    if (p.name.trim()) el.append(h('div', { class: 'hero-name' }, p.name.trim()));
    if (p.bot) el.append(h('div', { class: 'bot-badge', html: svg(robot) }));
    return el;
  }

  private who(): Who[] {
    // Quem saiu da partida não aparece nas cartas nem no presente.
    return this.state.players.flatMap((p, index) => (p.out ? [] : [{ index, characterId: p.characterId, colorId: p.colorId }]));
  }

  private tick(): void {
    if (document.hidden || this.destroyed || this.state.phase.kind === 'over') return;
    this.elapsed += 1000;
    this.updateTimer();
    const limit = this.state.config.minutes * 60_000;
    if (this.elapsed >= limit && !this.state.finalRound && !this.pendingTimeUp) {
      this.pendingTimeUp = true;
      if (!this.busy && this.state.phase.kind === 'roll') {
        // Ninguém jogando agora: anuncia já, sem esperar a próxima ação.
        this.busy = true;
        this.pendingTimeUp = false;
        void this.apply({ type: 'timeUp' })
          .catch((e) => console.warn(e))
          .finally(() => {
            this.busy = false;
            if (!this.destroyed) this.renderPhase();
          });
      }
    }
    if (this.elapsed % 10_000 === 0) this.hooks.save(this.state, this.elapsed);
  }

  private updateTimer(): void {
    const limit = this.state.config.minutes * 60_000;
    const frac = Math.min(1, this.elapsed / limit);
    this.timerEl.style.setProperty('--frac', String(frac));
  }

  // -------------------------------------------------------------------------
  // Encenação dos eventos

  private async play(events: GameEvent[]): Promise<void> {
    for (const ev of events) {
      if (this.destroyed) return;
      await this.playOne(ev);
    }
  }

  private bank(): { x: number; y: number } {
    return center(this.action);
  }

  private setCoins(i: number, delta: number): void {
    this.coinsView[i] = Math.max(0, this.coinsView[i] + delta);
    this.panels.setCoins(i, this.coinsView[i], delta >= 0 ? 'up' : 'down');
  }

  private async playOne(ev: GameEvent): Promise<void> {
    const s = this.state;
    const P = (i: number) => s.players[i];
    const color = (i: number) => look(P(i)).color;

    switch (ev.type) {
      case 'turnStart': {
        this.board.setCurrent(ev.player);
        this.panels.setCurrent(ev.player);
        this.setAction(this.hero(ev.player));
        void bump(this.panels.panel(ev.player), 'bump', 700);
        wave(this.action.querySelector('.hero'));
        wave(this.panels.avatar(ev.player));
        // Dois do mesmo bichinho? A voz diz a cor também.
        const twin = !P(ev.player).name.trim() && s.players.filter((x) => x.characterId === P(ev.player).characterId).length > 1;
        await speak(say.turn(P(ev.player), twin), { interrupt: true });
        break;
      }
      case 'rolled': {
        const ch = look(P(ev.player));
        const remote = this.remote?.player === ev.player ? this.remote : null;
        this.remote = null;
        if (remote) await remote.roll(ev.dice);
        this.setAction(this.hero(ev.player), diceResult(ev.dice, { color: ch.color, dot: ch.dot }, ev.total));
        await Promise.race([speak(say.rolled(ev.dice[0], ev.dice[1], ev.total), { interrupt: true }), wait(4000)]);
        if (ev.double) {
          this.party(ev.player);
          await this.overlays.double(ev.dice, ch.color, ch.dot, ev.bonus);
        }
        break;
      }
      case 'rocket':
        sfx.rocket();
        this.flying = true;
        await this.board.rocketTo(ev.player, ev.to);
        break;
      case 'step': {
        if (this.flying) break; // já chegou voando
        sfx.hop(ev.count);
        await Promise.all([this.board.hop(ev.player, ev.to, ev.count, this.jumping), wait(120)]);
        break;
      }
      case 'passStart': {
        const flight = flyCoins(this.board.cell(0), this.panels.coinTarget(ev.player), ev.amount);
        this.party(ev.player);
        this.panels.setLaps(ev.player, ev.lap);
        await Promise.all([flight, speak(say.passStart(ev.amount))]);
        this.setCoins(ev.player, ev.amount);
        // Modo por voltas: avisa quantas voltas faltam para esse jogador.
        const total = s.config.endMode === 'laps' ? s.config.laps : 0;
        if (total && ev.lap < total) await speak(say.lapsLeft(total - ev.lap));
        break;
      }
      case 'blockedAtStart':
        this.board.hideCount(ev.player);
        await speak(say.blockedAtStart);
        break;
      case 'landed':
        this.jumping = false;
        this.flying = false;
        this.board.hideCount(ev.player);
        sfx.land();
        await bump(this.board.cell(ev.square), 'bump', 350);
        break;
      case 'offerBuy':
      case 'askGift':
        break;
      case 'cantAfford': {
        const sq = BOARD[ev.square];
        await this.overlays.banner([this.placeTile(ev.square), coinCount(ev.cost, 'faded')], say.cantAfford(sq, ev.cost));
        break;
      }
      case 'bought': {
        const sq = BOARD[ev.square];
        this.setCoins(ev.player, -ev.cost);
        await this.overlays.purchase(P(ev.player), sq, ev.cost, say.bought(sq, P(ev.player)));
        this.board.setOwner(ev.square, color(ev.player), true);
        this.panels.setPlaces(ev.player, s.owners.filter((o) => o === P(ev.player).id).length);
        this.party(ev.player);
        break;
      }
      case 'declined':
        await speak(say.declined);
        break;
      case 'ownPlace':
        sfx.good();
        await this.overlays.banner([this.placeTile(ev.square, color(ev.player))], say.ownPlace(BOARD[ev.square]), { tone: 'good' });
        break;
      case 'rent': {
        const sq = BOARD[ev.square];
        const content = [
          this.placeTile(ev.square, color(ev.to)),
          h(
            'div',
            { class: 'pay-row' },
            this.avatarEl(ev.from),
            coinCount(ev.paid + ev.fromBank),
            h('div', { class: 'arrow', html: '➜' }),
            this.avatarEl(ev.to),
          ),
        ];
        const from = ev.paid > 0 ? this.panels.coinTarget(ev.from) : this.bank();
        const speech = say.rent(sq, P(ev.to), ev.paid + ev.fromBank);
        const flight = (async () => {
          await wait(900);
          await flyCoins(from, this.panels.coinTarget(ev.to), ev.paid + ev.fromBank);
          if (ev.paid) this.setCoins(ev.from, -ev.paid);
          this.setCoins(ev.to, ev.paid + ev.fromBank);
          this.party(ev.to);
        })();
        await Promise.all([this.overlays.banner(content, speech, { tone: 'info', minMs: 2200 }), flight]);
        if (ev.fromBank > 0) await speak(say.rentBank);
        break;
      }
      case 'debt': {
        sfx.bad();
        const content = [
          this.placeTile(ev.square, color(ev.creditor)),
          h('div', { class: 'pay-row' }, this.avatarEl(ev.player), coinCount(ev.amount, 'faded'), h('div', { class: 'arrow', html: '➜' }), this.avatarEl(ev.creditor)),
        ];
        await this.overlays.banner(content, say.debt(BOARD[ev.square], P(ev.player), P(ev.creditor), ev.amount), { tone: 'info', minMs: 2600 });
        break;
      }
      case 'sold': {
        this.board.setOwner(ev.square, null, false);
        this.panels.setPlaces(ev.player, s.owners.filter((o) => o === P(ev.player).id).length);
        await Promise.all([flyCoins(this.board.cell(ev.square), this.panels.coinTarget(ev.player), ev.value), speak(say.sold(BOARD[ev.square], ev.value))]);
        this.setCoins(ev.player, ev.value);
        break;
      }
      case 'left': {
        for (const sq of ev.freed) this.board.setOwner(sq, null, false);
        this.panels.setPlaces(ev.player, 0);
        this.coinsView[ev.player] = 0;
        this.panels.setCoins(ev.player, 0);
        this.panels.setOut(ev.player, true);
        this.board.setOut(ev.player, true);
        await this.overlays.banner(
          [h('div', { class: 'final-row' }, this.avatarEl(ev.player), h('div', { class: 'fx-icon', html: svg(home) }))],
          say.left(P(ev.player), ev.remaining),
          { tone: 'info', minMs: 2600 },
        );
        break;
      }
      case 'bankrupt': {
        sfx.good();
        if (ev.coins > 0) {
          await flyCoins(this.panels.coinTarget(ev.player), this.panels.coinTarget(ev.creditor), ev.coins);
          this.setCoins(ev.player, -ev.coins);
          this.setCoins(ev.creditor, ev.coins);
        }
        // Os lugares de quem saiu voltam para o jogo.
        for (const sq of ev.freed) this.board.setOwner(sq, null, false);
        this.panels.setPlaces(ev.player, 0);
        this.panels.setOut(ev.player, true);
        this.board.setOut(ev.player, true);
        // Saída alegre: o bichinho acena e comemora com estrelinhas (nada triste).
        const cheer = this.avatarEl(ev.player);
        cheer.classList.add('cheer');
        celebrate(cheer, P(ev.player).characterId, 0);
        confetti(40, 2200);
        await this.overlays.banner(
          [h('div', { class: 'final-row' }, h('div', { class: 'fx-icon star-l', html: svg(star) }), cheer, h('div', { class: 'fx-icon star-r', html: svg(star) }))],
          say.bankrupt(P(ev.player), ev.remaining),
          { tone: 'good', minMs: 3200 },
        );
        break;
      }
      case 'card': {
        const card = CARDS.find((c) => c.id === ev.cardId)!;
        // Carta de outro aparelho (rede) ou do computador: mostra rapidinho, sem esperar o ✔.
        const remote = !!this.net && P(ev.player).id !== this.net.myId;
        await this.overlays.card(card, this.who(), ev.player, P(ev.player).bot || remote ? 1800 : 5500);
        break;
      }
      case 'coins':
        if (ev.delta > 0) {
          this.party(ev.player);
          await flyCoins(this.bank(), this.panels.coinTarget(ev.player), ev.delta);
        }
        else await flyCoins(this.panels.coinTarget(ev.player), this.bank(), -ev.delta, { sound: 'lose' });
        this.setCoins(ev.player, ev.delta);
        break;
      case 'escaped':
        sfx.good();
        await this.overlays.banner([h('div', { class: 'big-icon', html: svg(cardArt.cofrinho ?? coin) })], say.escaped, { tone: 'good' });
        break;
      case 'transfer': {
        if (ev.paid) {
          await flyCoins(this.panels.coinTarget(ev.from), this.panels.coinTarget(ev.to), ev.paid);
          this.setCoins(ev.from, -ev.paid);
          this.setCoins(ev.to, ev.paid);
        }
        if (ev.fromBank) {
          await Promise.all([flyCoins(this.bank(), this.panels.coinTarget(ev.to), ev.fromBank), speak(say.bankHelped)]);
          this.setCoins(ev.to, ev.fromBank);
        }
        break;
      }
      case 'jump':
        sfx.boing();
        this.jumping = true;
        await this.overlays.banner([h('div', { class: 'big-icon', html: svg(squareArtFor('jump')) })], say.jump(ev.steps), { tone: 'good', minMs: 1200 });
        break;
      case 'gift':
        this.party(ev.to);
        await Promise.all([flyCoins(this.bank(), this.panels.coinTarget(ev.to), ev.amount), speak(say.gift(P(ev.to)))]);
        this.setCoins(ev.to, ev.amount);
        break;
      case 'dance':
        await this.overlays.dance(s.players);
        await Promise.all([flyCoins(this.bank(), this.panels.coinTarget(ev.player), ev.amount), speak(say.danceCoin)]);
        this.setCoins(ev.player, ev.amount);
        break;
      case 'rollAgain': {
        const ch = look(P(ev.player));
        const d = s.lastDice ?? [1, 1];
        await this.overlays.banner(
          [h('div', { class: 'double-dice' }, h('div', { class: 'fx-icon', html: svg(dieFace(d[0], ch.color, ch.dot)) }), h('div', { class: 'fx-icon', html: svg(dieFace(d[1], ch.color, ch.dot)) }))],
          say.rollAgain,
          { tone: 'good', minMs: 1200 },
        );
        break;
      }
      case 'finalRound':
        await this.overlays.finalRound(say.finalRoundTime, s.players);
        break;
      case 'finished': {
        this.board.hideCount(ev.player);
        this.panels.setFinished(ev.player, true);
        sfx.fanfare();
        confetti(60, 2200);
        this.party(ev.player, 2600);
        await this.overlays.banner(
          [h('div', { class: 'final-row' }, this.avatarEl(ev.player), h('div', { class: 'fx-icon finish', html: svg(squareArtFor('start')) }))],
          say.finished(P(ev.player), ev.remaining),
          { tone: 'good', minMs: 2400 },
        );
        break;
      }
      case 'gameOver':
        // Festa de fim de jogo; depois renderPhase('over') leva para as torres de moedas.
        await this.overlays.gameOver(s.players);
        break;
    }
  }

  private placeTile(square: number, ownerColor?: string): HTMLElement {
    const sq = BOARD[square];
    const tile = h('div', { class: `place-tile kind-${sq.kind}` }, h('div', { class: 'place-art', html: svg(squareArtFor(sq.art)) }));
    if (ownerColor) {
      tile.style.setProperty('--owner', ownerColor);
      tile.classList.add('owned');
      tile.append(h('div', { class: 'tile-flag', html: svg(flag(ownerColor)) }));
    }
    return tile;
  }

  private avatarEl(i: number): HTMLElement {
    const ch = look(this.state.players[i]);
    const el = h('div', { class: 'mini-avatar', html: svg(ch.art, 'character') });
    el.style.setProperty('--pc', ch.color);
    return el;
  }

  // -------------------------------------------------------------------------
  // Menu do adulto (abre segurando a engrenagem)

  private openMenu(): void {
    sfx.tap();
    const layer = this.el.querySelector('.overlay-layer') as HTMLElement;
    const soundBtn = button(h('div', { class: 'opt-inner', html: svg(note) }, h('span', {}, 'Sons')), () => {
      this.hooks.updateSettings({ sound: !this.hooks.settings().sound });
      refresh();
    }, 'opt-btn', 'Sons');
    const refresh = () => soundBtn.classList.toggle('on', this.hooks.settings().sound);
    refresh();
    const closeBtn = button(svg(check), () => ov.remove(), 'icon-btn ok-btn', 'Continuar jogando');
    const iAmOut = !!this.net && !this.state.players.some((p) => p.id === this.net!.myId && !p.out);
    const exitBtn = button(svg(home), () => {
      if (!this.net) {
        ov.remove();
        this.hooks.save(this.state, this.elapsed);
        return this.hooks.exit();
      }
      // Rede: sair perde tudo; pede confirmação.
      const question = iAmOut
        ? this.hooks.isHost?.()
          ? 'Fechar a sala? A partida acaba para todos.'
          : 'Sair da sala?'
        : 'Sair da partida? Você perde tudo e os seus lugares voltam para a cidade. A partida continua para os amigos.';
      const confirm = h(
        'div',
        { class: 'overlay' },
        h(
          'div',
          { class: 'modal confirm-modal' },
          h('div', { class: 'gate-text big' }, question),
          h(
            'div',
            { class: 'choice-row' },
            button(svg(cross), () => confirm.remove(), 'icon-btn no-btn', 'Não'),
            button(svg(check), () => {
              confirm.remove();
              ov.remove();
              if (iAmOut && this.hooks.isHost?.()) this.hooks.closeRoom?.();
              else this.hooks.netLeave?.();
            }, 'icon-btn ok-btn', 'Sim'),
          ),
        ),
      );
      layer.append(confirm);
    }, 'icon-btn home-btn', this.net ? 'Sair da partida' : 'Sair para o início');
    const modal = h(
      'div',
      { class: 'modal menu-modal' },
      h('h2', {}, 'Menu do adulto'),
      h('div', { class: 'opt-row' }, soundBtn),
      h('div', { class: 'choice-row' }, exitBtn, closeBtn),
      h('div', { class: 'caption' }, this.net ? (iAmOut && this.hooks.isHost?.() ? 'Este aparelho está cuidando da sala. A casinha fecha a sala.' : 'A casinha sai da partida.') : 'A partida fica salva ao sair.'),
    );
    const ov = h('div', { class: 'overlay menu-overlay' }, modal);
    layer.append(ov);
  }
}
