// Painel de cada jogador: bichinho (com o nome embaixo), moedinhas e lugares comprados.
// Moedas e lugares aparecem como ícone + número, para o painel não crescer.

import { look } from '../look';
import { squareArtFor } from '../../art';
import { coin, flag, lap, noCoins, robot } from '../../art/icons';
import type { GameState } from '../../engine/types';
import { h, svg } from '../dom';

interface PanelView {
  root: HTMLElement;
  coins: HTMLElement;
  count: HTMLElement;
  places: HTMLElement;
  placesCount: HTMLElement;
  laps: HTMLElement | null;
  avatar: HTMLElement;
}

export class Panels {
  readonly el: HTMLElement;
  /** Fileira dos painéis: encolhe junto (escala) quando a tela é curta, para nada ficar cortado. */
  private readonly row: HTMLElement;
  private views: PanelView[] = [];

  private totalLaps: number;

  constructor(state: GameState) {
    this.totalLaps = state.config.endMode === 'laps' ? state.config.laps : 0;
    this.el = h('div', { class: `panels n${state.players.length}` });
    this.row = h('div', { class: 'panels-row' });
    this.el.append(this.row);
    // A largura útil muda com o aparelho (tablet é mais quadrado que celular): mede e ajusta.
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => this.fit()).observe(this.el);
    state.players.forEach((p) => {
      const ch = look(p);
      const avatar = h('div', { class: 'panel-avatar', html: svg(ch.art, 'character') });
      const name = p.name.trim();
      const coins = h('div', { class: 'panel-coin', html: svg(coin) });
      const count = h('div', { class: 'panel-count' });
      const placesCount = h('div', { class: 'panel-places-count' });
      const places = h('div', { class: 'panel-places' }, h('div', { class: 'panel-flag', html: svg(flag(ch.color)) }), placesCount);
      // Modo por voltas: em que volta está ("2/3").
      const laps = this.totalLaps ? h('div', { class: 'panel-laps', html: svg(lap) }, h('span', {})) : null;
      const root = h(
        'div',
        { class: 'panel' },
        h('div', { class: 'panel-who' }, avatar, name ? h('div', { class: 'panel-name' }, name) : null),
        h('div', { class: 'panel-info' }, h('div', { class: 'panel-money' }, coins, count), h('div', { class: 'panel-row' }, places, laps)),
      );
      root.style.setProperty('--pc', ch.color);
      root.style.setProperty('--pc-dark', ch.dark);
      if (p.bot) root.append(h('div', { class: 'bot-badge', html: svg(robot) }));
      this.views.push({ root, coins, count, places, placesCount, laps, avatar });
      this.row.append(root);
    });
    this.fit();
  }

  /**
   * Faz os painéis caberem na largura que existe: mede a fileira inteira e, se não couber,
   * diminui todos juntos (nunca corta, nunca passa da borda). Quatro jogadores num tablet
   * (tela mais quadrada) ficam menores do que num celular comprido.
   */
  fit(): void {
    const room = this.el.clientWidth;
    if (!room) return;
    this.el.style.setProperty('--ps', '1');
    const need = this.row.scrollWidth;
    const scale = need > room ? Math.max(0.55, room / need) : 1;
    this.el.style.setProperty('--ps', scale.toFixed(3));
  }

  panel(i: number): HTMLElement {
    return this.views[i].root;
  }

  /** Para onde voam as moedinhas que o jogador ganha. */
  coinTarget(i: number): HTMLElement {
    return this.views[i].coins;
  }

  avatar(i: number): HTMLElement {
    return this.views[i].avatar;
  }

  setCurrent(i: number): void {
    this.views.forEach((v, k) => v.root.classList.toggle('current', k === i));
  }

  setCoins(i: number, n: number, pulse: 'up' | 'down' | null = null): void {
    const v = this.views[i];
    v.count.textContent = String(n);
    if (pulse) {
      v.root.classList.remove('pulse-up', 'pulse-down');
      void v.root.offsetWidth;
      v.root.classList.add(pulse === 'up' ? 'pulse-up' : 'pulse-down');
    }
  }

  /** Voltas COMPLETAS de N: começa em "0/3" e termina em "3/3" (a criança conta o que já fez). */
  setLaps(i: number, done: number): void {
    const v = this.views[i];
    if (!v.laps) return;
    (v.laps.querySelector('span') as HTMLElement).textContent = `${Math.min(done, this.totalLaps)}/${this.totalLaps}`;
    v.laps.classList.toggle('last', done === this.totalLaps - 1);
  }

  setPlaces(i: number, n: number): void {
    const v = this.views[i];
    v.placesCount.textContent = String(n);
    v.places.classList.toggle('none', n === 0);
  }

  /** Saiu do jogo (modo sem moedinhas). */
  setOut(i: number, out: boolean): void {
    const v = this.views[i];
    v.root.classList.toggle('out', out);
    if (out && !v.root.querySelector('.out-badge')) v.root.append(h('div', { class: 'out-badge', html: svg(noCoins) }));
  }

  /** Já completou as voltas: bandeira de chegada no painel. */
  setFinished(i: number, done: boolean): void {
    const v = this.views[i];
    v.root.classList.toggle('finished', done);
    if (done && !v.root.querySelector('.finish-badge')) v.root.append(h('div', { class: 'finish-badge', html: svg(squareArtFor('start')) }));
  }

  /** Em rede: quem caiu ou fechou o app ganha o robô (o computador joga por ele) até voltar. */
  setBot(i: number, bot: boolean): void {
    const root = this.views[i].root;
    const badge = root.querySelector('.bot-badge');
    if (bot && !badge) root.append(h('div', { class: 'bot-badge', html: svg(robot) }));
    else if (!bot) badge?.remove();
  }

  sync(state: GameState): void {
    state.players.forEach((p, i) => {
      this.setBot(i, !!p.bot);
      this.setFinished(i, !!p.finished);
      this.setOut(i, !!p.out);
      this.setCoins(i, p.coins);
      this.setPlaces(i, state.owners.filter((o) => o === p.id).length);
      this.setLaps(i, p.laps);
    });
    this.fit();
  }
}
