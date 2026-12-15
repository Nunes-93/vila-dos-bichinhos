// Tela da Cozinha da Vila. Cada aparelho cozinha na SUA cozinha (o freguês dele, a bandeja dele),
// e em cima todo mundo vê como vão os amigos. O freguês mostra no balão o LANCHE que quer, em
// camadas; a criança monta na bandeja e, quando fecha, aparece o ✓ e o freguês leva sozinho.
// Coisa pronta é só tocar; o que vai para a chapa ou para a torneira pede o dedo em cima:
// enquanto a criança segura, a comida doura (ou o copo enche) e a barrinha mostra o ponto.
// Tudo vem do que o anfitrião manda (a "view").

import { clock, robot } from '../../../art/icons';
import { sfx } from '../../../audio/sound';
import { button, h, svg, wait } from '../../../ui/dom';
import { bump, celebrate, confetti } from '../../../ui/game/fx';
import { look } from '../../../ui/look';
import { adultMenu, type MiniHooks } from '../../ui/shared';
import { ROUND_MS } from '../engine/engine';
import { itemKind, missing, type CEvent, type CView, type CViewPlayer, type Item } from '../engine/types';
import { ITEM_NAME, bandeja, certo, chapa, cookingArt, fumaca, itemArt, prato, torneira } from './art';

/** Quanto tempo o avisinho de "cru" / "queimou" fica na chapa. */
const FLASH_MS = 1000;
/** Quando falta menos que isso, o relógio fica vermelho e pulsa. */
const HURRY_MS = 15_000;

export class CozinhaScreen {
  readonly el: HTMLElement;
  private v: CView;
  private readonly off: (() => void)[] = [];
  private readonly top = h('div', { class: 'ck-top' });
  private readonly timeEl = h('div', { class: 'ck-time' }, h('div', { class: 'ck-time-icon', html: svg(clock) }), h('div', { class: 'ck-time-bar' }, h('div', { class: 'ck-time-fill' })));
  private readonly clientEl = h('div', { class: 'ck-client' });
  private readonly panEl = h('div', { class: 'ck-pan' });
  private readonly trayEl = h('div', { class: 'ck-tray' });
  private readonly counterEl = h('div', { class: 'ck-counter' });
  private readonly layer = h('div', { class: 'ck-layer' });
  /** Os botões do balcão ficam os mesmos a partida inteira. */
  private readonly items = new Map<Item, HTMLButtonElement>();
  /** Enquanto tem coisa na chapa, redesenha o ponto a cada quadro. */
  private raf = 0;
  /** Quando esta view chegou (para contar o tempo entre uma e outra). */
  private viewAt = 0;
  /** Item que está com o dedo em cima agora. */
  private holding: Item | null = null;
  private overDone = false;
  private destroyed = false;

  constructor(private hooks: MiniHooks) {
    this.v = hooks.client.mini as CView;
    this.viewAt = performance.now();
    const menu = adultMenu(this.layer, { sound: hooks.sound, toggleSound: hooks.toggleSound, exitQuestion: hooks.exitQuestion, onExit: hooks.onExit });
    this.el = h(
      'div',
      { class: 'screen game-screen mini-screen ck-screen' },
      this.top,
      h('div', { class: 'ck-stage' }, this.clientEl, this.panEl, this.trayEl),
      this.counterEl,
      this.layer,
      menu,
    );
    this.buildCounter();
    // Soltar o dedo em qualquer canto da tela conta como tirar da chapa.
    const release = () => this.release();
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    this.off.push(
      () => window.removeEventListener('pointerup', release),
      () => window.removeEventListener('pointercancel', release),
      hooks.client.on('view', ({ view, events }) => this.update(view as CView, events as CEvent[])),
      hooks.client.on('refused', () => {
        this.holding = null;
        this.render();
      }),
    );
    this.render();
    this.loop();
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    for (const off of this.off) off();
    this.el.remove();
  }

  // ---------------------------------------------------------------------------

