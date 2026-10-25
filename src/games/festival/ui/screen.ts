// Tela do Festival dos Números: placar de estrelas em cima, o minijogo da rodada no meio, o tempo
// embaixo. Todos veem a mesma pergunta; cada aparelho toca na própria tela. Sem textos para ler:
// números grandes (somem em "Olho vivo"), bolinhas, dedinhos, ícones e cores.

import { check, star } from '../../../art/icons';
import { sfx } from '../../../audio/sound';
import { button, h, svg, wait } from '../../../ui/dom';
import { bump, celebrate, confetti } from '../../../ui/game/fx';
import { look } from '../../../ui/look';
import { difficultyInfo } from '../../ids';
import { pipsSvg } from '../../pips';
import { adultMenu, type MiniHooks } from '../../ui/shared';
import { EQUAL } from '../engine/engine';
import { COOPERATE, type FEvent, type FPlayer, type FView, type Game, type Kind } from '../engine/types';
import { KIND_ART, KIND_NAME, apple, ball, basket, bird, cookie, dots, hand, locomotive, rocket, strawberry, team, wagon } from './art';

type G<K extends Kind> = Extract<Game, { kind: K }>;
interface Part {
  el: HTMLElement;
  update(v: FView): void;
}

const avatar = (p: { characterId: string; colorId?: string }) => svg(look(p).art, 'character');
const numText = (n: number | string, size = 60) =>
  `<text x="50" y="${50 + size * 0.36}" text-anchor="middle" font-family="'Baloo 2', sans-serif" font-weight="800" font-size="${size}" fill="#4A3428">${n}</text>`;

export class FestivalScreen {
  readonly el: HTMLElement;
  private v: FView;
  private readonly off: (() => void)[] = [];
  private readonly top = h('div', { class: 'fs-top' });
  private readonly stage = h('div', { class: 'fs-stage' });
  private readonly timer = h('div', { class: 'fs-timer' }, h('div', { class: 'fs-timer-fill' }));
  private readonly layer = h('div', { class: 'fs-layer' });
  private part: Part | null = null;
  private partKey = '';
  private overDone = false;
  private destroyed = false;

  constructor(private hooks: MiniHooks) {
    this.v = hooks.client.mini as FView;
    const menu = adultMenu(this.layer, { sound: hooks.sound, toggleSound: hooks.toggleSound, exitQuestion: hooks.exitQuestion, onExit: hooks.onExit });
    this.el = h('div', { class: 'screen game-screen mini-screen fs-screen' }, this.top, this.stage, this.timer, this.layer, menu);
    this.off.push(hooks.client.on('view', ({ view, events }) => this.update(view as FView, events as FEvent[])));
    this.render();
  }

  destroy(): void {
    this.destroyed = true;
    for (const off of this.off) off();
    this.el.remove();
  }

  private get numbers(): boolean {
    return difficultyInfo(this.v.difficulty).numbers;
  }

  private player(id: string): FPlayer | undefined {
    return this.v.players.find((p) => p.id === id);
  }

  private move(m: Parameters<MiniHooks['client']['move']>[0]): void {
    this.hooks.client.move(m);
  }

  private update(v: FView, events: FEvent[]): void {
    this.v = v;
    this.render();
    for (const e of events) this.animate(e);
  }

  private animate(e: FEvent): void {
    const me = this.v.me;
    switch (e.type) {
      case 'round':
        sfx.boing();
        break;
      case 'right': {
        const chip = this.top.querySelector(`[data-player="${e.player}"]`);
        if (chip) void bump(chip, 'bump', 600);
        if (e.player === me) {
          sfx.good();
          this.burst(chip, e.gold);
        }
        break;
      }
      case 'miss':
        if (e.player === me) {
          // Errou: som neutro e a tela mostra o certo, sem castigo.
          sfx.pop();
          this.toast(typeof e.right === 'number' ? this.amount(e.right) : this.whoArt(String(e.right)));
        }
        break;
      case 'progress':
        sfx.tap();
        break;
      case 'teamWin':
        sfx.fanfare();
        confetti(60, 2200);
        break;
      case 'gameOver':
        if (this.overDone) break;
        this.overDone = true;
        void wait(2200).then(() => !this.destroyed && this.hooks.onOver(this.v));
        break;
    }
  }

