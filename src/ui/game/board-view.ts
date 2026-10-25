// Tabuleiro: casas na borda de um grid 10x6, peões por cima, centro livre.
// O tabuleiro estica com a tela: casas em %, peões posicionados com calc(% + rem).

import { BOARD, BOARD_COLS, BOARD_ROWS, cellOf } from '../../data/board';
import { look } from '../look';
import { squareArtFor } from '../../art';
import { coin, flag } from '../../art/icons';
import type { GameState } from '../../engine/types';
import { h, svg, wait } from '../dom';

const COL = 100 / BOARD_COLS; // % da largura do tabuleiro
const ROW = 100 / BOARD_ROWS; // % da altura do tabuleiro
const PAWN = 8.4; // rem

/** Foguetinho de lado (aponta para a direita), com fogo que pisca. viewBox 200 x 100. */
const INK = '#4A3428';
const ROCKET_SVG = `<svg viewBox="0 0 200 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g class="rr-flame">
    <path d="M44 50 C30 34 14 40 2 50 C14 60 30 66 44 50 Z" fill="#FF9F1C" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M42 50 C33 42 24 45 16 50 C24 55 33 58 42 50 Z" fill="#FFE066"/>
  </g>
  <path d="M58 36 L42 22 Q39 19 44 19 L70 34 Z" fill="#F28E8E" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M62 66 L44 90 Q42 94 47 93 L86 66 Z" fill="#F28E8E" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M44 34 Q40 34 40 40 V60 Q40 66 44 66 H150 Q192 58 194 50 Q192 42 150 34 Z" fill="#F6F3EC" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M150 34 Q192 42 194 50 Q192 58 150 66 Q158 50 150 34 Z" fill="#F28E8E" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <rect x="78" y="34" width="9" height="32" fill="#A2C4F1" stroke="${INK}" stroke-width="3"/>
  <circle cx="122" cy="50" r="11" fill="#A2C4F1" stroke="${INK}" stroke-width="4"/>
  <circle cx="118" cy="46" r="3.5" fill="#fff"/>
  <path d="M50 40 H140" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>
</svg>`;

export class BoardView {
  readonly el: HTMLElement;
  readonly center: HTMLElement;
  private cells: HTMLElement[] = [];
  private pawns: HTMLElement[] = [];
  private positions: number[] = [];
  private playerCount: number;

  constructor(state: GameState) {
    this.playerCount = state.players.length;
    this.el = h('div', { class: 'board' });
    BOARD.forEach((sq, i) => {
      const { col, row } = cellOf(i);
      const cell = h(
        'div',
        { class: `cell kind-${sq.kind}`, style: { gridColumn: `${col + 1}`, gridRow: `${row + 1}` }, 'data-index': i },
        h('div', { class: 'cell-art', html: svg(squareArtFor(sq.art)) }),
      );
      if (sq.kind === 'place' && sq.cost) {
        // Preço: uma moeda + o número.
        cell.append(h('div', { class: 'price price-count' }, h('div', { class: 'price-coin', html: svg(coin) }), h('span', {}, String(sq.cost))));
      }
      if (sq.kind === 'start') {
        cell.append(h('div', { class: 'price bonus', html: [svg(coin), svg(coin)].join('') }));
      }
      cell.append(h('div', { class: 'cell-flag' }));
      this.cells.push(cell);
      this.el.append(cell);
    });
    this.center = h('div', { class: 'board-center' });
    this.el.append(this.center);

    const layer = h('div', { class: 'pawns' });
    state.players.forEach((p, i) => {
      const ch = look(p);
      const pawn = h(
        'div',
        { class: 'pawn' },
        h('div', { class: 'pawn-body', html: svg(ch.art, 'character') }, h('div', { class: 'pawn-count' })),
      );
      pawn.style.setProperty('--pc', ch.color);
      this.pawns.push(pawn);
      layer.append(pawn);
      this.positions[i] = p.position;
      this.placePawn(i, p.position);
      if (p.out) pawn.classList.add('out');
    });
    this.el.append(layer);
    this.syncOwners(state);
  }

  cell(i: number): HTMLElement {
    return this.cells[i];
  }

  pawn(i: number): HTMLElement {
    return this.pawns[i];
  }

  syncOwners(state: GameState): void {
    state.owners.forEach((owner, i) => {
      const p = owner ? state.players.find((x) => x.id === owner) : undefined;
      this.setOwner(i, p ? look(p).color : null, false);
    });
  }