  private get me(): CViewPlayer | undefined {
    return this.v.players.find((p) => p.id === this.v.me && !p.out);
  }

  /** Dá para mexer agora (tem freguês esperando e ele não está levando a bandeja). */
  private get cooking(): boolean {
    return this.v.phase.kind === 'open' && !!this.me?.client && this.me?.deliverIn === null;
  }

  /** O que ainda falta na bandeja para fechar o pedido. */
  private get left(): Item[] {
    const me = this.me;
    return me ? missing(me) : [];
  }

  private update(view: CView, events: CEvent[]): void {
    this.v = view;
    this.viewAt = performance.now();
    this.render();
    for (const e of events) this.animate(e);
  }

  // ---------------------------------------------------------------------------
  // Jogadas

  /** Tocou numa coisa do balcão. Pronta: pega. Chapa/torneira: começa e segura. */
  private tap(item: Item): void {
    if (!this.cooking) return;
    if (itemKind(item) === 'ready') {
      this.hooks.client.move({ type: 'take', item });
      return;
    }
    if (this.me?.cook || this.holding) return;
    this.holding = item;
    this.hooks.client.move({ type: 'cook', item });
  }

  /** Tirou o dedo: se estava no ponto vai para a bandeja, senão era cedo (ou queimou). */
  private release(): void {
    if (!this.holding) return;
    this.holding = null;
    this.hooks.client.move({ type: 'stop' });
  }

  // ---------------------------------------------------------------------------
  // Festa e avisos

  private animate(e: CEvent): void {
    const mine = 'player' in e && e.player === this.v.me;
    switch (e.type) {
      case 'client':
        // Chegou freguês novo: o balão e o bichinho dão um pulinho, para a criança reparar.
        if (mine) {
          sfx.boing();
          void bump(this.clientEl, 'ck-pop', 500);
        }
        break;
      case 'took':
        if (mine) {
          sfx.tap();
          void bump(this.trayEl, 'ck-pop', 420);
        }
        break;
      case 'cooking':
        if (mine) sfx.card();
        break;
      case 'cooked':
        if (mine) {
          sfx.good();
          void bump(this.trayEl, 'ck-pop', 500);
        }
        break;
      case 'raw':
        if (mine) {
          sfx.pop();
          this.flash('raw');
        }
        break;
      case 'burnt':
        if (mine) {
          sfx.bad();
          this.flash('burnt');
        }
        break;
      case 'oops':
        if (mine) {
          sfx.pop();
          const el = this.items.get(e.item);
          if (el) void bump(el, 'shake', 400);
        }
        break;
      case 'done':
        // O lanche ficou pronto: ✓ grandão e festa (o freguês leva sozinho).
        if (mine) {
          sfx.fanfare();
          confetti(30, 1500);
        }
        break;
      case 'served': {
        const who = this.v.players.find((p) => p.id === e.player);
        const panel = this.panelOf(e.player);
        if (panel && who) celebrate(panel.querySelector('.ck-avatar'), who.characterId, 1200);
        break;
      }
      case 'gaveUp':
        // Ninguém leva bronca: o freguês só acena e vai embora.
        if (mine) sfx.pop();
        break;
      case 'gameOver':
        if (this.overDone) break;
        this.overDone = true;
        sfx.bell();
        void wait(1500).then(() => !this.destroyed && this.hooks.onOver(this.v));
        break;
    }
  }

  /** Avisinho na chapa que some sozinho (sem texto difícil: marquinha e fumacinha). */
  private flash(kind: 'raw' | 'burnt'): void {
    const el = h('div', { class: `ck-flash ${kind}` }, kind === 'burnt' ? h('div', { class: 'ck-smoke', html: svg(fumaca) }) : h('div', { class: 'ck-raw-mark' }));
    this.panEl.append(el);
    setTimeout(() => el.remove(), FLASH_MS);
  }

  private panelOf(id: string): Element | null {
    return this.top.querySelector(`[data-player="${id}"]`);
  }

  // ---------------------------------------------------------------------------
  // Desenho

