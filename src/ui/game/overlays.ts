// Janelas grandes por cima do tabuleiro: carta, compra, presente, avisos e festas.
// Toda janela tem saída: um botão grande ou fecha sozinha depois da narração.

import { bestSale } from '../../engine/sale';
import type { CardDef, DicePair, SquareDef } from '../../engine/types';
import { look } from '../look';
import { cardArtFor, squareArtFor } from '../../art';
import { arrowLeft, arrowRight, bell, check, coin, cross, crown, dieFace, dots, minus, plus, star, steps as stepsIcon, flag as flagIcon } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { speak, stopSpeech } from '../../audio/speech';
import { say } from '../phrases';
import { button, h, svg, wait } from '../dom';
import { celebrate, confetti } from './fx';

export interface Who {
  index: number;
  characterId: string;
  colorId?: string;
}

type Person = { characterId: string; colorId?: string };

const icon = (inner: string, cls = '') => h('div', { class: `fx-icon ${cls}`, html: svg(inner) });
/** Moeda + número (não cresce com valores grandes). */
export const coinCount = (n: number, cls = '') => h('div', { class: `coin-count ${cls}` }, h('div', { class: 'cc-coin', html: svg(coin) }), h('span', {}, String(n)));
/** Valores (preço, cartas, aluguel): sempre uma moeda + o número, nunca uma fileira de moedinhas. */
const coins = (n: number, cls = '') => coinCount(n, cls);
const avatar = (p: Person, cls = '') => h('div', { class: `mini-avatar ${cls}`, html: svg(look(p).art, 'character') });

export class Overlays {
  constructor(private layer: HTMLElement) {}

  private open(modal: HTMLElement, cls = ''): HTMLElement {
    const ov = h('div', { class: `overlay ${cls}` }, modal);
    this.layer.append(ov);
    return ov;
  }

  private async close(ov: HTMLElement): Promise<void> {
    ov.classList.add('closing');
    await wait(220);
    ov.remove();
  }

  clear(): void {
    this.layer.innerHTML = '';
  }

  /** Carta grande, lida em voz alta. Fecha no ✔ ou sozinha depois de um tempo. */
  async card(card: CardDef, players: Who[], current: number, autoMs = 5500): Promise<void> {
    sfx.card();
    const ok = button(svg(check), () => finish(true), 'icon-btn ok-btn big-ok', 'Continuar');
    const modal = h(
      'div',
      { class: `card-modal ${card.deck}` },
      h('div', { class: 'card-face' }, h('div', { class: 'card-art', html: svg(cardArtFor(card.art)) }), effectRow(card, players, current), h('div', { class: 'caption' }, card.text)),
      ok,
    );
    const ov = this.open(modal, 'card-overlay');
    let done = false;
    let resolveFn!: () => void;
    const finished = new Promise<void>((r) => (resolveFn = r));
    const finish = (byTap = false) => {
      if (done) return;
      done = true;
      if (byTap) stopSpeech();
      resolveFn();
    };
    setTimeout(() => (card.deck === 'good' ? sfx.good() : sfx.bad()), 350);
    void (async () => {
      await wait(450);
      await speak(card.text, { interrupt: true });
      ok.classList.add('pulse');
      await wait(autoMs);
      finish();
    })();
    await finished;
    await this.close(ov);
  }

  /**
   * Oferta de compra: ✔ compra, ✖ não compra. `auto`: decisão do computador (botões travados).
   * `watch`: este aparelho só está olhando a decisão de outro jogador — a mesma janela aparece,
   * sem toque e sem fechar (a resposta chega quando ele decide).
   */
  buy(square: SquareDef, cost: number, auto?: boolean, watch?: Person): Promise<boolean> {
    return new Promise((resolve) => {
      // Um toque sem querer no ✖ não pode tirar a chance de comprar: o 1º toque só pergunta.
      let asked = false;
      const no = () => {
        if (asked) return choose(false);
        asked = true;
        sfx.tap();
        modal.classList.add('confirm-no');
        noBtn.classList.remove('shake');
        void noBtn.offsetWidth;
        noBtn.classList.add('shake');
        void speak(say.confirmNo, { interrupt: true });
      };
      const choose = (yes: boolean, byTap = true) => {
        if (byTap) stopSpeech();
        sfx.tap();
        void this.close(ov);
        resolve(yes);
      };
      const noBtn = button(h('div', { class: 'no-inner', html: svg(cross) }, h('div', { class: 'ask-badge' }, '?')), () => no(), 'icon-btn no-btn', 'Não comprar');
      const modal = h(
        'div',
        { class: 'modal buy-modal' },
        h('div', { class: 'place-big' }, h('div', { class: 'place-art', html: svg(squareArtFor(square.art)) }), coins(cost, 'big')),
        h(
          'div',
          { class: 'choice-row' },
          noBtn,
          button(h('div', { class: 'yes-inner', html: svg(check) }), () => choose(true), 'icon-btn yes-btn', 'Comprar'),
        ),
        h('div', { class: 'caption' }, `${square.name}: ${cost} moedinhas`),
      );
      const ov = this.open(modal, watch ? 'watching' : auto === undefined ? '' : 'auto');
      if (watch) return void watching(modal, watch);
      void speak(say.offerBuy(square, cost), { interrupt: true });
      if (auto !== undefined) {
        setTimeout(() => {
          const btn = modal.querySelector(auto ? '.yes-btn' : '.no-btn') as HTMLElement;
          btn.classList.add('auto-press');
          setTimeout(() => choose(auto, false), 700);
        }, 2600);
      }
    });
  }

