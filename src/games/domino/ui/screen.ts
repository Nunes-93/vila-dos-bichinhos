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
import type { DEvent, DPlayer, DView, MaoAberta, Peca, Ponta } from '../engine/types';
import { tileArt, tileBack, tileLabel, tileSvg } from './art';
import { MAO_H, MAO_W, MESA_H, MESA_W, handLayout, mesaLayout, type Posto } from './mesa';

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
/** Mesa travada: quanto a virada das peças inteira demora, no máximo, antes de somar. */
const VIRADA_MS = 1600;
/** Quanto o pulo da peça leva para virar, e quanto a soma leva depois para aparecer. */
const GIRO_MS = 500;
const SOMA_MS = 450;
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
  /** As peças que já estão desenhadas na mesa, pelo número delas. */
  private readonly pecas = new Map<number, HTMLElement>();
  /** O tamanho de peça que a mesa está usando agora. */
  private comp = 0;
  /** Uma reguinha invisível de 10rem, para saber quanto vale 1 rem nesta tela. */
  private readonly regua = h('i', { class: 'dm-regua' });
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
    this.el = h('div', { class: 'screen game-screen mini-screen dm-screen' }, this.regua, this.others, this.mesa, this.monte, this.meBar, this.hand, this.side, this.layer, menu);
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
        const dst = this.mesa.querySelector(`[data-id="${e.peca.id}"]`) as HTMLElement | null;
        // Ela pousa virada do jeito que ficou na mesa: deitada na fila, em pé se for bucha ou
        // se calhou de ser a peça que faz a curva. O lugar dela na mesa fica vazio até ela
        // chegar, senão a peça apareceria duas vezes: uma no ar e outra já pousada.
        const onde = dst?.getBoundingClientRect();
        // E com os NÚMEROS na ordem em que a mesa desenhou (o `cara` do lugar onde ela vai
        // pousar): a fila que anda para a esquerda vira a peça, e voando com a ordem crua ela
        // chegava casando errado e só então se virava — parecia que a jogada tinha sido ruim.
        const nums = dst?.dataset.cara?.split(/[|-]/).map(Number);
        const cara = nums && nums.length >= 2 && nums.slice(0, 2).every(Number.isFinite) ? { a: nums[0]!, b: nums[1]! } : e.peca;
        if (src && onde) void this.fly(cara, onde.width > onde.height, src, onde, dst);
        break;
      }
      case 'drew': {
        sfx.pop();
        // A peça comprada vem voando do monte até o lugar dela na mão, em vez de surgir ali.
        const minhas = e.player === this.v.me ? (e.pecas ?? []) : [];
        minhas.forEach((p, i) => {
          const dst = this.hand.querySelector(`[data-id="${p.id}"]`);
          // Na mão toda peça fica em pé, bucha ou não.
          if (src && dst) void wait(i * 160).then(() => this.fly(p, false, src, dst.getBoundingClientRect(), dst));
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
        // Mesa travada: as peças estão virando e as somas ainda vão aparecer. A festa espera a
        // conta terminar — senão a criança comemora antes de ver por que ganhou.
        const ph = this.v.phase;
        const conta = ph.kind === 'roundOver' && ph.maos?.length ? VIRADA_MS + GIRO_MS + SOMA_MS : 0;
        void wait(conta).then(() => {
          if (this.destroyed) return;
          sfx.fanfare();
          confetti(50, 2000);
          for (const id of e.winners) {
            const p = this.v.players.find((x) => x.id === id);
            // Com as mãos à mostra, quem comemora é o bichinho da contagem: o painel dele está
            // atrás da janela e ninguém veria a festa ali.
            const panel = this.layer.querySelector(`.dm-conta-linha[data-player="${id}"] .dm-avatar`) ?? this.panelOf(id)?.querySelector('.dm-avatar');
            if (p && panel) celebrate(panel, p.characterId, 1800);
          }
        });
        break;
      }
      case 'gameOver':
        if (this.overDone) break;
        this.overDone = true;
        void wait(1800).then(() => !this.destroyed && this.hooks.onOver(this.v));
        break;
    }
  }

  /** Uma peça voando de um lugar para outro (por cima de tudo). */
  private async fly(peca: { a: number; b: number }, deitada: boolean, a: DOMRect, b: DOMRect, chegada?: Element | null): Promise<void> {
    const el = h('div', { class: 'dm-flying', html: tileSvg(tileArt(peca.a, peca.b, deitada), deitada) });
    Object.assign(el.style, { left: '0', top: '0', width: `${b.width}px`, height: `${b.height}px` });
    document.body.append(el);
    // Enquanto a peça está no ar, o lugar dela fica vazio: senão ela aparecia no destino antes
    // de chegar, e a viagem virava enfeite.
    const alvo = chegada as HTMLElement | null | undefined;
    if (alvo) alvo.style.visibility = 'hidden';
    // Ela sai PEQUENA do meio de quem jogou e vai crescendo até o tamanho que vai ter quando
    // pousar. Nunca maior que isso: uma peça gigante atravessando a mesa parece outra coisa
    // passando por cima, e não a peça que está sendo jogada.
    const MINI = 0.55;
    const sx = a.left + a.width / 2 - (b.width * MINI) / 2;
    const sy = a.top + a.height / 2 - (b.height * MINI) / 2;
    // Um arquinho no meio do caminho, para a peça parecer que anda em vez de escorregar.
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
      this.pecas.clear();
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
    const { comp, postos } = mesaLayout(itens, ...this.medida(this.mesa, MESA_W, MESA_H));
    this.mesa.style.setProperty('--tl', `${comp}rem`);
    // A peça mudou de tamanho porque a cobrinha cresceu: a mesa inteira se reajusta de uma vez
    // só, sem deslizar — senão, no meio do caminho, umas peças ficariam maiores que as outras.
    if (this.comp !== comp) {
      this.mesa.classList.add('reajusta');
      this.comp = comp;
      requestAnimationFrame(() => requestAnimationFrame(() => this.mesa.classList.remove('reajusta')));
    }
    // Quem já estava na mesa continua sendo a MESMA peça na tela: quando a cobrinha cresce e
    // tudo tem de se apertar, as peças escorregam para o lugar novo em vez de piscar.
    const vivas = new Set<number>();
    const filhas = postos.map((po) => {
      if (po.peca.ponta) return this.poe(button('', () => this.tapPonta(po.peca.ponta!), 'dm-fim', po.peca.ponta === 'esq' ? 'Pôr nesta ponta' : 'Pôr na outra ponta', 200), po);
      const p = po.peca.peca!;
      vivas.add(p.id);
      // Quando a fila anda de volta, para a esquerda, a peça vira: o número que casa com a
      // peça anterior tem de ficar virado para ela, senão parece que a fila não encaixa.
      const [um, dois] = po.vira ? [p.b, p.a] : [p.a, p.b];
      const cara = `${um}|${dois}${po.deitada ? '-' : '|'}`;
      let el = this.pecas.get(p.id);
      if (!el) {
        el = h('div', { class: 'dm-tile dm-mesa-tile' });
        el.dataset.id = String(p.id);
        this.pecas.set(p.id, el);
      }
      if (el.dataset.cara !== cara) {
        el.innerHTML = tileSvg(tileArt(um, dois, po.deitada), po.deitada);
        el.dataset.cara = cara;
      }
      return this.poe(el, po);
    });
    for (const [id, el] of this.pecas) if (!vivas.has(id)) (el.remove(), this.pecas.delete(id));
    this.mesa.replaceChildren(...filhas);
  }

  /**
   * Quanto um pedaço da tela mede DE VERDADE, em rem. O desenho é feito num canvas de 160×100,
   * mas numa tela mais comprida que isso (um tablet deitado, por exemplo) sobra espaço dos
   * lados — e a mesa fica mais larga do que os 128rem do desenho. A cobrinha usa o espaço que
   * a mesa tem mesmo, senão ela se arruma numa caixa menor e fica torta na tela.
   */
  private medida(el: HTMLElement, larguraPadrao: number, alturaPadrao: number): [number, number] {
    // Quanto vale 1 rem AQUI, medido numa reguinha de 10rem que fica na tela. Perguntar o
    // `font-size` da raiz não serve: o navegador do Android aumenta a fonte sozinho em alguns
    // casos e devolve um número inflado, e aí a conta toda sai errada.
    const rem = this.regua.getBoundingClientRect().width / 10;
    const r = el.getBoundingClientRect();
    if (!rem || !r.width || !r.height) return [larguraPadrao, alturaPadrao];
    return [Math.max(larguraPadrao, r.width / rem), Math.max(alturaPadrao, r.height / rem)];
  }

  /** Põe a peça no lugar que a conta deu, em rem. */
  private poe(el: HTMLElement, po: Posto<MesaItem>): HTMLElement {
    Object.assign(el.style, { left: `${po.x.toFixed(2)}rem`, top: `${po.y.toFixed(2)}rem`, width: `${po.w.toFixed(2)}rem`, height: `${po.h.toFixed(2)}rem` });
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
    const { larg, porFileira } = handLayout(n, ...this.medida(this.hand, MAO_W, MAO_H));
    this.hand.style.setProperty('--hw', `${larg.toFixed(2)}rem`);
    this.hand.style.setProperty('--hmax', `${(porFileira * (larg + 1)).toFixed(2)}rem`);
    // A ajuda acende as peças que servem; em "Olho vivo" a criança acha sozinha.
    const hint = v.difficulty !== 'olho';
    this.hand.replaceChildren(
      ...me.hand.map((p) => {
        const ok = this.live && serve(v, p);
        const el = button(tileSvg(tileArt(p.a, p.b, false), false), () => this.tapPeca(p, el), `dm-tile dm-hand-tile${ok && hint ? ' dm-hint' : ''}${this.escolhida === p.id ? ' escolhida' : ''}`, tileLabel(p.a, p.b), 200);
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
    // Quantas coroas quem ganhou a rodada já juntou, das que levam a partida.
    const ganhas = Math.max(0, ...winners.map((p) => p.crowns));
    const coroas =
      v.wins > 1 ? h('div', { class: 'dm-rounds' }, ...Array.from({ length: v.wins }, (_, i) => h('div', { class: `dm-round-dot${i < ganhas ? ' done' : ''}`, html: svg(crown) }))) : null;
    // A mesa travou: em vez de aparecer um ganhador do nada, a mão de todo mundo vira para cima
    // com a soma das bolinhas do lado. Aí dá para ver quem tinha menos, e conferir.
    const maos = ph.kind === 'roundOver' ? ph.maos : undefined;
    const modal = maos?.length
      ? h('div', { class: 'modal dm-round dm-conta' }, this.contagem(maos, ph.winners), coroas)
      : h(
          'div',
          { class: 'modal dm-round' },
          h('div', { class: 'dm-round-crown', html: svg(crown) }),
          h('div', { class: 'dm-round-winners' }, ...winners.map((p) => h('div', { class: 'dm-avatar big', html: avatarHtml(p) }))),
          coroas,
        );
    this.layer.append(h('div', { class: 'overlay dm-overlay soft' }, modal));
    // As peças entram viradas para baixo e só então giram: a virada tem de ser vista acontecer.
    if (maos?.length) requestAnimationFrame(() => requestAnimationFrame(() => modal.classList.add('aberta')));
  }

  /**
   * A contagem da mesa travada: uma fileira por bichinho, da menor soma para a maior, com as
   * peças viradas para baixo (elas giram sozinhas logo em seguida) e a soma das bolinhas no
   * fim. Quem ganhou leva a coroa. A bucha de branco soma zero, como no dominó de verdade.
   */
  private contagem(maos: MaoAberta[], winners: string[]): HTMLElement {
    // A peça encolhe o quanto precisar para a maior das mãos caber numa fileira só — e não
    // passa de 7,5rem, senão com duas ou três peças na mão a janela viraria um cartaz.
    const maior = Math.max(1, ...maos.map((m) => m.hand.length));
    const larg = Math.max(2.2, Math.min(7.5, 92 / maior));
    // A virada inteira dura o mesmo tempo com 14 peças ou com 28: o passo é que aperta.
    const total = maos.reduce((n, m) => n + m.hand.length, 0);
    const passo = Math.min(70, VIRADA_MS / Math.max(1, total));
    let ordem = 0;
    return h(
      'div',
      { class: 'dm-contas' },
      ...maos.map((m) => {
        const p = this.v.players.find((x) => x.id === m.player);
        const ganhou = winners.includes(m.player);
        const pecas = m.hand.map((peca) => this.pecaVirando(peca, larg, ordem++ * passo));
        // A soma só acende quando a última peça DESTA fileira já virou; a coroa vem depois de
        // todas as somas, para a última palavra ser "e quem ganhou foi este aqui".
        const fim = (ordem - 1) * passo + GIRO_MS;
        const soma = h('div', { class: 'dm-conta-soma' }, h('span', {}, String(m.pontos)));
        soma.style.transitionDelay = `${Math.round(fim)}ms`;
        const coroa = ganhou ? h('div', { class: 'dm-conta-coroa', html: svg(crown) }) : null;
        if (coroa) coroa.style.transitionDelay = `${Math.round(VIRADA_MS + GIRO_MS + SOMA_MS)}ms`;
        return h(
          'div',
          { class: `dm-conta-linha${ganhou ? ' ganhou' : ''}`, 'data-player': m.player },
          h('div', { class: 'dm-conta-quem' }, p ? h('div', { class: 'dm-avatar', html: avatarHtml(p) }) : null, coroa),
          h('div', { class: 'dm-conta-pecas' }, ...pecas),
          soma,
        );
      }),
    );
  }

  /** Uma peça virada para baixo que, depois de `atraso`, gira e mostra a cara. */
  private pecaVirando(peca: Peca, larg: number, atraso: number): HTMLElement {
    const el = h(
      'div',
      { class: 'dm-vira' },
      h('div', { class: 'dm-vira-costas', html: tileSvg(tileBack(), false) }),
      h('div', { class: 'dm-vira-cara', html: tileSvg(tileArt(peca.a, peca.b, false), false) }),
    );
    Object.assign(el.style, { width: `${larg.toFixed(2)}rem`, height: `${(larg * 2).toFixed(2)}rem`, transitionDelay: `${Math.round(atraso)}ms` });
    return el;
  }
}