  private render(): void {
    if (this.destroyed) return;
    this.renderPlayers();
    this.renderClient();
    this.renderTray();
    this.renderCounter();
    this.renderPan();
  }

  /** Em cima: um painelzinho por cozinha (quem atendeu quantos) e o relógio da rodada. */
  private renderPlayers(): void {
    const panels = this.v.players.map((p) => {
      const lk = look(p);
      const el = h(
        'div',
        { class: `ck-player${p.out ? ' out' : ''}${p.id === this.v.me ? ' me' : ''}`, 'data-player': p.id },
        h('div', { class: 'ck-avatar', html: svg(lk.art, 'character') }),
        h(
          'div',
          { class: 'ck-player-info' },
          p.name ? h('div', { class: 'ck-name' }, p.name) : null,
          h('div', { class: 'ck-served' }, h('div', { class: 'ck-plate', html: svg(prato) }), h('span', {}, String(p.served))),
        ),
        p.bot ? h('div', { class: 'ck-robot', html: svg(robot) }) : null,
      );
      el.style.setProperty('--pc', lk.color);
      return el;
    });
    const total = ROUND_MS[this.v.difficulty];
    const leftMs = this.v.phase.kind === 'open' ? Math.max(0, this.v.phase.msLeft ?? 0) : 0;
    const fill = this.timeEl.querySelector('.ck-time-fill') as HTMLElement;
    fill.style.width = `${Math.min(100, (leftMs / total) * 100).toFixed(1)}%`;
    this.timeEl.classList.toggle('hurry', leftMs > 0 && leftMs < HURRY_MS);
    this.top.replaceChildren(...panels, this.timeEl);
  }

  /** O freguês e o balão com o lanche que ele quer (o que já está na bandeja fica firme). */
  private renderClient(): void {
    const me = this.me;
    const client = me?.client;
    if (!client) {
      const over = this.v.phase.kind === 'over';
      this.clientEl.className = 'ck-client';
      this.clientEl.replaceChildren(h('div', { class: 'ck-closed' }, over ? 'Fim!' : this.v.me ? 'A cozinha fechou' : 'Olhando os amigos'));
      return;
    }
    const lk = look({ characterId: client.characterId, colorId: client.colorId });
    const left = new Set(this.left);
    // O combo aparece em fila: o que já está na bandeja ganha um tiquinho verde.
    const parts = client.order.map((item) =>
      h('div', { class: `ck-want${left.has(item) ? '' : ' done'}`, html: svg(itemArt(item)), 'aria-label': ITEM_NAME[item] }),
    );
    // Paciência: a barrinha embaixo do freguês vai sumindo (e ele fica sem jeito no fim).
    const rest = Math.max(0, Math.min(1, client.waitLeft / Math.max(1, client.patience)));
    const happy = me!.deliverIn !== null;
    this.clientEl.className = `ck-client${happy ? ' happy' : rest > 0.5 ? '' : rest > 0.2 ? ' waiting' : ' impatient'}`;
    const bar = h('div', { class: 'ck-patience' }, h('div', { class: 'ck-patience-fill' }));
    (bar.firstElementChild as HTMLElement).style.width = `${(happy ? 100 : rest * 100).toFixed(1)}%`;
    const avatar = h('div', { class: 'ck-client-avatar', html: svg(lk.art, 'character') });
    avatar.style.setProperty('--pc', lk.color);
    this.clientEl.replaceChildren(h('div', { class: 'ck-bubble' }, ...parts), avatar, bar);
  }

  /** A bandeja: o que já está pronto, esperando o freguês. */
  private renderTray(): void {
    const me = this.me;
    const tray = me?.tray ?? [];
    const parts = tray.map((item) => h('div', { class: 'ck-tray-item', html: svg(itemArt(item)), 'aria-label': ITEM_NAME[item] }));
    const done = me?.deliverIn !== null && me?.deliverIn !== undefined;
    this.trayEl.classList.toggle('done', done);
    const kids: HTMLElement[] = [h('div', { class: 'ck-tray-art', html: svg(bandeja) }), h('div', { class: 'ck-tray-row' }, ...parts)];
    if (done) kids.push(h('div', { class: 'ck-done', html: svg(certo) }));
    this.trayEl.replaceChildren(...kids);
  }

