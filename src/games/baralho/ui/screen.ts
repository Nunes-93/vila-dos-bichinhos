// Tela do Bicho Baralho: outros jogadores em cima, monte e mesa no centro, a minha mão em
// leque embaixo. Tudo vem do que o anfitrião manda (a "view"); a tela só anima e manda jogadas.
// Sem textos para ler: números grandes, cores, bichinhos e ícones.

import { arrowRight, bell, check, crown, star } from '../../../art/icons';
import { sfx } from '../../../audio/sound';
import type { RoomClient } from '../../../net/client';
import { button, h, svg, wait } from '../../../ui/dom';
import { bump, celebrate, confetti } from '../../../ui/game/fx';
import { look } from '../../../ui/look';
import { difficultyInfo } from '../../ids';
import { adultMenu, type MiniHooks } from '../../ui/shared';
import { canPlay } from '../engine/engine';
import { BCOLORS, type BColor, type BEvent, type BPlayer, type BView, type Card, type Choice } from '../engine/types';
import { COLOR_ANIMAL, cardBack, cardFace, cardSvg, colorOf, ensureSprite } from './cards';

type ViewPlayer = BView['players'][number];

const avatarHtml = (p: { characterId: string; colorId?: string }) => svg(look(p).art, 'character');
const eyeIcon = `<ellipse cx="50" cy="50" rx="40" ry="28" fill="#fff" stroke="#4A3428" stroke-width="7"/><circle cx="50" cy="50" r="16" fill="#4A3428"/><circle cx="56" cy="44" r="5" fill="#fff"/>`;

export class BaralhoScreen {
  readonly el: HTMLElement;
  private v: BView;
  private readonly off: (() => void)[] = [];
  private readonly others = h('div', { class: 'bb-others' });
  private readonly table = h('div', { class: 'bb-table' });
  private readonly meBar = h('div', { class: 'bb-me' });
  private readonly hand = h('div', { class: 'bb-hand' });
  private readonly side = h('div', { class: 'bb-side' });
  private readonly layer = h('div', { class: 'bb-layer' });
  /** Já mandei uma jogada e espero a resposta (evita toque duplo). */
  private pending = false;
  private overlayKey = '';
  private overDone = false;
  private destroyed = false;

  constructor(private hooks: MiniHooks) {
    ensureSprite();
    this.v = hooks.client.mini as BView;
    const menu = adultMenu(this.layer, { sound: hooks.sound, toggleSound: hooks.toggleSound, exitQuestion: hooks.exitQuestion, onExit: hooks.onExit });
    this.el = h('div', { class: 'screen game-screen mini-screen bb-screen' }, this.others, this.table, this.meBar, this.hand, this.side, this.layer, menu);
    this.off.push(
      hooks.client.on('view', ({ view, events }) => void this.update(view as BView, events as BEvent[])),
      hooks.client.on('refused', () => {
        this.pending = false;
        this.render();
      }),
    );
    this.render();
  }

  destroy(): void {
    this.destroyed = true;
    for (const off of this.off) off();
    this.el.remove();
  }

  // ---------------------------------------------------------------------------

  private get me(): ViewPlayer | undefined {
    return this.v.players.find((p) => p.id === this.v.me && !p.out);
  }

  private get myTurn(): boolean {
    return !!this.me && this.v.players[this.v.current]?.id === this.me.id;
  }

  private get showNumbers(): boolean {
    return difficultyInfo(this.v.difficulty).numbers;
  }

  private send(move: Parameters<RoomClient['move']>[0]): void {
    if (this.pending) return;
    this.pending = true;
    this.hooks.client.move(move);
  }

