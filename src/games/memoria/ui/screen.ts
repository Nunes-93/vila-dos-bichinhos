// Tela da Memória da Vila: o tabuleiro de cartas fica no meio e é o MESMO em todos os aparelhos
// (em rede, todo mundo vê a mesma carta virar, na hora). Em cima, os bichinhos com os pares que
// já acharam. Tudo vem do que o anfitrião manda (a "view"); a tela só anima e manda jogadas.

import { robot } from '../../../art/icons';
import { sfx } from '../../../audio/sound';
import { button, h, remPx, svg, wait } from '../../../ui/dom';
import { bump, celebrate, confetti } from '../../../ui/game/fx';
import { look } from '../../../ui/look';
import { adultMenu, type MiniHooks } from '../../ui/shared';
import type { MEvent, MView, MViewCard } from '../engine/types';
import { cardBack, cardFace, cardSvg, clearSprite, faceLabel, pairIcon } from './cards';

type ViewPlayer = MView['players'][number];

const eyeIcon = `<ellipse cx="50" cy="50" rx="40" ry="28" fill="#fff" stroke="#4A3428" stroke-width="7"/><circle cx="50" cy="50" r="16" fill="#4A3428"/><circle cx="56" cy="44" r="5" fill="#fff"/>`;

export class MemoriaScreen {
  readonly el: HTMLElement;
  private v: MView;
  private readonly off: (() => void)[] = [];
  private readonly top = h('div', { class: 'mv-top' });
  private readonly board = h('div', { class: 'mv-board' });
  /** O tabuleiro cabe inteiro na tela: a área mede o espaço e as cartas ficam quadradas. */
  private readonly area = h('div', { class: 'mv-area' });
  private readonly layer = h('div', { class: 'mv-layer' });
  /** Os botões das cartas ficam os mesmos a partida inteira (para a virada animar). */
  private readonly cards = new Map<number, HTMLButtonElement>();
  private fitter: ResizeObserver | null = null;
  /** Já mandei uma jogada e espero a resposta (evita toque duplo). */
  private pending = false;
  private overDone = false;
  private destroyed = false;

  constructor(private hooks: MiniHooks) {
    this.v = hooks.client.mini as MView;
    const menu = adultMenu(this.layer, { sound: hooks.sound, toggleSound: hooks.toggleSound, exitQuestion: hooks.exitQuestion, onExit: hooks.onExit });
    this.area.append(this.board);
    // O tabuleiro cabe inteiro, em qualquer tela: mede o espaço e dá às cartas o maior quadrado.
    if (typeof ResizeObserver !== 'undefined') {
      this.fitter = new ResizeObserver(() => this.fit());
      this.fitter.observe(this.area);
    }
    this.el = h('div', { class: 'screen game-screen mini-screen mv-screen' }, this.top, this.area, this.layer, menu);
    this.buildBoard();
    this.fit();
    this.off.push(
      hooks.client.on('view', ({ view, events }) => this.update(view as MView, events as MEvent[])),
      hooks.client.on('refused', () => {
        this.pending = false;
        this.render();
      }),
    );
    this.render();
  }

  destroy(): void {
    this.destroyed = true;
    this.fitter?.disconnect();
    for (const off of this.off) off();
    clearSprite();
    this.el.remove();
  }

  // ---------------------------------------------------------------------------

  private get me(): ViewPlayer | undefined {
    return this.v.players.find((p) => p.id === this.v.me && !p.out);
  }

  private get myTurn(): boolean {
    return !!this.me && this.v.players[this.v.current]?.id === this.me.id && this.v.phase.kind === 'look';
  }

  private update(view: MView, events: MEvent[]): void {
    this.v = view;
    this.pending = false;
    this.render();
    for (const e of events) this.animate(e);
  }

  private animate(e: MEvent): void {
    switch (e.type) {
      case 'flipped':
        sfx.card();
        break;
      case 'pair': {
        // Achou: festa em cima do par e dancinha do bichinho de quem achou.
        sfx.good();
        confetti(26, 1400);
        const cards = e.cards.map((id) => this.cards.get(id)).filter(Boolean) as HTMLElement[];
        for (const el of cards) void bump(el, 'mv-win', 900);
        if (cards.length === 2) this.burst(cards);
        const panel = this.panelOf(e.player);
        const who = this.v.players.find((p) => p.id === e.player);
        if (panel && who) celebrate(panel.querySelector('.mv-avatar'), who.characterId, 1400);
        break;
      }
      case 'miss': {
        // Não era: som neutro e as duas balançam (errar nunca tira nada).
        sfx.pop();
        for (const id of e.cards) {
          const el = this.cards.get(id);
          if (el) void bump(el, 'shake', 500);
        }
        break;
      }
      case 'hid':
        sfx.card();
        break;
      case 'gameOver':
        if (this.overDone) break;
        this.overDone = true;
        void wait(1600).then(() => !this.destroyed && this.hooks.onOver(this.v));
        break;
    }
  }

  private panelOf(id: string): Element | null {
    return this.top.querySelector(`[data-player="${id}"]`);
  }

