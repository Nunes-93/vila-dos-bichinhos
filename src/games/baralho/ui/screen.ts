// Tela do Bicho Baralho (regras do UNO): outros jogadores em cima, monte e mesa no centro, a
// minha mão em leque embaixo. Tudo vem do que o anfitrião manda (a "view"); a tela só anima e
// manda jogadas. Sem textos para ler: números grandes, cores, bichinhos e ícones.

import { arrowRight, bell, crown } from '../../../art/icons';
import { sfx } from '../../../audio/sound';
import type { RoomClient } from '../../../net/client';
import { button, h, svg, wait } from '../../../ui/dom';
import { bump, celebrate, confetti } from '../../../ui/game/fx';
import { look } from '../../../ui/look';
import { adultMenu, type MiniHooks } from '../../ui/shared';
import { canPlay } from '../engine/engine';
import { BCOLORS, type BColor, type BEvent, type BPlayer, type BView, type Card } from '../engine/types';
import { cardBack, cardFace, cardLabel, cardSvg, colorOf, ensureSprite, handLayout } from './cards';

type ViewPlayer = BView['players'][number];

const avatarHtml = (p: { characterId: string; colorId?: string }) => svg(look(p).art, 'character');
const eyeIcon = `<ellipse cx="50" cy="50" rx="40" ry="28" fill="#fff" stroke="#4A3428" stroke-width="7"/><circle cx="50" cy="50" r="16" fill="#4A3428"/><circle cx="56" cy="44" r="5" fill="#fff"/>`;
const skipIcon = `<circle cx="50" cy="50" r="38" fill="#fff" stroke="#F25C54" stroke-width="10"/><line x1="24" y1="76" x2="76" y2="24" stroke="#F25C54" stroke-width="10" stroke-linecap="round"/>`;
/** Seta do sentido da vez (gira ao inverter). */
const turnArrow = `<path d="M20 50 A30 30 0 1 1 50 80" fill="none" stroke="#4A3428" stroke-width="9" stroke-linecap="round"/><path d="M36 70 L52 86 L56 66Z" fill="#4A3428"/>`;
/** Seta gorda amarela que aponta para quem é da vez agora (aponta para cima; o CSS vira ao contrário na minha). */
const turnPointer = `<path d="M50 4 L92 48 H68 V96 H32 V48 H8 Z" fill="#FFD23F" stroke="#4A3428" stroke-width="7" stroke-linejoin="round"/>`;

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
    const menu = adultMenu(this.layer, { onExit: hooks.onExit, exitNote: hooks.exitNote });
    this.el = h('div', { class: 'screen game-screen mini-screen bb-screen' }, this.others, this.table, this.meBar, this.hand, this.side, this.layer, menu);
    this.off.push(
      hooks.client.on('view', ({ view, events }) => this.update(view as BView, events as BEvent[])),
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

  private playable(c: Card): boolean {
    return canPlay(this.v, c);
  }

  private send(move: Parameters<RoomClient['move']>[0]): void {
    if (this.pending) return;
    this.pending = true;
    this.hooks.client.move(move);
  }

  private update(view: BView, events: BEvent[]): void {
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
        if (src && dst) void this.fly(cardFace(e.card), src, dst.getBoundingClientRect());
        break;
      }
      case 'drew': {
        sfx.pop();
        const mine = e.player === this.v.me;
        (e.cards ?? Array.from({ length: e.count }, () => null)).forEach((card, i) => {
          const dst = mine && card ? this.hand.querySelector(`[data-id="${card.id}"]`) : this.panelOf(e.player);
          // Para a minha carta o destino é o lugar dela na mão, que fica vazio até ela chegar.
          if (src && dst) void wait(i * 160).then(() => this.fly(card && mine ? cardFace(card) : cardBack(), src, dst.getBoundingClientRect(), mine && card ? dst : null));
        });
        break;
      }
      case 'skipped': {
        // Quem perdeu a vez ganha um "proibido" rapidinho em cima do bichinho.
        const panel = this.panelOf(e.player);
        if (panel) this.badge(panel, skipIcon);
        break;
      }
      case 'reversed': {
        const arrow = this.table.querySelector('.bb-direction');
        if (arrow) void bump(arrow, 'spin', 700);
        sfx.boing();
        break;
      }
      case 'bell':
        sfx.bell();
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
  private async fly(inner: string, a: DOMRect, b: DOMRect, chegada?: Element | null): Promise<void> {
    const el = h('div', { class: 'bb-flying', html: cardSvg(inner) });
    Object.assign(el.style, { left: '0', top: '0', width: `${b.width}px`, height: `${b.height}px` });
    document.body.append(el);
    // Enquanto a carta está no ar, o lugar dela fica vazio: senão ela aparecia no destino antes
    // de chegar, e a viagem virava enfeite.
    const alvo = chegada as HTMLElement | null | undefined;
    if (alvo) alvo.style.visibility = 'hidden';
    // Ela sai PEQUENA do meio de onde veio e vai crescendo até o tamanho que vai ter quando
    // pousar. Nunca maior que isso: uma carta gigante atravessando a mesa parece outra coisa
    // passando por cima, e não a carta que está sendo jogada.
    const MINI = 0.55;
    const sx = a.left + a.width / 2 - (b.width * MINI) / 2;
    const sy = a.top + a.height / 2 - (b.height * MINI) / 2;
    // Um arquinho no meio do caminho, para a carta parecer que anda em vez de escorregar.
    const mx = (sx + b.left) / 2;
    const my = (sy + b.top) / 2 - Math.max(5, Math.hypot(b.left - sx, b.top - sy) * 0.14);
    await el.animate(
      [
        { transform: `translate(${sx}px, ${sy}px) scale(${MINI}) rotate(0deg)`, opacity: 0.92 },
        { transform: `translate(${mx}px, ${my}px) scale(${((MINI + 1) / 2).toFixed(3)}) rotate(-7deg)`, opacity: 1, offset: 0.52 },
        { transform: `translate(${b.left}px, ${b.top}px) scale(1) rotate(0deg)`, opacity: 1 },
      ],
      { duration: 540, easing: 'cubic-bezier(.34,.68,.38,1)' },
    ).finished.catch(() => {});
    el.remove();
    if (alvo) alvo.style.visibility = '';
  }

  /** Um sinal rápido por cima de um painel (ex.: perdeu a vez). */
  private badge(target: Element, icon: string): void {
    const r = target.getBoundingClientRect();
    const el = h('div', { class: 'bb-burst', html: svg(icon) });
    Object.assign(el.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px` });
    document.body.append(el);
    void el.animate([{ transform: 'translate(-50%, -50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%, -50%) scale(1.3)', opacity: 1, offset: 0.4 }, { transform: 'translate(-50%, -50%) scale(1.3)', opacity: 0 }], { duration: 1200, easing: 'ease-out' }).finished.then(() => el.remove());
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

  private crowns(p: BPlayer): HTMLElement {
    return h('div', { class: 'bb-badges' }, h('div', { class: 'bb-badge crowns', html: svg(crown) }, h('span', {}, String(p.crowns))));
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
              this.crowns(p),
            ),
            p.bot ? h('div', { class: 'bb-robot', html: svg(robotIcon) }) : null,
            // De quem é a vez: seta amarela apontando para o bichinho, para todo mundo ver.
            current ? h('div', { class: 'bb-turn-mark', html: svg(turnPointer) }) : null,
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
    const canDraw = this.myTurn && ph.kind === 'play';
    const pile = button(
      h('div', { class: 'bb-pile-stack' }, h('div', { class: 'bb-card', html: cardSvg(cardBack()) }), h('div', { class: 'bb-pile-count' }, String(v.pileCount))),
      () => this.tapPile(canDraw),
      `bb-pile${canDraw && !this.me!.hand.some((c) => this.playable(c)) ? ' can-draw' : ''}`,
      'Comprar uma carta',
    );
    const swatch = h('div', { class: 'bb-color', html: svg(colorBall(v.color)) });
    const direction = h('div', { class: `bb-direction${v.direction === -1 ? ' back' : ''}`, html: svg(turnArrow) });
    // As coroas que faltam para levar a partida: as minhas já ganhas acesas, e a que estou
    // buscando agora piscando. Quem só assiste vê as do bichinho que está na frente.
    const minhas = v.players.find((p) => p.id === v.me)?.crowns ?? Math.max(0, ...v.players.map((p) => p.crowns));
    const rounds = h(
      'div',
      { class: 'bb-rounds' },
      ...Array.from({ length: v.wins }, (_, i) => h('div', { class: `bb-round-dot${i < minhas ? ' done' : i === minhas ? ' now' : ''}`, html: svg(crown) })),
    );
    const topEl = h('div', { class: 'bb-top bb-card', html: top ? cardSvg(cardFace(top)) : '' });
    this.table.replaceChildren(pile, topEl, h('div', { class: 'bb-table-side' }, swatch, direction), v.wins > 1 ? rounds : h('div', {}));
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
    const partes: HTMLElement[] = [h('div', { class: 'bb-avatar', html: avatarHtml(me) }), this.crowns(me)];
    if (this.myTurn) partes.unshift(h('div', { class: 'bb-turn-mark', html: svg(turnPointer) }));
    this.meBar.replaceChildren(...partes);
  }

  private renderHand(): void {
    const me = this.me;
    if (!me) return this.hand.replaceChildren();
    const v = this.v;
    const ph = v.phase;
    const n = me.hand.length;
    const { cw, step } = handLayout(n);
    this.hand.style.setProperty('--cw', `${cw.toFixed(2)}rem`);
    // A ajuda acende as cartas que servem; em "Olho vivo" a criança acha sozinha.
    const hint = v.difficulty !== 'olho';
    this.hand.replaceChildren(
      ...me.hand.map((c, i) => {
        const mid = (n - 1) / 2;
        const live = this.myTurn && (ph.kind === 'play' || (ph.kind === 'drawn' && ph.card === c.id));
        const ok = live && this.playable(c);
        const el = button(cardSvg(cardFace(c)), () => this.tapCard(c, el), `bb-card bb-hand-card${ok && hint ? ' bb-hint' : ''}${ph.kind === 'drawn' && ph.card === c.id ? ' drawn' : ''}`, cardLabel(c), 200);
        el.dataset.id = String(c.id);
        el.style.setProperty('--x', `${(i - mid) * step}rem`);
        el.style.setProperty('--r', `${(i - mid) * Math.min(4, 24 / Math.max(1, n))}deg`);
        el.style.setProperty('--y', `${Math.abs(i - mid) * Math.min(1.2, 8 / Math.max(1, n))}rem`);
        // Cada carta fica por cima da anterior e nunca pula na frente das outras: assim o
        // cantinho do número, que fica à esquerda, aparece em TODAS as cartas da mão. A que
        // dá para jogar se mostra subindo e com a moldura amarela por dentro dela mesma.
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
    const ph = this.v.phase;
    const live = this.myTurn && (ph.kind === 'play' || (ph.kind === 'drawn' && ph.card === c.id));
    if (!live || this.pending) return void bump(el, 'shake', 400);
    if (!this.playable(c)) {
      // Não combina: balança, som neutro e a mesa pisca a cor e a carta para comparar.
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
  }

  // ---------------------------------------------------------------------------
  // Por cima: campainha, escolha de cor, fim de rodada

  private renderOverlay(): void {
    const v = this.v;
    const key = `${v.step}:${v.phase.kind}`;
    if (key === this.overlayKey) return;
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
            // Quantas coroas quem ganhou a rodada já tem, das que levam a partida.
            v.wins > 1 ? h('div', { class: 'bb-rounds' }, ...Array.from({ length: v.wins }, (_, i) => h('div', { class: `bb-round-dot${i < Math.max(0, ...winners.map((p) => p.crowns)) ? ' done' : ''}`, html: svg(crown) }))) : null,
          ),
        );
      }
      default:
        return null;
    }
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