  private async update(view: BView, events: BEvent[]): Promise<void> {
    // De onde saem as cartas que voam (antes de redesenhar).
    const from = new Map<BEvent, DOMRect>();
    for (const e of events) {
      if (e.type === 'played') {
        const src = e.player === this.v.me ? this.hand.querySelector(`[data-id="${e.card.id}"]`) : this.panelOf(e.player);
        if (src) from.set(e, src.getBoundingClientRect());
      } else if (e.type === 'drew') {
        const pile = this.table.querySelector('.bb-pile');
        if (pile) from.set(e, pile.getBoundingClientRect());
      }
    }
    this.v = view;
    this.pending = false;
    this.render();
    for (const e of events) this.animate(e, from.get(e));
  }

  private panelOf(id: string): Element | null {
    return id === this.v.me ? this.meBar : this.others.querySelector(`[data-player="${id}"]`);
  }

  private animate(e: BEvent, src: DOMRect | undefined): void {
    switch (e.type) {
      case 'played': {
        sfx.card();
        const dst = this.table.querySelector('.bb-top');
        if (src && dst) void this.fly(cardFace(e.card, this.showNumbers), src, dst.getBoundingClientRect());
        if (e.star) {
          sfx.good();
          const p = this.panelOf(e.player);
          if (p) void bump(p, 'bump', 600);
          this.burst(dst, star);
        }
        break;
      }
      case 'drew': {
        sfx.pop();
        const dst = e.player === this.v.me && e.card ? this.hand.querySelector(`[data-id="${e.card.id}"]`) : this.panelOf(e.player);
        if (src && dst) void this.fly(e.card && e.player === this.v.me ? cardFace(e.card, this.showNumbers) : cardBack(), src, dst.getBoundingClientRect());
        break;
      }
      case 'bell':
        sfx.bell();
        break;
      case 'attention':
        sfx.boing();
        break;
      case 'attentionResult':
        if (this.v.me && e.correct.includes(this.v.me)) sfx.good();
        break;
      case 'colorChosen':
        sfx.tap();
        break;
      case 'roundWon': {
        sfx.fanfare();
        confetti(50, 2000);
        for (const id of e.winners) {
          const p = this.v.players.find((x) => x.id === id);
          const panel = this.panelOf(id)?.querySelector('.bb-avatar');
          if (p && panel) celebrate(panel, p.characterId, 1800);
        }
        break;
      }
      case 'gameOver':
        if (this.overDone) break;
        this.overDone = true;
        void wait(1800).then(() => !this.destroyed && this.hooks.onOver(this.v));
        break;
    }
  }

  /** Uma carta voando de um lugar para outro (por cima de tudo). */
  private async fly(inner: string, a: DOMRect, b: DOMRect): Promise<void> {
    const el = h('div', { class: 'bb-flying', html: cardSvg(inner) });
    Object.assign(el.style, { left: '0', top: '0', width: `${b.width}px`, height: `${b.height}px` });
    document.body.append(el);
    const sx = a.width / b.width;
    await el.animate(
      [
        { transform: `translate(${a.left}px, ${a.top}px) scale(${sx})`, opacity: 0.9 },
        { transform: `translate(${b.left}px, ${b.top}px) scale(1)`, opacity: 1 },
      ],
      { duration: 420, easing: 'cubic-bezier(.3,.7,.4,1)' },
    ).finished.catch(() => {});
    el.remove();
  }