  private burst(target: Element | null, gold: boolean): void {
    if (!target) return;
    const r = target.getBoundingClientRect();
    const el = h('div', { class: `fs-burst${gold ? ' gold' : ''}`, html: svg(star) });
    Object.assign(el.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px` });
    document.body.append(el);
    void el.animate([{ transform: 'translate(-50%, -50%) scale(.3)', opacity: 1 }, { transform: 'translate(-50%, 40%) scale(1.6)', opacity: 0 }], { duration: 900, easing: 'ease-out' }).finished.then(() => el.remove());
  }

  /** Aviso rápido com a resposta certa. */
  private toast(content: string): void {
    const t = h('div', { class: 'fs-toast' }, h('div', { class: 'fs-toast-check', html: svg(check) }), h('div', { class: 'fs-toast-body', html: svg(content) }));
    this.layer.append(t);
    void wait(1800).then(() => t.remove());
  }

  /** Uma quantidade: o número (menos em "Olho vivo") ou só as bolinhas. */
  private amount(n: number): string {
    return this.numbers ? numText(n, 70) : dots(n);
  }

  private whoArt(id: string): string {
    if (id === EQUAL) return numText('=', 80);
    const p = this.player(id);
    return p ? look(p).art : '';
  }

  // ---------------------------------------------------------------------------

  private render(): void {
    if (this.destroyed) return;
    this.renderTop();
    const ph = this.v.phase;
    const key = `${this.v.round}:${ph.kind}`;
    if (key !== this.partKey) {
      this.partKey = key;
      this.part = ph.kind === 'intro' ? this.intro(ph.game) : ph.kind === 'play' ? this.playPart(ph.game) : ph.kind === 'reveal' ? this.reveal() : this.overPart();
      this.stage.replaceChildren(this.part.el);
      // Barra do tempo: recomeça a cada fase com o tempo que falta.
      const fill = this.timer.firstElementChild as HTMLElement;
      const fresh = fill.cloneNode() as HTMLElement;
      fill.replaceWith(fresh);
      const ms = ph.kind === 'play' ? (ph.msLeft ?? 0) : 0;
      this.timer.classList.toggle('hidden', ph.kind !== 'play');
      fresh.style.animationDuration = `${ms}ms`;
    }
    this.part?.update(this.v);
  }

  private renderTop(): void {
    const v = this.v;
    const dotsRow = h(
      'div',
      { class: 'fs-rounds' },
      ...Array.from({ length: v.rounds }, (_, i) => h('div', { class: `fs-round-dot${i < v.round - 1 ? ' done' : i === v.round - 1 ? ' now' : ''}` })),
    );
    this.top.replaceChildren(
      ...v.players.map((p) => {
        const el = h(
          'div',
          { class: `fs-chip${p.id === v.me ? ' me' : ''}${p.out ? ' out' : ''}`, 'data-player': p.id },
          h('div', { class: 'fs-avatar', html: avatar(p) }),
          h('div', { class: 'fs-score', html: svg(star) }, h('span', {}, String(p.stars + p.golds))),
          p.golds ? h('div', { class: 'fs-golds', html: svg(star) }, h('span', {}, String(p.golds))) : null,
        );
        el.style.setProperty('--pc', look(p).color);
        return el;
      }),
      dotsRow,
    );
  }

  // ---------------------------------------------------------------------------
  // Fases

  private intro(kind: Kind): Part {
    const coop = COOPERATE.includes(kind);
    const el = h(
      'div',
      { class: 'fs-intro' },
      h('div', { class: 'fs-intro-art', html: svg(KIND_ART[kind]) }),
      h('div', { class: 'fs-intro-name' }, KIND_NAME[kind]),
      coop ? h('div', { class: 'fs-intro-team', html: svg(team) }) : null,
    );
    return { el, update: () => {} };
  }

  private overPart(): Part {
    return { el: h('div', { class: 'fs-intro' }, h('div', { class: 'fs-intro-art', html: svg(star) })), update: () => {} };
  }

  /** Quem respondeu aparece embaixo (sem mostrar o quê). */
  private answeredRow(): { el: HTMLElement; set(ids: string[]): void } {
    const el = h('div', { class: 'fs-answered' });
    return {
      el,
      set: (ids) =>
        el.replaceChildren(
          ...ids.map((id) => {
            const p = this.player(id);
            return p ? h('div', { class: 'fs-answered-player', html: avatar(p) }, h('div', { class: 'fs-answered-check', html: svg(check) })) : h('div', {});
          }),
        ),
    };
  }

  private playPart(g: Game): Part {
    switch (g.kind) {
      case 'feira':
        return this.feira(g);
      case 'aguia':
        return this.aguia(g);
      case 'mais':
        return this.mais(g);
      case 'bingo':
        return this.bingo(g);
      case 'trem':
        return this.trem(g);
      case 'foguete':
        return this.foguete(g);
      case 'cesta':
        return this.cesta(g);
    }
  }

  /** Feira: o bichinho pede N maçãs; toca nas maçãs para pôr na sacola e entrega. */
  private feira(g: G<'feira'>): Part {
    const t = g.target;
    let picked = 0;
    const count = h('div', { class: 'fs-big-count' });
    const crate = h('div', { class: 'fs-crate' });
    const total = Math.min(12, Math.max(t + 3, 6));
    const apples: HTMLElement[] = [];
    const setCount = () => {
      count.innerHTML = svg(this.numbers ? numText(picked, 80) : dots(Math.max(picked, 0)));
      count.classList.remove('pop');
      void count.offsetWidth;
      count.classList.add('pop');
      apples.forEach((a, i) => a.classList.toggle('taken', i < picked));
    };
    for (let i = 0; i < total; i++) {
      const a = button(svg(apple), () => {
        if (done || picked >= total) return;
        sfx.tap();
        picked++;
        setCount();
      }, 'fs-apple', 'Maçã', 120);
      apples.push(a);
      crate.append(a);
    }
    let done = false;
    const undo = button(h('span', {}, '−'), () => {
      if (done || !picked) return;
      sfx.tap();
      picked--;
      setCount();
    }, 'fs-round-btn minus', 'Tirar uma');
    const give = button(svg(check), () => {
      if (done) return;
      done = true;
      sfx.tap();
      el.classList.add('done');
      this.move({ type: 'deliver', count: picked });
    }, 'fs-round-btn ok', 'Entregar');
    const seller = h(
      'div',
      { class: 'fs-seller' },
      h('div', { class: 'fs-seller-avatar', html: avatar({ characterId: 'urso' }) }),
      h(
        'div',
        { class: 'fs-bubble' },
        this.numbers ? h('div', { class: 'fs-bubble-num', html: svg(numText(t, 80)) }) : null,
        h('div', { class: 'fs-bubble-hands' }, ...(t > 5 ? [5, t - 5] : [t]).map((n) => h('div', { class: 'fs-hand', html: svg(hand(n)) }))),
        h('div', { class: 'fs-bubble-dots', html: svg(dots(t, '#F25C54')) }),
      ),
    );
    const answered = this.answeredRow();
    const bag = h('div', { class: 'fs-bag' }, h('div', { class: 'fs-bag-art', html: svg(basket) }), count, h('div', { class: 'fs-bag-btns' }, undo, give));
    const el = h('div', { class: 'fs-feira' }, h('div', { class: 'fs-col' }, seller, answered.el), crate, bag);
    setCount();
    return {
      el,
      update: (v) => {
        const ph = v.phase;
        if (ph.kind !== 'play' || ph.game.kind !== 'feira') return;
        if (v.me && ph.game.answers[v.me]) {
          done = true;
          el.classList.add('done');
        }
        answered.set(Object.keys(ph.game.answers));
      },
    };
  }

  /** Olho de Águia: passarinhos passam voando e somem; quantos eram? */
  private aguia(g: G<'aguia'>): Part {
    const sky = h('div', { class: 'fs-sky' });
    const showMs = (this.v.phase as { showLeft?: number }).showLeft ?? 0;
    for (let i = 0; i < g.count; i++) {
      const b = h('div', { class: 'fs-bird', html: svg(bird) });
      b.style.top = `${8 + ((i * 37) % 70)}%`;
      b.style.animationDuration = `${Math.max(600, showMs)}ms`;
      b.style.animationDelay = `${(i % 3) * 60}ms`;
      b.style.setProperty('--dx', `${(i % 2 ? 1 : -1) * (i * 3)}rem`);
      sky.append(b);
    }
    const answered = this.answeredRow();
    const options = h('div', { class: 'fs-options hidden' });
    let sent = false;
    for (const n of g.options) {
      const b = button(svg(this.amount(n)), () => {
        if (sent) return;
        sent = true;
        sfx.tap();
        b.classList.add('chosen');
        options.classList.add('answered');
        this.move({ type: 'answer', choice: n });
      }, 'fs-option', String(n));
      options.append(b);
    }
    void wait(showMs).then(() => {
      sky.classList.add('gone');
      options.classList.remove('hidden');
    });
    const el = h('div', { class: 'fs-aguia' }, sky, options, answered.el);
    return {
      el,
      update: (v) => {
        const ph = v.phase;
        if (ph.kind !== 'play' || ph.game.kind !== 'aguia') return;
        if (v.me && ph.game.answers[v.me]) options.classList.add('answered');
        answered.set(Object.keys(ph.game.answers));
      },
    };
  }

  /** Quem tem mais? Pratos de biscoitos de cada um; toca no que tem mais (ou "iguais"). */
  private mais(g: G<'mais'>): Part {
    const row = h('div', { class: 'fs-plates' });
    let sent = false;
    const choose = (choice: string, el: HTMLElement) => {
      if (sent) return;
      sent = true;
      sfx.tap();
      el.classList.add('chosen');
      row.classList.add('answered');
      this.move({ type: 'answer', choice });
    };
    for (const [id, n] of Object.entries(g.plates)) {
      const p = this.player(id);
      if (!p) continue;
      const b = button(
        h('div', { class: 'fs-plate-inner' }, h('div', { class: 'fs-plate-avatar', html: avatar(p) }), h('div', { class: 'fs-plate', html: svg(`<circle cx="50" cy="50" r="48" fill="#fff" stroke="#4A3428" stroke-width="4"/>${dotsOf(n, cookie)}`) })),
        () => choose(id, b),
        'fs-plate-btn',
        p.name || look(p).name,
      );
      b.style.setProperty('--pc', look(p).color);
      row.append(b);
    }
    // "Iguais": dois pratinhos com o sinal de igual no meio.
    const eq = button(svg(`<circle cx="18" cy="50" r="16" fill="#fff" stroke="#4A3428" stroke-width="5"/><circle cx="82" cy="50" r="16" fill="#fff" stroke="#4A3428" stroke-width="5"/><path d="M38 42 H62 M38 58 H62" stroke="#4A3428" stroke-width="8" stroke-linecap="round"/>`), () => choose(EQUAL, eq), 'fs-plate-btn equal', 'Iguais');
    row.append(eq);
    const answered = this.answeredRow();
    const el = h('div', { class: 'fs-mais' }, h('div', { class: 'fs-q-icon', html: svg(cookie) }), row, answered.el);
    return {
      el,
      update: (v) => {
        const ph = v.phase;
        if (ph.kind !== 'play' || ph.game.kind !== 'mais') return;
        if (v.me && ph.game.answers[v.me]) row.classList.add('answered');
        answered.set(Object.keys(ph.game.answers));
      },
    };
  }

  /** Bingo: aparece uma quantidade (só desenhos); quem tem o número na cartela marca. */
  private bingo(_g: G<'bingo'>): Part {
    const draw = h('div', { class: 'fs-draw' });
    const drawBar = h('div', { class: 'fs-draw-bar' }, h('div', { class: 'fs-timer-fill' }));
    const card = h('div', { class: 'fs-card' });
    let lastDraw = -1;
    const el = h('div', { class: 'fs-bingo' }, h('div', { class: 'fs-col' }, draw, drawBar), card);
    return {
      el,
      update: (v) => {
        const ph = v.phase;
        if (ph.kind !== 'play' || ph.game.kind !== 'bingo') return;
        const g = ph.game;
        if (g.draw !== lastDraw) {
          lastDraw = g.draw;
          draw.innerHTML = svg(`<circle cx="50" cy="50" r="48" fill="#FFF6DA" stroke="#4A3428" stroke-width="4"/>${dotsOf(g.draws[g.draw], ball)}`);
          draw.classList.remove('pop');
          void draw.offsetWidth;
          draw.classList.add('pop');
          const fill = drawBar.firstElementChild as HTMLElement;
          const fresh = fill.cloneNode() as HTMLElement;
          fresh.style.animationDuration = `${ph.drawLeft ?? 6000}ms`;
          fill.replaceWith(fresh);
        }
        const mine = v.me ? (g.cards[v.me] ?? []) : [];
        const marks = v.me ? (g.marks[v.me] ?? []) : [];
        const tried = v.me ? g.marked[v.me] : undefined;
        card.replaceChildren(
          ...mine.map((n) =>
            button(svg(this.amount(n)), () => {
              sfx.tap();
              this.move({ type: 'mark', n });
            }, `fs-cell${marks.includes(n) ? ' marked' : ''}${tried !== undefined ? ' locked' : ''}`, String(n)),
          ),
        );
      },
    };
  }

  /** Trem: vagões numerados repartidos; põe o seu quando for a vez daquele número. */
  private trem(g: G<'trem'>): Part {
    const track = h('div', { class: 'fs-track' });
    const tray = h('div', { class: 'fs-tray' });
    const label = (n: number) => (this.numbers ? numText(n, 34) : `<g transform="translate(26 30) scale(.48)">${dots(n, '#fff')}</g>`);
    const el = h('div', { class: 'fs-trem' }, track, tray);
    return {
      el,
      update: (v) => {
        const ph = v.phase;
        if (ph.kind !== 'play' || ph.game.kind !== 'trem') return;
        const t = ph.game;
        track.replaceChildren(
          h('div', { class: 'fs-loco', html: svg(locomotive) }),
          ...Array.from({ length: g.total }, (_, i) => {
            const n = i + 1;
            const owner = this.player(t.owner[n]);
            const placed = n < t.next;
            const slot = h('div', { class: `fs-slot${placed ? ' placed' : ''}${n === t.next ? ' next' : ''}`, html: svg(placed && owner ? wagon(look(owner).color, label(n)) : `<rect x="10" y="26" width="80" height="48" rx="8" fill="#fff" stroke="#4A3428" stroke-width="4" stroke-dasharray="8 6"/>${label(n)}`) });
            return slot;
          }),
        );
        const mine = Object.entries(t.owner).filter(([n, id]) => id === v.me && +n >= t.next).map(([n]) => +n);
        const color = v.me ? look(this.player(v.me)!).color : '#ccc';
        tray.replaceChildren(
          ...mine.map((n) =>
            button(svg(wagon(color, label(n))), () => this.move({ type: 'wagon', n }), `fs-wagon-btn${n === t.next ? ' go' : ''}`, `Vagão ${n}`),
          ),
        );
      },
    };
  }

  /** Foguete: contagem regressiva em revezamento; o número da vez acende em quem deve tocar. */
  private foguete(g: G<'foguete'>): Part {
    const ship = h('div', { class: 'fs-rocket', html: svg(rocket) });
    const ladder = h('div', { class: 'fs-ladder' });
    const action = h('div', { class: 'fs-launch' });
    const el = h('div', { class: 'fs-foguete' }, ship, ladder, action);
    return {
      el,
      update: (v) => {
        const ph = v.phase;
        if (ph.kind !== 'play' || ph.game.kind !== 'foguete') return;
        const f = ph.game;
        ladder.replaceChildren(
          ...Array.from({ length: g.from }, (_, i) => {
            const n = g.from - i;
            const owner = this.player(f.owner[n]);
            const step = h('div', { class: `fs-step${n > f.current ? ' done' : n === f.current ? ' now' : ''}` }, h('div', { class: 'fs-step-num', html: svg(this.amount(n)) }), owner ? h('div', { class: 'fs-step-avatar', html: avatar(owner) }) : null);
            return step;
          }),
        );
        const owner = f.owner[f.current];
        if (owner === v.me) {
          action.replaceChildren(button(svg(this.amount(f.current)), () => this.move({ type: 'count', n: f.current }), 'fs-count-btn', String(f.current)));
        } else {
          const p = this.player(owner);
          action.replaceChildren(p ? h('div', { class: 'fs-wait', html: avatar(p) }) : h('div', {}));
        }
      },
    };
  }

  /** Cesta Gigante: cada um põe e tira da sua parte; o total tem que fechar exato. */
  private cesta(g: G<'cesta'>): Part {
    const target = h('div', { class: 'fs-target' });
    const slots = h('div', { class: 'fs-slots' });
    const my = h('div', { class: 'fs-my' });
    const minus = button(h('span', {}, '−'), () => this.move({ type: 'put', delta: -1 }), 'fs-round-btn minus', 'Tirar uma');
    const plus = button(svg(strawberry), () => this.move({ type: 'put', delta: 1 }), 'fs-round-btn plus', 'Pôr uma');
    const el = h('div', { class: 'fs-cesta' }, h('div', { class: 'fs-row' }, h('div', { class: 'fs-basket', html: svg(basket) }), target), slots, h('div', { class: 'fs-row' }, minus, my, plus));
    target.innerHTML = this.numbers ? svg(numText(g.target, 80)) : '';
    return {
      el,
      update: (v) => {
        const ph = v.phase;
        if (ph.kind !== 'play' || ph.game.kind !== 'cesta') return;
        const c = ph.game;
        const filled: string[] = [];
        for (const [id, n] of Object.entries(c.put)) for (let k = 0; k < n; k++) filled.push(id);
        slots.replaceChildren(
          ...Array.from({ length: Math.max(g.target, filled.length) }, (_, i) => {
            const id = filled[i];
            const p = id ? this.player(id) : undefined;
            const s = h('div', { class: `fs-berry${id ? ' in' : ''}${i >= g.target ? ' over' : ''}`, html: svg(id ? strawberry : '<circle cx="50" cy="55" r="30" fill="none" stroke="#4A3428" stroke-width="5" stroke-dasharray="8 7"/>') });
            if (p) s.style.setProperty('--pc', look(p).color);
            return s;
          }),
        );
        const mine = v.me ? (c.stock[v.me] ?? 0) - (c.put[v.me] ?? 0) : 0;
        my.innerHTML = svg(this.numbers ? numText(mine, 70) : dots(Math.max(0, mine), '#F25C54'));
        plus.classList.toggle('off', mine <= 0);
        minus.classList.toggle('off', !v.me || !(c.put[v.me] ?? 0));
      },
    };
  }

  /** Resultado da rodada: a resposta certa e quem ganhou estrela (ou se o time conseguiu). */
  private reveal(): Part {
    const ph = this.v.phase;
    if (ph.kind !== 'reveal') return this.overPart();
    const g = ph.game;
    const right =
      g.kind === 'feira'
        ? this.amount(g.target)
        : g.kind === 'aguia'
          ? this.amount(g.count)
          : g.kind === 'mais'
            ? this.whoArt(g.answer)
            : g.kind === 'bingo'
              ? ball
              : KIND_ART[g.kind];
    const who = h(
      'div',
      { class: 'fs-result-who' },
      ...ph.stars.map((id) => {
        const p = this.player(id)!;
        const el = h('div', { class: 'fs-result-player' }, h('div', { class: 'fs-avatar', html: avatar(p) }), h('div', { class: `fs-result-star${ph.gold === id ? ' gold' : ''}`, html: svg(star) }));
        return el;
      }),
    );
    const coop = COOPERATE.includes(g.kind);
    const el = h(
      'div',
      { class: `fs-result${coop ? (ph.success ? ' win' : ' almost') : ''}` },
      h('div', { class: 'fs-result-answer', html: svg(right) }),
      coop ? h('div', { class: 'fs-result-team', html: svg(team) }) : h('div', { class: 'fs-result-check', html: svg(check) }),
      who,
    );
    if (coop && ph.success) void wait(50).then(() => el.querySelectorAll('.fs-avatar').forEach((a, i) => celebrate(a, this.player(ph.stars[i])!.characterId, 2000)));
    return { el, update: () => {} };
  }
}

/** `n` desenhos (até 9) arrumados como no dado, dentro de um círculo 100×100. */
function dotsOf(n: number, inner: string): string {
  return pipsSvg(Math.min(9, n), inner, 12, 12, 76, n <= 4 ? 1.2 : 1);
}