  /** Um par de cartinhas saltando no meio das duas cartas que casaram. */
  private burst(cards: HTMLElement[]): void {
    const [a, b] = cards.map((c) => c.getBoundingClientRect());
    const el = h('div', { class: 'mv-burst', html: svg(pairIcon) });
    Object.assign(el.style, { left: `${(a.left + a.width / 2 + b.left + b.width / 2) / 2}px`, top: `${(a.top + a.height / 2 + b.top + b.height / 2) / 2}px` });
    document.body.append(el);
    void el
      .animate([{ transform: 'translate(-50%, -50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%, -50%) scale(1.25)', opacity: 1, offset: 0.45 }, { transform: 'translate(-50%, -60%) scale(1.1)', opacity: 0 }], { duration: 1300, easing: 'ease-out' })
      .finished.then(() => el.remove(), () => el.remove());
  }

  // ---------------------------------------------------------------------------
  // Desenho

  /** O tabuleiro é montado uma vez só: as cartas são sempre as mesmas, nas mesmas casas. */
  private buildBoard(): void {
    this.board.style.setProperty('--cols', String(this.v.cols));
    this.cards.clear();
    this.board.replaceChildren(
      ...this.v.cards.map((c) => {
        const el = button(
          h('div', { class: 'mv-flip' }, h('div', { class: 'mv-back', html: cardSvg(cardBack()) }), h('div', { class: 'mv-front' })),
          () => this.tap(c),
          'mv-card',
          faceLabel(c.face),
          200,
        );
        el.dataset.id = String(c.id);
        this.cards.set(c.id, el);
        return el;
      }),
    );
  }

  /** O maior quadrado de carta que cabe na largura E na altura que sobraram. */
  private fit(): void {
    const w = this.area.clientWidth;
    const h = this.area.clientHeight;
    if (!w || !h) return;
    const { cols, rows } = this.v;
    const gap = remPx() * 1.6;
    const cell = Math.max(0, Math.min((w - (cols - 1) * gap) / cols, (h - (rows - 1) * gap) / rows));
    this.board.style.width = `${(cell * cols + (cols - 1) * gap).toFixed(1)}px`;
    this.board.style.height = `${(cell * rows + (rows - 1) * gap).toFixed(1)}px`;
  }

  private render(): void {
    if (this.destroyed) return;
    this.renderPlayers();
    this.renderCards();
  }

  private renderPlayers(): void {
    const panels = this.v.players.map((p) => {
      const lk = look(p);
      const current = this.v.players[this.v.current]?.id === p.id && !p.out;
      const el = h(
        'div',
        { class: `mv-player${current ? ' current' : ''}${p.out ? ' out' : ''}${p.id === this.v.me ? ' me' : ''}${current && p.bot ? ' thinking' : ''}`, 'data-player': p.id },
        h('div', { class: 'mv-avatar', html: svg(lk.art, 'character') }),
        h(
          'div',
          { class: 'mv-player-info' },
          p.name ? h('div', { class: 'mv-name' }, p.name) : null,
          h('div', { class: 'mv-pairs' }, h('div', { class: 'mv-pair-icon', html: svg(pairIcon) }), h('span', {}, String(p.pairs))),
        ),
        p.bot ? h('div', { class: 'mv-robot', html: svg(robot) }) : null,
      );
      el.style.setProperty('--pc', lk.color);
      return el;
    });
    // Quantos pares ainda faltam no tabuleiro (e o olho, quando este aparelho só assiste).
    const left = h('div', { class: 'mv-left' }, h('div', { class: 'mv-pair-icon', html: svg(pairIcon) }), h('span', {}, String(this.v.left)));
    this.top.replaceChildren(...panels, this.me ? left : h('div', { class: 'mv-watch', html: svg(eyeIcon) }));
  }

  private renderCards(): void {
    this.board.classList.toggle('mine', this.myTurn && !this.pending);
    for (const c of this.v.cards) {
      const el = this.cards.get(c.id);
      if (!el) continue;
      const front = el.querySelector('.mv-front')!;
      if (c.face && front.getAttribute('data-face') !== String(c.id)) {
        front.innerHTML = cardSvg(cardFace(c.face));
        front.setAttribute('data-face', String(c.id));
      }
      el.classList.toggle('up', !!c.face);
      el.classList.toggle('found', !!c.found);
      el.classList.toggle('live', this.myTurn && !this.pending && !c.face);
      el.setAttribute('aria-label', faceLabel(c.face));
      this.renderOwner(el, c);
    }
  }

  /** Carta ganha: fica na cor de quem achou, com o bichinho dele no cantinho. */
  private renderOwner(el: HTMLElement, c: MViewCard): void {
    const has = el.querySelector('.mv-owner');
    if (!c.found) return void has?.remove();
    const owner = this.v.players.find((p) => p.id === c.found);
    if (!owner || has) return;
    const lk = look(owner);
    el.style.setProperty('--pc', lk.color);
    el.append(h('div', { class: 'mv-owner', html: svg(lk.art, 'character') }));
  }

  private tap(c: MViewCard): void {
    const el = this.cards.get(c.id)!;
    if (!this.myTurn || this.pending || c.face) return void bump(el, 'shake', 400);
    sfx.tap();
    this.pending = true;
    this.board.classList.remove('mine');
    this.hooks.client.move({ type: 'flip', card: c.id });
  }
}