  /** Presente: escolher um amigo tocando no personagem dele. `watch`: só olhando (em rede). */
  gift(friends: Who[], giftArt: string, auto?: number, watch?: Person): Promise<number> {
    return new Promise((resolve) => {
      const row = h('div', { class: 'friends-row' });
      friends.forEach((f) => {
        const ch = look(f);
        const b = button(svg(ch.art, 'character'), () => {
          stopSpeech();
          sfx.tap();
          void this.close(ov);
          resolve(f.index);
        }, 'friend-btn', ch.name);
        b.style.setProperty('--pc', ch.color);
        row.append(b);
      });
      const modal = h('div', { class: 'modal gift-modal' }, h('div', { class: 'gift-art', html: svg(giftArt) }), row);
      const ov = this.open(modal, watch ? 'watching' : auto === undefined ? '' : 'auto');
      if (watch) return void watching(modal, watch);
      void speak(say.askGift, { interrupt: true });
      if (auto !== undefined) {
        setTimeout(() => {
          sfx.tap();
          void this.close(ov);
          resolve(auto);
        }, 2600);
      }
    });
  }

  /** Aviso rápido com ilustração. Fecha sozinho depois da fala (ou no toque). */
  async banner(content: HTMLElement[], speech: string, opts: { tone?: 'good' | 'bad' | 'info'; minMs?: number } = {}): Promise<void> {
    const modal = h('div', { class: `modal banner ${opts.tone ?? 'info'}` }, ...content);
    const ov = this.open(modal, 'soft');
    let skip!: () => void;
    const skipped = new Promise<void>((r) => (skip = r));
    ov.addEventListener('click', () => {
      stopSpeech();
      skip();
    });
    const t0 = performance.now();
    await Promise.race([speak(speech, { interrupt: false }), skipped]);
    const left = (opts.minMs ?? 1300) - (performance.now() - t0);
    if (left > 0) await Promise.race([wait(left), skipped]);
    await this.close(ov);
  }

  async double(dice: DicePair, color: string, dot: string, bonus: boolean): Promise<void> {
    sfx.double();
    confetti(50, 2000);
    await this.banner(
      [h('div', { class: 'double-dice' }, icon(dieFace(dice[0], color, dot), 'die-pop'), icon(dieFace(dice[1], color, dot), 'die-pop'))],
      say.double(bonus),
      { tone: 'good', minMs: 1800 },
    );
  }

  async dance(people: Person[]): Promise<void> {
    sfx.dance();
    const row = h('div', { class: 'dance-row' });
    people.forEach((p, i) => {
      const a = avatar(p, 'dancer');
      a.style.animationDelay = `${i * 0.12}s`;
      celebrate(a, p.characterId, 0);
      row.append(a);
    });
    await this.banner([h('div', { class: 'notes', html: svg(squareArtFor('dance')) }), row], say.dance, { tone: 'good', minMs: 3200 });
  }