  /** O balcão: um botão por coisa, sempre nos mesmos lugares. */
  private buildCounter(): void {
    this.items.clear();
    // Os botões dividem a largura do balcão por igual (5, 6 ou 10, conforme o nível).
    this.counterEl.style.setProperty('--n', String(this.v.counter.length));
    this.counterEl.replaceChildren(
      ...this.v.counter.map((item) => {
        const kind = itemKind(item);
        const el = button(
          h('div', { class: 'ck-item-inner' }, h('div', { class: 'ck-item-art', html: svg(itemArt(item)) }), kind === 'ready' ? null : h('div', { class: 'ck-hold' })),
          () => undefined,
          `ck-item ${kind}`,
          ITEM_NAME[item],
          120,
        );
        // Coisa pronta: um toque. Chapa e torneira: tem que segurar o dedo.
        el.addEventListener('pointerdown', (ev) => {
          ev.preventDefault();
          this.tap(item);
        });
        el.addEventListener('contextmenu', (ev) => ev.preventDefault());
        this.items.set(item, el);
        return el;
      }),
    );
  }

  private renderCounter(): void {
    const want = new Set(this.left);
    const busy = !!this.me?.cook;
    for (const [item, el] of this.items) {
      el.classList.toggle('want', this.cooking && want.has(item));
      el.classList.toggle('live', this.cooking);
      el.classList.toggle('busy', busy && itemKind(item) !== 'ready');
    }
  }

  /** A chapa (ou a torneira) com o que está no fogo agora e a barrinha do ponto. */
  private renderPan(): void {
    const cook = this.me?.cook;
    if (!cook) {
      this.panEl.classList.remove('on', 'drink', 'good');
      this.panEl.replaceChildren(h('div', { class: 'ck-pan-art', html: svg(chapa) }));
      return;
    }
    const drink = cook.kind === 'drink';
    this.panEl.classList.add('on');
    this.panEl.classList.toggle('drink', drink);
    this.panEl.replaceChildren(
      h('div', { class: 'ck-pan-art', html: svg(drink ? torneira : chapa) }),
      h('div', { class: 'ck-cooking' }),
      h('div', { class: 'ck-bar' }, h('div', { class: 'ck-bar-good' }), h('div', { class: 'ck-bar-fill' })),
    );
    this.paint();
  }

  /** Pinta o ponto com o relógio deste aparelho (entre uma view e outra). */
  private paint(): void {
    const cook = this.me?.cook;
    const art = this.panEl.querySelector('.ck-cooking') as HTMLElement | null;
    if (!cook || !art) return;
    const readyAt = Math.max(1, cook.elapsed + cook.readyIn);
    const burnAt = Math.max(readyAt + 1, cook.elapsed + cook.burnIn);
    const e = cook.elapsed + (performance.now() - this.viewAt);
    const t = e < readyAt ? e / readyAt : 1 + (e - readyAt) / (burnAt - readyAt);
    art.innerHTML = svg(cookingArt(cook.item, Math.min(2, t)));
    const fill = this.panEl.querySelector('.ck-bar-fill') as HTMLElement | null;
    const good = this.panEl.querySelector('.ck-bar-good') as HTMLElement | null;
    // A faixa verde é o pedaço "no ponto": da hora de ficar bom até queimar.
    if (good) good.style.left = `${((readyAt / burnAt) * 100).toFixed(1)}%`;
    if (fill) fill.style.width = `${Math.min(100, (e / burnAt) * 100).toFixed(1)}%`;
    this.panEl.classList.toggle('good', t >= 1 && t < 2);
  }

  private loop(): void {
    const step = () => {
      if (this.destroyed) return;
      if (this.me?.cook) this.paint();
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
}