  setOwner(i: number, color: string | null, animate: boolean): void {
    const cell = this.cells[i];
    const slot = cell.querySelector('.cell-flag') as HTMLElement;
    cell.classList.toggle('owned', !!color);
    if (color) {
      cell.style.setProperty('--owner', color);
      slot.innerHTML = svg(flag(color));
      if (animate) {
        slot.classList.remove('pop');
        void slot.offsetWidth;
        slot.classList.add('pop');
      }
    } else {
      cell.style.removeProperty('--owner');
      slot.innerHTML = '';
    }
  }

  /** Quem saiu do jogo some do tabuleiro. */
  setOut(i: number, out: boolean): void {
    this.pawns[i].classList.toggle('out', out);
  }

  setCurrent(i: number): void {
    this.pawns.forEach((p, k) => p.classList.toggle('current', k === i));
  }

  /** Posiciona o peão (sem animação de pulo). */
  placePawn(i: number, square: number): void {
    this.positions[i] = square;
    const { col, row } = cellOf(square);
    const [x, y] = this.slot(i, col, row);
    this.pawns[i].style.left = x;
    this.pawns[i].style.top = y;
    // Na fileira de cima a bolinha da contagem iria para fora da tela: mostra embaixo.
    this.pawns[i].classList.toggle('top-row', row === 0);
  }

  /** Um pulinho até a casa vizinha. */
  async hop(i: number, square: number, count: number, big = false): Promise<void> {
    const pawn = this.pawns[i];
    const body = pawn.querySelector('.pawn-body') as HTMLElement;
    const label = pawn.querySelector('.pawn-count') as HTMLElement;
    label.textContent = String(count);
    label.classList.add('show');
    this.placePawn(i, square);
    body.classList.remove('hop', 'hop-big');
    void body.offsetWidth;
    body.classList.add(big ? 'hop-big' : 'hop');
    await wait(big ? 420 : 330);
  }