  /**
   * Dívida: a criança toca em um ou mais lugares seus (cada toque marca/desmarca) e depois
   * escolhe "vender" (o banco paga o preço) ou "dar" (os lugares vão para o dono da casa,
   * que devolve troco se passar do valor). `auto`: escolha do computador.
   */
  /**
   * Dívida: a criança vende lugares ao banco para pagar. O jogo já deixa marcada (com estrela)
   * a combinação mais barata que paga; ela pode trocar, mas só escolhe enquanto ainda falta —
   * quando o que está escolhido já paga, os outros lugares ficam travados (não vende tudo).
   */
  debt(
    places: { square: SquareDef; index: number; color: string }[],
    owner: Person,
    amount: number,
    myCoins: number,
    auto?: number[],
    watch?: Person,
  ): Promise<number[]> {
    return new Promise((resolve) => {
      const need = amount - myCoins;
      const cost = (index: number) => places.find((p) => p.index === index)?.square.cost ?? 0;
      const best = bestSale(places.map((p) => ({ square: p.index, cost: p.square.cost ?? 0 })), need);
      const chosen = new Set<number>(auto ? [] : best);
      const tiles = h('div', { class: 'debt-places' });
      const total = h('div', { class: 'debt-total' });
      const value = () => [...chosen].reduce((sum, i) => sum + cost(i), 0);
      const finish = () => {
        if (value() < need) return;
        sfx.tap();
        void this.close(ov);
        resolve([...chosen]);
      };
      const sellCount = h('div', { class: 'sell-count' });
      const sellBtn = button(h('div', { class: 'btn-stack' }, h('span', {}, 'Vender'), sellCount), finish, 'debt-btn sell', 'Vender para o banco');
      const actions = h('div', { class: 'choice-row debt-actions' }, sellBtn);
      const refresh = () => {
        const v = value();
        const paid = v >= need;
        tiles.querySelectorAll<HTMLElement>('.debt-place').forEach((t) => {
          const i = Number(t.dataset.index);
          t.classList.toggle('on', chosen.has(i));
          // Já paga: o que não está escolhido fica travado.
          t.classList.toggle('locked', paid && !chosen.has(i));
        });
        sellBtn.classList.toggle('disabled', !paid);
        total.replaceChildren(chosen.size ? coinCount(v, paid ? 'big' : 'big faded') : '');
        sellCount.replaceChildren(coinCount(v));
      };
      const toggle = (index: number) => {
        if (chosen.has(index)) chosen.delete(index);
        else if (value() < need) chosen.add(index);
        else return sfx.bad();
        sfx.tap();
        refresh();
      };
      places.forEach((p) => {
        const t = button(
          h(
            'div',
            { class: 'debt-inner' },
            best.includes(p.index) ? h('div', { class: 'best-star', html: svg(star) }) : null,
            h('div', { class: 'place-art', html: svg(squareArtFor(p.square.art)) }),
            coins(p.square.cost ?? 0),
          ),
          () => toggle(p.index),
          'debt-place',
          p.square.name,
        );
        t.dataset.index = String(p.index);
        t.style.setProperty('--owner', p.color);
        tiles.append(t);
      });
      const modal = h(
        'div',
        { class: 'modal debt-modal' },
        h('div', { class: 'debt-head' }, coinCount(amount, 'big owe'), icon(arrowRight), avatar(owner)),
        tiles,
        total,
        actions,
      );
      const ov = this.open(modal, watch ? 'watching' : auto ? 'auto' : '');
      refresh();
      if (watch) return void watching(modal, watch);
      void speak(say.debtChoose);
      if (auto) {
        auto.forEach((sq, i) => setTimeout(() => toggle(sq), 1600 + i * 600));
        setTimeout(() => {
          sellBtn.classList.add('auto-press');
          setTimeout(finish, 700);
        }, 2400 + auto.length * 600);
      }
    });
  }


  /**
   * Compra: o bichinho aparece ao lado do lugar, as moedinhas voam dele para o lugar,
   * o lugar ganha a bandeira e a borda da cor dele e o bichinho comemora.
   */
  async purchase(person: Person, square: SquareDef, cost: number, speech: string): Promise<void> {
    const lk = look(person);
    const buyer = h('div', { class: 'buy-hero', html: svg(lk.art, 'character') });
    const flagEl = h('div', { class: 'tile-flag hidden', html: svg(flagIcon(lk.color)) });
    const tile = h('div', { class: 'place-tile buy-tile' }, h('div', { class: 'place-art', html: svg(squareArtFor(square.art)) }), flagEl);
    const purse = h('div', { class: 'buy-purse' }, coins(cost));
    const arrow = h('div', { class: 'buy-arrow', html: svg(arrowRight) });
    const modal = h('div', { class: 'modal banner good purchase-modal' }, h('div', { class: 'purchase-row' }, h('div', { class: 'buy-left' }, buyer, purse), arrow, tile));
    const ov = this.open(modal, 'soft');
    void speak(speech);
    await wait(450);
    // As moedinhas saem da moeda do bichinho e voam até o lugar; o número vai diminuindo.
    const src = purse.querySelector('.cc-coin') as HTMLElement;
    const count = purse.querySelector('span') as HTMLElement;
    const r = src.getBoundingClientRect();
    const to = tile.getBoundingClientRect();
    const size = r.height;
    const flights: Promise<unknown>[] = [];
    const shown = Math.min(cost, 12);
    Array.from({ length: shown }).forEach((_, i) => {
      const fly = h('div', { class: 'flying-coin', html: svg(coin) });
      Object.assign(fly.style, { position: 'fixed', left: '0', top: '0', width: `${size}px`, height: `${size}px`, zIndex: '1001' });
      document.body.append(fly);
      window.setTimeout(() => {
        count.textContent = String(Math.max(0, Math.round(cost - (cost * (i + 1)) / shown)));
        if (i === shown - 1) purse.classList.add('empty');
      }, i * 220);
      const tx = to.left + to.width / 2 - size / 2;
      const ty = to.top + to.height / 2 - size / 2;
      flights.push(
        fly
          .animate(
            [
              { transform: `translate(${r.left}px, ${r.top}px) scale(1)` },
              { transform: `translate(${(r.left + tx) / 2}px, ${Math.min(r.top, ty) - size * 1.6}px) scale(1.25)`, offset: 0.5 },
              { transform: `translate(${tx}px, ${ty}px) scale(.4)`, opacity: 0.2 },
            ],
            { duration: 650, delay: i * 220, easing: 'ease-in-out', fill: 'forwards' },
          )
          .finished.then(() => {
            fly.remove();
            sfx.coin();
            tile.classList.remove('gulp');
            void tile.offsetWidth;
            tile.classList.add('gulp');
          }),
      );
    });
    await Promise.all(flights);
    // O lugar agora é dele: borda e bandeirinha na cor do bichinho.
    tile.style.setProperty('--owner', lk.color);
    tile.classList.add('owned');
    flagEl.classList.remove('hidden');
    sfx.buy();
    confetti(40, 1600);
    celebrate(buyer, person.characterId, 0);
    await wait(1700);
    await this.close(ov);
  }

