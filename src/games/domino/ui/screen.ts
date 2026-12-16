// Tela do Dominó da Vila: os outros jogadores em cima, a mesa no meio (com a bolinha do número
// aberto em cada ponta), o monte à direita e a minha mão deitada embaixo. Tudo vem do que o
// anfitrião manda (a "view"); a tela só anima e manda jogadas. Sem textos para ler.

import { arrowRight, crown } from '../../../art/icons';
import { sfx } from '../../../audio/sound';
import type { RoomClient } from '../../../net/client';
import { button, h, svg, wait } from '../../../ui/dom';
import { bump, celebrate, confetti } from '../../../ui/game/fx';
import { look } from '../../../ui/look';
import { adultMenu, type MiniHooks } from '../../ui/shared';
import { encaixa, serve } from '../engine/engine';
import type { DEvent, DPlayer, DView, Peca, Ponta } from '../engine/types';
import { tileArt, tileBack, tileLabel, tileSvg } from './art';
import { handLayout, mesaLayout } from './mesa';

type ViewPlayer = DView['players'][number];

const avatarHtml = (p: { characterId: string; colorId?: string }) => svg(look(p).art, 'character');
const eyeIcon = `<ellipse cx="50" cy="50" rx="40" ry="28" fill="#fff" stroke="#4A3428" stroke-width="7"/><circle cx="50" cy="50" r="16" fill="#4A3428"/><circle cx="56" cy="44" r="5" fill="#fff"/>`;
const passIcon = `<circle cx="50" cy="50" r="38" fill="#fff" stroke="#9AA9C7" stroke-width="8"/><path d="M30 50 H70 M56 36 L70 50 L56 64" fill="none" stroke="#7D8BA8" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Seta gorda amarela que aponta para quem é da vez (igual à do Bicho Baralho). */
/** Um lugar na cobrinha: uma peça da mesa, ou o lugar pontilhado de uma das pontas. */
interface MesaItem {
  peca?: DView['mesa'][number];
  ponta?: Ponta;
  dupla: boolean;
}

const turnPointer = `<path d="M50 4 L92 48 H68 V96 H32 V48 H8 Z" fill="#FFD23F" stroke="#4A3428" stroke-width="7" stroke-linejoin="round"/>`;
const robotIcon = `<rect x="22" y="30" width="56" height="44" rx="12" fill="#B9C3D3" stroke="#4A3428" stroke-width="6"/><circle cx="40" cy="52" r="6" fill="#4A3428"/><circle cx="60" cy="52" r="6" fill="#4A3428"/><path d="M50 30 V18" stroke="#4A3428" stroke-width="6"/><circle cx="50" cy="15" r="6" fill="#F25C54" stroke="#4A3428" stroke-width="4"/>`;

export class DominoScreen {
  readonly el: HTMLElement;
  private v: DView;
  private readonly off: (() => void)[] = [];
  private readonly others = h('div', { class: 'dm-others' });
  private readonly mesa = h('div', { class: 'dm-mesa' });
  private readonly monte = h('div', { class: 'dm-monte-box' });
  private readonly meBar = h('div', { class: 'dm-me' });
  private readonly hand = h('div', { class: 'dm-hand' });
  private readonly side = h('div', { class: 'dm-side' });
  private readonly layer = h('div', { class: 'dm-layer' });
  /** Já mandei uma jogada e espero a resposta (evita toque duplo). */
  private pending = false;
  /** Peça escolhida que cabe nas DUAS pontas: espera o toque na ponta. */
  private escolhida: number | null = null;
  private overlayKey = '';
  private overDone = false;
  private destroyed = false;

  constructor(private hooks: MiniHooks) {
    this.v = hooks.client.mini as DView;
    const menu = adultMenu(this.layer, { onExit: hooks.onExit, exitNote: hooks.exitNote });
    this.el = h('div', { class: 'screen game-screen mini-screen dm-screen' }, this.others, this.mesa, this.monte, this.meBar, this.hand, this.side, this.layer, menu);
    this.off.push(
      hooks.client.on('view', ({ view, events }) => this.update(view as DView, events as DEvent[])),
      hooks.client.on('refused', () => {
        this.pending = false;
        this.escolhida = null;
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

  /** Dá para jogar agora (é a minha vez e a rodada está rolando)? */
  private get live(): boolean {
    return this.myTurn && this.v.phase.kind === 'play' && !this.pending;
  }

  private get temJogada(): boolean {
    return !!this.me?.hand.some((p) => serve(this.v, p));
  }

  private send(move: Parameters<RoomClient['move']>[0]): void {
    if (this.pending) return;
    this.pending = true;
    this.hooks.client.move(move);
  }

  private update(view: DView, events: DEvent[]): void {
    // De onde saem as peças que voam (antes de redesenhar).
    const from = new Map<DEvent, DOMRect>();
    for (const e of events) {
      if (e.type === 'played') {
        const src = e.player === this.v.me ? this.hand.querySelector(`[data-id="${e.peca.id}"]`) : this.panelOf(e.player);
        if (src) from.set(e, src.getBoundingClientRect());
      } else if (e.type === 'drew') {
        const pilha = this.monte.querySelector('.dm-monte-heap');
        if (pilha) from.set(e, pilha.getBoundingClientRect());
      }
    }
    this.v = view;
    this.pending = false;
    this.escolhida = null;
    this.render();
    for (const e of events) this.animate(e, from.get(e));
  }

  private panelOf(id: string): Element | null {
    return id === this.v.me ? this.meBar : this.others.querySelector(`[data-player="${id}"]`);
  }

  private animate(e: DEvent, src: DOMRect | undefined): void {
    switch (e.type) {
      case 'played': {
        sfx.card();
        const dst = this.mesa.querySelector(`[data-id="${e.peca.id}"]`);
        if (src && dst) void this.fly(e.peca, src, dst.getBoundingClientRect());
        break;
      }
      case 'drew': {
        sfx.pop();
        // A peça comprada vem voando do monte até o lugar dela na mão, em vez de surgir ali.
        const minhas = e.player === this.v.me ? (e.pecas ?? []) : [];
        minhas.forEach((p, i) => {
          const dst = this.hand.querySelector(`[data-id="${p.id}"]`);
          if (src && dst) void wait(i * 160).then(() => this.fly({ ...p, dupla: false }, src, dst.getBoundingClientRect(), dst));
        });
        break;
      }
      case 'passed': {
        // Quem passou ganha uma setinha rapidinho em cima do bichinho.
        const panel = this.panelOf(e.player);
        if (panel) this.badge(panel, passIcon);
        break;
      }
      case 'roundWon': {
        sfx.fanfare();
        confetti(50, 2000);
        for (const id of e.winners) {
          const p = this.v.players.find((x) => x.id === id);
          const panel = this.panelOf(id)?.querySelector('.dm-avatar');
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

  /** No nível de começar, a peça leva o algarismo escrito no cantinho; nos outros, só bolinha. */
  private get numero(): boolean {
    return this.v.difficulty === 'passos';
  }

  /** Uma peça voando de um lugar para outro (por cima de tudo). */
  private async fly(peca: { a: number; b: number; dupla: boolean }, a: DOMRect, b: DOMRect, chegada?: Element | null): Promise<void> {
    const deitada = peca.dupla;
    const el = h('div', { class: 'dm-flying', html: tileSvg(tileArt(peca.a, peca.b, deitada, this.numero), deitada) });
    Object.assign(el.style, { left: '0', top: '0', width: `${b.width}px`, height: `${b.height}px` });
    document.body.append(el);
    // Enquanto a peça está no ar, o lugar dela fica vazio: senão ela aparecia no destino antes
    // de chegar, e a viagem virava enfeite.
    const alvo = chegada as HTMLElement | null | undefined;
    if (alvo) alvo.style.visibility = 'hidden';
    const sx = a.width / b.width;
    // Um arquinho no meio do caminho, para a peça parecer que anda em vez de escorregar.
    const mx = (a.left + b.left) / 2;
    const my = (a.top + b.top) / 2 - Math.max(5, Math.hypot(b.left - a.left, b.top - a.top) * 0.14);
    await el.animate(
      [
        { transform: `translate(${a.left}px, ${a.top}px) scale(${sx}) rotate(0deg)`, opacity: 0.92 },
        { transform: `translate(${mx}px, ${my}px) scale(${((sx + 1) / 2).toFixed(3)}) rotate(-7deg)`, opacity: 1, offset: 0.52 },
        { transform: `translate(${b.left}px, ${b.top}px) scale(1) rotate(0deg)`, opacity: 1 },
      ],
      { duration: 540, easing: 'cubic-bezier(.34,.68,.38,1)' },
    ).finished.catch(() => {});
    el.remove();
    if (alvo) alvo.style.visibility = '';
  }

  /** Um sinal rápido por cima de um painel (ex.: passou a vez). */
  private badge(target: Element, icon: string): void {
    const r = target.getBoundingClientRect();
    const el = h('div', { class: 'dm-burst', html: svg(icon) });
    Object.assign(el.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px` });
    document.body.append(el);
    void el.animate([{ transform: 'translate(-50%, -50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%, -50%) scale(1.3)', opacity: 1, offset: 0.4 }, { transform: 'translate(-50%, -50%) scale(1.3)', opacity: 0 }], { duration: 1200, easing: 'ease-out' }).finished.then(() => el.remove());
  }

  // ---------------------------------------------------------------------------
  // Desenho

  private render(): void {
    if (this.destroyed) return;
    // Na minha vez a tela inteira ganha uma moldura amarela (igual ao Bicho Baralho).
    this.el.classList.toggle('my-turn', this.myTurn && this.v.phase.kind === 'play');
    this.renderOthers();
    this.renderMesa();
    this.renderMonte();
    this.renderMe();
    this.renderHand();
    this.renderSide();
    this.renderOverlay();
  }

  private crowns(p: DPlayer): HTMLElement {
    return h('div', { class: 'dm-badges' }, h('div', { class: 'dm-badge crowns', html: svg(crown) }, h('span', {}, String(p.crowns))));
  }

  private renderOthers(): void {
    this.others.replaceChildren(
      ...this.v.players
        .filter((p) => p.id !== this.v.me)
        .map((p) => {
          const lk = look(p);
          const current = this.v.players[this.v.current]?.id === p.id && !p.out;
          const el = h(
            'div',
            { class: `dm-player${current ? ' current' : ''}${p.out ? ' out' : ''}${current && p.bot ? ' thinking' : ''}`, 'data-player': p.id },
            h('div', { class: 'dm-avatar', html: avatarHtml(p) }),
            h(
              'div',
              { class: 'dm-player-info' },
              p.name ? h('div', { class: 'dm-name' }, p.name) : null,
              h('div', { class: 'dm-count' }, h('div', { class: 'dm-mini-back', html: tileSvg(tileBack(), false) }), h('span', {}, String(p.count))),
              this.crowns(p),
            ),
            p.bot ? h('div', { class: 'dm-robot', html: svg(robotIcon) }) : null,
            // De quem é a vez: seta amarela apontando para o bichinho, para todo mundo ver.
            current ? h('div', { class: 'dm-turn-mark', html: svg(turnPointer) }) : null,
          );
          el.style.setProperty('--pc', lk.color);
          return el;
        }),
    );
  }

  private renderMesa(): void {
    const v = this.v;
    if (!v.mesa.length) {
      // Mesa vazia: um lugar pontilhado dizendo "a primeira peça vai aqui".
      this.mesa.classList.add('uma');
      this.mesa.replaceChildren(h('div', { class: `dm-vaga${this.live ? ' live' : ''}` }));
      return;
    }
    // A peça cabe nas duas pontas: aparece um lugar pontilhado em cada ponta, para tocar. Os
    // lugares entram na conta da cobrinha, senão a fila estouraria quando eles aparecem.
    const itens: MesaItem[] = v.mesa.map((peca) => ({ peca, dupla: peca.dupla }));
    if (this.escolhida !== null) {
      itens.unshift({ ponta: 'esq', dupla: false });
      itens.push({ ponta: 'dir', dupla: false });
    }
    const { comp, filas } = mesaLayout(itens);
    this.mesa.style.setProperty('--tl', `${comp}rem`);
    this.mesa.classList.toggle('uma', filas.length <= 1);
    // A fila de ida corre para a direita e a de volta para a esquerda: é a volta da cobrinha.
    this.mesa.replaceChildren(
      ...filas.map((fila, i) => h('div', { class: `dm-fila${i % 2 ? ' volta' : ''}` }, ...fila.map((it) => this.desenhaItem(it)))),
    );
  }

  private desenhaItem(it: MesaItem): HTMLElement {
    if (it.ponta) {
      return button('', () => this.tapPonta(it.ponta!), 'dm-fim', it.ponta === 'esq' ? 'Pôr nesta ponta' : 'Pôr na outra ponta', 200);
    }
    const p = it.peca!;
    // A peça comum fica em pé e a dupla atravessada: é a dupla que sai da fila, como na mesa.
    const el = h('div', { class: `dm-tile dm-mesa-tile${p.dupla ? ' dupla' : ''}`, html: tileSvg(tileArt(p.a, p.b, p.dupla, this.numero), p.dupla) });
    el.dataset.id = String(p.id);
    return el;
  }

  private renderMonte(): void {
    const v = this.v;
    const pode = this.live && !!v.monteCount && !this.temJogada;
    // Um montinho de peças viradas para baixo, meio tortas — não é um baralho empilhado.
    const soltas = Array.from({ length: Math.min(3, v.monteCount) }, (_, i) => h('div', { class: `dm-monte-peca p${i}`, html: tileSvg(tileBack(), false) }));
    const pilha = h('div', { class: 'dm-monte-heap' }, ...(soltas.length ? soltas : [h('div', { class: 'dm-monte-peca p2 vazio' })]), h('div', { class: 'dm-monte-count' }, String(v.monteCount)));
    this.monte.replaceChildren(button(pilha, () => this.tapMonte(pode), `dm-monte${pode ? ' can-draw' : ''}${v.monteCount ? '' : ' vazio'}`, 'Comprar uma peça'));
  }

  private renderMe(): void {
    const me = this.me;
    if (!me) {
      this.meBar.replaceChildren(h('div', { class: 'dm-watch', html: svg(eyeIcon) }));
      this.meBar.className = 'dm-me watching';
      return;
    }
    const lk = look(me);
    this.meBar.className = `dm-me${this.myTurn ? ' current' : ''}`;
    this.meBar.style.setProperty('--pc', lk.color);
    const partes: HTMLElement[] = [h('div', { class: 'dm-avatar', html: avatarHtml(me) }), this.crowns(me)];
    if (this.myTurn) partes.unshift(h('div', { class: 'dm-turn-mark', html: svg(turnPointer) }));
    this.meBar.replaceChildren(...partes);
  }

  private renderHand(): void {
    const me = this.me;
    if (!me) return this.hand.replaceChildren();
    const v = this.v;
    const n = me.hand.length;
    // Na mão a peça fica EM PÉ, como se segura no dominó de mesa: ocupa metade da largura.
    // Escolhe o maior tamanho que ainda cabe, testando uma, duas ou três fileiras.
    const { larg, porFileira } = handLayout(n);
    this.hand.style.setProperty('--hw', `${larg.toFixed(2)}rem`);
    this.hand.style.setProperty('--hmax', `${(porFileira * (larg + 1)).toFixed(2)}rem`);
    // A ajuda acende as peças que servem; em "Olho vivo" a criança acha sozinha.
    const hint = v.difficulty !== 'olho';
    this.hand.replaceChildren(
      ...me.hand.map((p) => {
        const ok = this.live && serve(v, p);
        const el = button(tileSvg(tileArt(p.a, p.b, false, this.numero), false), () => this.tapPeca(p, el), `dm-tile dm-hand-tile${ok && hint ? ' dm-hint' : ''}${this.escolhida === p.id ? ' escolhida' : ''}`, tileLabel(p.a, p.b), 200);
        el.dataset.id = String(p.id);
        return el;
      }),
    );
  }

  /** Ao lado da mão: passar a vez (só quando o monte acabou e nada serve). */
  private renderSide(): void {
    const mostra = this.live && !this.v.monteCount && !this.temJogada;
    this.side.replaceChildren(
      mostra
        ? button(svg(arrowRight), () => {
            sfx.tap();
            this.send({ type: 'pass' });
          }, 'icon-btn dm-pass', 'Passar a vez')
        : h('div', {}),
    );
  }

  // ---------------------------------------------------------------------------
  // Toques

  private tapPeca(peca: Peca, el: HTMLElement): void {
    if (!this.live) return void bump(el, 'shake', 400);
    const esq = encaixa(this.v, peca, 'esq');
    const dir = encaixa(this.v, peca, 'dir');
    if (!esq && !dir) {
      // Não casa com nenhuma ponta: balança, som neutro e as pontas piscam para comparar.
      sfx.pop();
      void bump(el, 'shake', 450);
      // Pisca as duas peças das pontas, que são com quem ela teria de casar.
      const extremos = this.mesa.querySelectorAll('.dm-mesa-tile');
      for (const i of [0, extremos.length - 1]) if (extremos[i]) void bump(extremos[i], 'flash', 1200);
      return;
    }
    sfx.tap();
    // Cabe nas duas pontas: a criança escolhe tocando na ponta que quiser.
    if (esq && dir && this.v.mesa.length) {
      this.escolhida = this.escolhida === peca.id ? null : peca.id;
      return this.render();
    }
    this.escolhida = null;
    this.send({ type: 'play', peca: peca.id, ponta: dir ? 'dir' : 'esq' });
  }

  private tapPonta(ponta: Ponta): void {
    const id = this.escolhida;
    if (id === null || !this.live) return;
    this.escolhida = null;
    sfx.tap();
    this.send({ type: 'play', peca: id, ponta });
  }

  private tapMonte(pode: boolean): void {
    if (pode) {
      sfx.tap();
      return this.send({ type: 'draw' });
    }
    const pilha = this.monte.querySelector('.dm-monte');
    if (pilha) void bump(pilha, 'shake', 400);
  }

  // ---------------------------------------------------------------------------
  // Por cima: fim de rodada e fim de partida

  private renderOverlay(): void {
    const v = this.v;
    const key = `${v.step}:${v.phase.kind}`;
    if (key === this.overlayKey) return;
    this.overlayKey = key;
    this.layer.querySelectorAll('.dm-overlay').forEach((o) => o.remove());
    const ph = v.phase;
    if (ph.kind !== 'roundOver' && ph.kind !== 'over') return;
    const winners = ph.winners.map((id) => v.players.find((p) => p.id === id)).filter(Boolean) as ViewPlayer[];
    this.layer.append(
      h(
        'div',
        { class: 'overlay dm-overlay soft' },
        h(
          'div',
          { class: 'modal dm-round' },
          h('div', { class: 'dm-round-crown', html: svg(crown) }),
          h('div', { class: 'dm-round-winners' }, ...winners.map((p) => h('div', { class: 'dm-avatar big', html: avatarHtml(p) }))),
          v.rounds > 1 ? h('div', { class: 'dm-rounds' }, ...Array.from({ length: v.rounds }, (_, i) => h('div', { class: `dm-round-dot${i < v.round ? ' done' : ''}`, html: svg(crown) }))) : null,
        ),
      ),
    );
  }
}