  /**
   * Carta do foguete: o bichinho monta num foguete e voa direto até a casa `to`.
   * Embarque (foguete aparece embaixo dele) → decolagem (treme, fogo cresce) →
   * voo em curva (o foguete aponta para onde vai) → pouso (quica e o foguete some).
   * O bichinho nunca fica transparente: o peão só é escondido enquanto a cópia voa.
   */
  async rocketTo(i: number, to: number): Promise<void> {
    const pawn = this.pawns[i];
    const body = pawn.querySelector('.pawn-body') as HTMLElement;
    this.hideCount(i);
    const from = pawn.getBoundingClientRect();
    const P = from.width; // tamanho do bichinho
    const W = P * 2.4; // largura do foguete
    const H = W / 2;

    // Mede onde o peão vai pousar (escondido, sem animação).
    pawn.style.visibility = 'hidden';
    pawn.style.transition = 'none';
    this.placePawn(i, to);
    void pawn.offsetWidth;
    const dest = pawn.getBoundingClientRect();

    const flip = dest.left < from.left; // voando para a esquerda: o foguete aponta para lá
    const rider = h('div', { class: 'rr-rider', html: body.querySelector('svg')?.outerHTML ?? '' });
    const rocket = h('div', { class: 'rr-rocket', html: ROCKET_SVG });
    const inner = h('div', { class: `rr-inner${flip ? ' flip' : ''}` }, rider, rocket);
    const ride = h('div', { class: 'rocket-ride' }, inner);
    const boxW = W;
    const boxH = P + H * 0.55;
    Object.assign(ride.style, { width: `${boxW}px`, height: `${boxH}px` });
    Object.assign(rider.style, { width: `${P}px`, height: `${P}px`, left: `${(W - P) / 2 - W * 0.06}px` });
    Object.assign(rocket.style, { width: `${W}px`, height: `${H}px` });
    ride.style.transformOrigin = `${boxW / 2}px ${P}px`;
    document.body.append(ride);

    // Ponto de referência: o canto do bichinho (para a cópia ficar exatamente sobre o peão).
    const offX = (W - P) / 2 - W * 0.06;
    const at = (x: number, y: number, rot = 0, scale = 1) => `translate(${x - offX}px, ${y}px) rotate(${rot}deg) scale(${scale})`;
    const x0 = from.left;
    const y0 = from.top;
    const x1 = dest.left;
    const y1 = dest.top;

    // 1) embarque: o foguete aparece embaixo dele
    ride.style.transform = at(x0, y0);
    await rocket.animate([{ transform: 'scale(0) translateY(40%)' }, { transform: 'scale(1.15)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' }).finished;

    // 2) decolagem: treme e o fogo cresce
    ride.classList.add('ignite');
    const shake: Keyframe[] = [];
    for (let k = 0; k <= 8; k++) shake.push({ transform: at(x0 + (k % 2 ? 2 : -2), y0 - k * 1.2, k % 2 ? 2 : -2) });
    await ride.animate(shake, { duration: 450, easing: 'linear' }).finished;

    // 3) voo: curva (Bézier) sempre dentro da tela, inclinando na direção do movimento
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const clampX = (x: number) => Math.min(Math.max(x, offX + 4), vw - (boxW - offX) - 4);
    const clampY = (y: number) => Math.min(Math.max(y, 4), vh - boxH - 4);
    const cx = (x0 + x1) / 2;
    const cy = Math.min(y0, y1) - vh * 0.28;
    const steps = 28;
    const pts: { x: number; y: number }[] = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
      const y = (1 - t) * (1 - t) * (y0 - 6) + 2 * (1 - t) * t * cy + t * t * y1;
      pts.push({ x: clampX(x), y: clampY(y) });
    }
    const frames: Keyframe[] = pts.map((pt, k) => {
      const a = pts[Math.max(0, k - 1)];
      const c = pts[Math.min(steps, k + 1)];
      const dx = Math.abs(c.x - a.x) || 1;
      let ang = (Math.atan2(c.y - a.y, dx) * 180) / Math.PI;
      ang = Math.max(-22, Math.min(22, ang)) * (flip ? -1 : 1);
      const t = k / steps;
      const scale = 1 + 0.7 * Math.sin(Math.PI * t);
      return { transform: at(pt.x, pt.y, k === steps ? 0 : ang, scale) };
    });
    const puffs = window.setInterval(() => {
      const r = rocket.getBoundingClientRect();
      const puff = h('div', { class: 'rocket-puff' });
      puff.style.left = `${flip ? r.right - r.width * 0.06 : r.left + r.width * 0.06}px`;
      puff.style.top = `${r.top + r.height * 0.5}px`;
      document.body.append(puff);
      puff
        .animate([{ transform: 'translate(-50%, -50%) scale(.5)', opacity: 0.9 }, { transform: 'translate(-50%, -50%) scale(1.8)', opacity: 0 }], { duration: 650, easing: 'ease-out' })
        .finished.then(() => puff.remove());
    }, 70);
    await ride.animate(frames, { duration: 1700, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'forwards' }).finished;
    clearInterval(puffs);
    ride.classList.remove('ignite');

    // 4) pouso: quica de leve e o foguete some com brilhinhos
    await ride.animate([{ transform: at(x1, y1) }, { transform: at(x1, y1 + 6, 0, 1.04) }, { transform: at(x1, y1) }], { duration: 260, fill: 'forwards' }).finished;
    for (let k = 0; k < 6; k++) {
      const r = rocket.getBoundingClientRect();
      const star = h('div', { class: 'rocket-spark' });
      star.style.left = `${r.left + r.width / 2}px`;
      star.style.top = `${r.top + r.height / 2}px`;
      document.body.append(star);
      const ang = (k / 6) * Math.PI * 2;
      star
        .animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 1 }, { transform: `translate(${Math.cos(ang) * P * 0.9 - P * 0.12}px, ${Math.sin(ang) * P * 0.9 - P * 0.12}px) scale(1.2)`, opacity: 0 }], { duration: 520, easing: 'ease-out' })
        .finished.then(() => star.remove());
    }
    await rocket.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.2) translateY(30%)', opacity: 0 }], { duration: 320, easing: 'ease-in', fill: 'forwards' }).finished;

    // Mostra o peão de verdade exatamente onde a cópia está e tira a cópia.
    pawn.style.visibility = '';
    void pawn.offsetWidth;
    pawn.style.transition = '';
    ride.remove();
    body.classList.remove('hop', 'hop-big');
    void body.offsetWidth;
    body.classList.add('hop');
  }

  hideCount(i: number): void {
    this.pawns[i].querySelector('.pawn-count')?.classList.remove('show');
  }

  /** Lugar de cada peão dentro da casa, para não ficarem um em cima do outro. */
  private slot(i: number, col: number, row: number): [string, string] {
    const left = `calc(${col * COL}% + .4rem)`;
    const right = `calc(${(col + 1) * COL}% - ${PAWN + 0.4}rem)`;
    const top = `calc(${row * ROW}% + .6rem)`;
    const bottom = `calc(${(row + 1) * ROW}% - ${PAWN + 0.4}rem)`;
    const mid = `calc(${(row + 0.5) * ROW}% - ${PAWN / 2 - 1}rem)`;
    if (this.playerCount <= 2) return [i === 0 ? left : right, mid];
    return ([
      [left, top],
      [right, top],
      [left, bottom],
      [right, bottom],
    ] as [string, string][])[i];
  }
}