  async gameOver(people: Person[]): Promise<void> {
    sfx.fanfare();
    confetti(90, 2800);
    const row = h('div', { class: 'dance-row' });
    people.forEach((p, i) => {
      const a = avatar(p, 'dancer');
      a.style.animationDelay = `${i * 0.12}s`;
      celebrate(a, p.characterId, 0);
      row.append(a);
    });
    await this.banner([h('div', { class: 'trophy', html: svg(crown) }), row], say.gameOver, { tone: 'good', minMs: 3000 });
  }

  async finalRound(speech: string, people: Person[]): Promise<void> {
    sfx.fanfare();
    const row = h('div', { class: 'dance-row' }, ...people.map((p) => avatar(p)));
    await this.banner(
      [h('div', { class: 'final-row' }, icon(bell, 'bell ring'), icon(squareArtFor('start'), 'finish')), row],
      speech,
      { tone: 'info', minMs: 2400 },
    );
  }
}

/**
 * Deixa a janela só para olhar: nada de toque, e o bichinho de quem está decidindo aparece no
 * cantinho "pensando". Ela fica aberta até a decisão chegar (ninguém consegue fechar).
 */
function watching(modal: HTMLElement, who: Person): void {
  modal.classList.add('watch');
  const lk = look(who);
  const badge = h('div', { class: 'watch-who' }, h('div', { class: 'watch-avatar', html: svg(lk.art, 'character') }), h('div', { class: 'watch-dots' }, h('i', {}), h('i', {}), h('i', {})));
  badge.style.setProperty('--pc', lk.color);
  modal.append(badge);
}

/** Mostra o efeito da carta com ícones (sem precisar ler). */
function effectRow(card: CardDef, players: Who[], current: number): HTMLElement {
  const e = card.effect;
  const row = h('div', { class: 'effect-row' });
  const me = players.find((p) => p.index === current);
  switch (e.type) {
    case 'coins':
      row.append(icon(e.amount > 0 ? plus : minus, 'sign'), coins(Math.abs(e.amount), e.amount > 0 ? 'gain' : 'lose'));
      break;
    case 'move':
      if (e.steps > 0) row.append(icon(stepsIcon), icon(arrowRight), icon(dots(e.steps)));
      else row.append(icon(dots(-e.steps)), icon(arrowLeft), icon(stepsIcon, 'flip'));
      break;
    case 'goToStart':
      row.append(icon(arrowRight), icon(squareArtFor('start')));
      break;
    case 'everyoneGains':
      players.forEach((p) => row.append(h('div', { class: 'who-gets' }, avatar(p), coins(e.amount))));
      break;
    case 'fromEach':
      players
        .filter((p) => p.index !== current)
        .forEach((p) => row.append(avatar(p)));
      row.append(icon(arrowRight), coins(e.amount), icon(arrowRight));
      if (me) row.append(avatar(me, 'me'));
      break;
    case 'giveNext': {
      const next = players[(players.findIndex((p) => p.index === current) + 1) % players.length];
      if (me) row.append(avatar(me));
      row.append(coins(e.amount), icon(arrowRight), avatar(next, 'me'));
      break;
    }
  }
  return row;
}
