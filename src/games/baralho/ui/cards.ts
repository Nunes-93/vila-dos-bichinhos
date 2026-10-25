// Desenho das cartas do Bicho Baralho (SVG em código).
// Cada cor tem o seu bichinho; ele é desenhado uma vez só (símbolo) e as cartas só o repetem,
// para a mão inteira não pesar no celular.

import { PLAYER_COLORS } from '../../../art/palette';
import { look } from '../../../ui/look';
import { pipsSvg } from '../../pips';
import { BCOLORS, type BColor, type Card } from '../engine/types';

const O = '#4A3428';

/** O bichinho de cada cor do baralho. */
export const COLOR_ANIMAL: Record<BColor, string> = { azul: 'elefante', verde: 'sapo', laranja: 'raposa', vermelho: 'passarinho' };

export const colorOf = (c: BColor) => PLAYER_COLORS.find((p) => p.id === c)!;

/** Os 4 bichinhos ficam num SVG escondido; as cartas usam <use>. */
export function ensureSprite(): void {
  if (document.getElementById('bb-sprite')) return;
  const symbols = BCOLORS.map((c) => `<symbol id="bb-${c}" viewBox="0 0 100 100">${look({ characterId: COLOR_ANIMAL[c], colorId: c }).art}</symbol>`).join('');
  const host = document.createElement('div');
  // Tamanho zero e sem toque (a regra geral "svg { width: 100% }" faria ele cobrir a tela).
  host.innerHTML = `<svg id="bb-sprite" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none">${symbols}</svg>`;
  document.body.append(host.firstElementChild!);
}

const use = (c: BColor) => `<use href="#bb-${c}" width="100" height="100"/>`;
const text = (n: number | string, x: number, y: number, size: number, fill: string, extra = '') =>
  `<text x="${x}" y="${y}" font-family="'Baloo 2', 'Segoe UI Rounded', sans-serif" font-weight="800" font-size="${size}" fill="${fill}" text-anchor="middle" ${extra}>${n}</text>`;

/** Frente da carta (viewBox 100×140). `showNumber` = false em "Olho vivo". */
export function cardFace(card: Card, showNumber: boolean): string {
  const col = colorOf(card.color);
  const frame = `<rect x="3" y="3" width="94" height="134" rx="12" fill="#fff" stroke="${O}" stroke-width="4"/><rect x="10" y="10" width="80" height="120" rx="8" fill="${col.light}" stroke="${col.main}" stroke-width="4"/>`;
  if (card.n === 0) {
    // "Atenção!": um olhão com raios e o bichinho da cor.
    const rays = Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return `<line x1="${50 + Math.cos(a) * 30}" y1="${58 + Math.sin(a) * 30}" x2="${50 + Math.cos(a) * 40}" y2="${58 + Math.sin(a) * 40}" stroke="${col.dark}" stroke-width="5" stroke-linecap="round"/>`;
    }).join('');
    return `${frame}${rays}<ellipse cx="50" cy="58" rx="24" ry="17" fill="#fff" stroke="${O}" stroke-width="4"/><circle cx="50" cy="58" r="10" fill="${col.dark}"/><circle cx="54" cy="54" r="3.5" fill="#fff"/>${text('!', 50, 124, 34, col.dark)}<g transform="translate(33 86) scale(.34)">${use(card.color)}</g>`;
  }
  // Bichinhos um pouco abaixo do número do canto (não encostam nele).
  const pips = pipsSvg(card.n, use(card.color), 12, 40, 76, card.n <= 4 ? 1.3 : card.n <= 6 ? 1.1 : 1);
  const corner = showNumber ? text(card.n, 22, 33, 25, col.dark) : '';
  return `${frame}${pips}${corner}`;
}

/** Costas da carta (monte e mãos dos outros). */
export function cardBack(): string {
  const dots = [25, 50, 75].flatMap((x) => [35, 70, 105].map((y) => `<circle cx="${x}" cy="${y}" r="6" fill="#EEE6FB"/>`)).join('');
  return `<rect x="3" y="3" width="94" height="134" rx="12" fill="#9B7FD6" stroke="${O}" stroke-width="4"/><rect x="11" y="11" width="78" height="118" rx="8" fill="#B49AE6" stroke="#EEE6FB" stroke-width="3"/>${dots}`;
}

export function cardSvg(inner: string): string {
  return `<svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
}