  private burst(target: Element | null, icon: string): void {
    if (!target) return;
    const r = target.getBoundingClientRect();
    const el = h('div', { class: 'bb-burst', html: svg(icon) });
    Object.assign(el.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px` });
    document.body.append(el);
    void el.animate([{ transform: 'translate(-50%, -50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%, -160%) scale(1.4)', opacity: 0 }], { duration: 900, easing: 'ease-out' }).finished.then(() => el.remove());
  }

  // ---------------------------------------------------------------------------
  // Desenho

  private render(): void {
    if (this.destroyed) return;
    this.renderOthers();
    this.renderTable();
    this.renderMe();
    this.renderHand();
    this.renderSide();
    this.renderOverlay();
  }

  private badges(p: BPlayer): HTMLElement {
    return h(
      'div',
      { class: 'bb-badges' },
      h('div', { class: 'bb-badge crowns', html: svg(crown) }, h('span', {}, String(p.crowns))),
      h('div', { class: 'bb-badge stars', html: svg(star) }, h('span', {}, String(p.stars))),
    );
  }

  private renderOthers(): void {
    const ph = this.v.phase;
    this.others.replaceChildren(
      ...this.v.players
        .filter((p) => p.id !== this.v.me)
        .map((p) => {
          const lk = look(p);
          const current = this.v.players[this.v.current]?.id === p.id && !p.out;
          const el = h(
            'div',
            { class: `bb-player${current ? ' current' : ''}${p.out ? ' out' : ''}${current && p.bot ? ' thinking' : ''}`, 'data-player': p.id },
            h('div', { class: 'bb-avatar', html: avatarHtml(p) }),
            h(
              'div',
              { class: 'bb-player-info' },
              p.name ? h('div', { class: 'bb-name' }, p.name) : null,
              h('div', { class: 'bb-count' }, h('div', { class: 'bb-mini-back', html: cardSvg(cardBack()) }), h('span', {}, String(p.count))),
              this.badges(p),
            ),
            p.bot ? h('div', { class: 'bb-robot', html: svg(robotIcon) }) : null,
            ph.kind === 'bell' && current ? h('div', { class: 'bb-ringing', html: svg(bell) }) : null,
          );
          el.style.setProperty('--pc', lk.color);
          return el;
        }),
    );
  }

  private renderTable(): void {
    const v = this.v;
    const top = v.discard[v.discard.length - 1];
    const ph = v.phase;
    const canDraw = this.myTurn && ph.kind === 'play' && !this.me!.hand.some((c) => canPlay(v, c));
    const pile = button(
      h('div', { class: 'bb-pile-stack' }, h('div', { class: 'bb-card', html: cardSvg(cardBack()) }), h('div', { class: 'bb-pile-count' }, String(v.pileCount))),
      () => this.tapPile(canDraw),
      `bb-pile${canDraw ? ' can-draw' : ''}`,
      'Comprar uma carta',
    );
    const col = colorOf(v.color);
    const swatch = h('div', { class: 'bb-color', html: svg(`<circle cx="50" cy="50" r="46" fill="${col.main}" stroke="#4A3428" stroke-width="6"/><g transform="translate(18 16) scale(.64)"><use href="#bb-${v.color}" width="100" height="100"/></g>`) });
    const rounds = h(
      'div',
      { class: 'bb-rounds' },
      ...Array.from({ length: v.rounds }, (_, i) => h('div', { class: `bb-round-dot${i < v.round - 1 ? ' done' : i === v.round - 1 ? ' now' : ''}`, html: svg(crown) })),
    );
    const topEl = h('div', { class: 'bb-top bb-card', html: top ? cardSvg(cardFace(top, this.showNumbers)) : '' });
    this.table.replaceChildren(pile, topEl, swatch, v.rounds > 1 ? rounds : h('div', {}));
  }

  private renderMe(): void {
    const me = this.me;
    if (!me) {
      this.meBar.replaceChildren(h('div', { class: 'bb-watch', html: svg(eyeIcon) }));
      this.meBar.className = 'bb-me watching';
      return;
    }
    const lk = look(me);
    this.meBar.className = `bb-me${this.myTurn ? ' current' : ''}`;
    this.meBar.style.setProperty('--pc', lk.color);
    this.meBar.replaceChildren(h('div', { class: 'bb-avatar', html: avatarHtml(me) }), this.badges(me));
  }

  private renderHand(): void {
    const me = this.me;
    if (!me) return this.hand.replaceChildren();
    const v = this.v;
    const ph = v.phase;
    const n = me.hand.length;
    const step = Math.min(14, 120 / Math.max(1, n));
    const hint = v.difficulty === 'passos';
    this.hand.replaceChildren(
      ...me.hand.map((c, i) => {
        const mid = (n - 1) / 2;
        const live = this.myTurn && (ph.kind === 'play' || (ph.kind === 'drawn' && ph.card === c.id));
        const ok = live && canPlay(v, c);
        const el = button(cardSvg(cardFace(c, this.showNumbers)), () => this.tapCard(c, el), `bb-card bb-hand-card${ok && hint ? ' bb-hint' : ''}${ph.kind === 'drawn' && ph.card === c.id ? ' drawn' : ''}`, cardLabel(c, this.showNumbers), 200);
        el.dataset.id = String(c.id);
        el.style.setProperty('--x', `${(i - mid) * step}rem`);
        el.style.setProperty('--r', `${(i - mid) * Math.min(4, 24 / Math.max(1, n))}deg`);
        el.style.setProperty('--y', `${Math.abs(i - mid) * Math.min(1.2, 8 / Math.max(1, n))}rem`);
        el.style.zIndex = String(i + 1);
        return el;
      }),
    );
  }

  /** Ao lado da mão: passar (depois de comprar uma carta que serve). */
  private renderSide(): void {
    const ph = this.v.phase;
    this.side.replaceChildren(
      this.myTurn && ph.kind === 'drawn'
        ? button(svg(arrowRight), () => {
            sfx.tap();
            this.send({ type: 'pass' });
          }, 'icon-btn bb-pass', 'Passar a vez')
        : h('div', {}),
    );
  }

  private tapCard(c: Card, el: HTMLElement): void {
    const v = this.v;
    const ph = v.phase;
    const live = this.myTurn && (ph.kind === 'play' || (ph.kind === 'drawn' && ph.card === c.id));
    if (!live || this.pending) return void bump(el, 'shake', 400);
    if (!canPlay(v, c)) {
      // Não combina: balança, som neutro e a mesa pisca a cor e o número para comparar.
      sfx.pop();
      void bump(el, 'shake', 450);
      const top = this.table.querySelector('.bb-top');
      const sw = this.table.querySelector('.bb-color');
      if (top) void bump(top, 'flash', 1200);
      if (sw) void bump(sw, 'flash', 1200);
      return;
    }
    sfx.tap();
    el.classList.add('going');
    this.send({ type: 'play', card: c.id });
  }

  private tapPile(canDraw: boolean): void {
    if (canDraw) {
      sfx.tap();
      return this.send({ type: 'draw' });
    }
    const pile = this.table.querySelector('.bb-pile');
    if (pile) void bump(pile, 'shake', 400);
    // Tem carta que serve: elas pulam para mostrar.
    if (this.myTurn && this.v.phase.kind === 'play') for (const c of this.hand.querySelectorAll<HTMLElement>('.bb-hand-card')) {
      const card = this.me!.hand.find((x) => String(x.id) === c.dataset.id);
      if (card && canPlay(this.v, card)) void bump(c, 'lift', 600);
    }
  }

  // ---------------------------------------------------------------------------
  // Por cima: campainha, "Atenção!", cor, fim de rodada

  private renderOverlay(): void {
    const v = this.v;
    const ph = v.phase;
    const key = `${v.step}:${ph.kind}`;
    if (key === this.overlayKey) {
      if (ph.kind === 'attention') this.markAnswered();
      return;
    }
    this.overlayKey = key;
    this.layer.querySelectorAll('.bb-overlay').forEach((o) => o.remove());
    const ov = this.overlayFor();
    if (ov) this.layer.append(ov);
  }

  private overlayFor(): HTMLElement | null {
    const v = this.v;
    const ph = v.phase;
    const me = this.me;
    const byPlayer = (id: string) => v.players.find((p) => p.id === id);
    switch (ph.kind) {
      case 'bell': {
        if (!this.myTurn) return null;
        const btn = button(svg(bell), () => {
          sfx.bell();
          this.send({ type: 'bell' });
        }, 'bb-bell', 'Tocar a campainha');
        return overlay('soft', h('div', { class: 'bb-bell-box' }, btn, timerBar(ph.msLeft ?? 3000)));
      }
      case 'attention': {
        const q = ph.q;
        const who = byPlayer(ph.by);
        const head = h('div', { class: 'bb-q-head' }, h('div', { class: 'bb-q-eye', html: svg(eyeIcon) }), who ? h('div', { class: 'bb-q-who', html: avatarHtml(who) }) : null);
        const options = h('div', { class: 'bb-options' });
        const canAnswer = !!me && ph.answers[me.id] === undefined;
        const answer = (choice: Choice, el: HTMLElement) => {
          if (!me || this.v.phase.kind !== 'attention' || this.v.phase.answers[me.id] !== undefined) return;
          sfx.tap();
          el.classList.add('chosen');
          options.classList.add('answered');
          this.hooks.client.move({ type: 'answer', choice });
        };
        const body = h('div', { class: 'bb-q-body' });
        if (q.kind === 'count') {
          body.append(h('div', { class: 'bb-card bb-q-card', html: cardSvg(cardFace(q.shown, false)) }));
          for (const n of q.options) {
            const b = button(h('span', {}, String(n)), () => answer(n, b), 'bb-option number', String(n));
            b.dataset.choice = String(n);
            options.append(b);
          }
        } else if (q.kind === 'color') {
          const spread = h('div', { class: 'bb-spread' }, ...q.spread.map((c, i) => {
            const el = h('div', { class: 'bb-card', html: cardSvg(cardFace(c, this.showNumbers)) });
            el.style.setProperty('--i', String(i));
            return el;
          }));
          body.append(spread);
          for (const c of q.options) {
            const b = button(svg(colorBall(c)), () => answer(c, b), 'bb-option color', colorOf(c).name);
            b.dataset.choice = c;
            options.append(b);
          }
          // A pilha fica espalhada um pouquinho e some; aí aparecem as cores.
          options.classList.add('hidden');
          void wait(ph.showLeft ?? 0).then(() => {
            spread.classList.add('gone');
            options.classList.remove('hidden');
          });
        } else {
          for (const id of q.options) {
            const p = byPlayer(id)!;
            const backs = h('div', { class: 'bb-q-backs' }, ...Array.from({ length: p.count }, () => h('div', { class: 'bb-mini-back', html: cardSvg(cardBack()) })));
            const b = button(h('div', { class: 'bb-q-player' }, h('div', { class: 'bb-avatar', html: avatarHtml(p) }), backs), () => answer(id, b), 'bb-option player', p.name || look(p).name);
            b.dataset.choice = id;
            options.append(b);
          }
        }
        if (!canAnswer) options.classList.add('answered');
        const answered = h('div', { class: 'bb-answered' });
        const box = h('div', { class: `modal bb-q bb-q-${q.kind}` }, head, body, options, answered, timerBar((ph.msLeft ?? 5000) + (ph.showLeft ?? 0)));
        const ov = overlay('', box);
        queueMicrotask(() => this.markAnswered());
        return ov;
      }
      case 'attentionResult': {
        const q = ph.q;
        const right =
          q.kind === 'count'
            ? h('div', { class: 'bb-result-answer number' }, String(q.answer))
            : q.kind === 'color'
              ? h('div', { class: 'bb-result-answer', html: svg(colorBall(q.answer!)) })
              : h('div', { class: 'bb-result-answer', html: avatarHtml(byPlayer(q.answer!)!) });
        const got = h(
          'div',
          { class: 'bb-result-who' },
          ...ph.correct.map((id) => h('div', { class: 'bb-result-player' }, h('div', { class: 'bb-avatar', html: avatarHtml(byPlayer(id)!) }), h('div', { class: 'bb-result-star', html: svg(star) }))),
        );
        return overlay('soft', h('div', { class: 'modal bb-result' }, h('div', { class: 'bb-q-eye', html: svg(eyeIcon) }), right, h('div', { class: 'bb-result-check', html: svg(check) }), got));
      }
      case 'chooseColor': {
        if (ph.by !== me?.id) {
          const who = byPlayer(ph.by);
          return who ? h('div', { class: 'bb-overlay bb-choosing' }, h('div', { class: 'bb-avatar', html: avatarHtml(who) }), h('div', { class: 'bb-choosing-balls', html: svg(paletteIcon) })) : null;
        }
        const row = h(
          'div',
          { class: 'bb-options' },
          ...BCOLORS.map((c) => button(svg(colorBall(c)), () => {
            sfx.tap();
            this.send({ type: 'color', color: c });
          }, 'bb-option color', colorOf(c).name)),
        );
        return overlay('soft', h('div', { class: 'modal bb-pick' }, h('div', { class: 'bb-q-eye', html: svg(paletteIcon) }), row));
      }
      case 'roundOver':
      case 'over': {
        const winners = ph.winners.map(byPlayer).filter(Boolean) as ViewPlayer[];
        return overlay(
          'soft',
          h(
            'div',
            { class: 'modal bb-round' },
            h('div', { class: 'bb-round-crown', html: svg(crown) }),
            h('div', { class: 'bb-round-winners' }, ...winners.map((p) => h('div', { class: 'bb-avatar big', html: avatarHtml(p) }))),
            v.rounds > 1 ? h('div', { class: 'bb-rounds' }, ...Array.from({ length: v.rounds }, (_, i) => h('div', { class: `bb-round-dot${i < v.round ? ' done' : ''}`, html: svg(crown) }))) : null,
          ),
        );
      }
      default:
        return null;
    }
  }

  /** Quem já respondeu a pergunta aparece embaixo (sem mostrar o quê). */
  private markAnswered(): void {
    const ph = this.v.phase;
    if (ph.kind !== 'attention') return;
    const row = this.layer.querySelector('.bb-answered');
    if (!row) return;
    row.replaceChildren(
      ...Object.keys(ph.answers).map((id) => {
        const p = this.v.players.find((x) => x.id === id);
        return p ? h('div', { class: 'bb-answered-player', html: avatarHtml(p) }) : h('div', {});
      }),
    );
  }
}

// -----------------------------------------------------------------------------

function overlay(cls: string, content: HTMLElement): HTMLElement {
  return h('div', { class: `overlay bb-overlay ${cls}` }, content);
}

/** Barra que diminui até o tempo acabar. */
function timerBar(ms: number): HTMLElement {
  const fill = h('div', { class: 'bb-timer-fill' });
  fill.style.animationDuration = `${Math.max(0, ms)}ms`;
  return h('div', { class: 'bb-timer' }, fill);
}

function colorBall(c: BColor): string {
  const col = colorOf(c);
  return `<circle cx="50" cy="50" r="46" fill="${col.main}" stroke="#4A3428" stroke-width="6"/><g transform="translate(18 18) scale(.64)"><use href="#bb-${c}" width="100" height="100"/></g>`;
}

const paletteIcon = BCOLORS.map((c, i) => `<circle cx="${30 + (i % 2) * 40}" cy="${30 + Math.floor(i / 2) * 40}" r="18" fill="${colorOf(c).main}" stroke="#4A3428" stroke-width="5"/>`).join('');
const robotIcon = `<rect x="22" y="30" width="56" height="44" rx="12" fill="#B9C3D3" stroke="#4A3428" stroke-width="6"/><circle cx="40" cy="52" r="6" fill="#4A3428"/><circle cx="60" cy="52" r="6" fill="#4A3428"/><path d="M50 30 V18" stroke="#4A3428" stroke-width="6"/><circle cx="50" cy="15" r="6" fill="#F25C54" stroke="#4A3428" stroke-width="4"/>`;

function cardLabel(c: Card, numbers: boolean): string {
  const color = colorOf(c.color).name;
  if (c.n === 0) return `Atenção ${color}`;
  return numbers ? `${c.n} ${COLOR_ANIMAL[c.color]} ${color}` : `${COLOR_ANIMAL[c.color]} ${color}`;
}
