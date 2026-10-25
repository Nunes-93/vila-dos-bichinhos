// Desenho das cartas do Bicho Baralho (SVG em código).
// Cada cor tem o seu bichinho; ele é desenhado uma vez só (símbolo) e as cartas só o repetem,
// para a mão inteira não pesar no celular.

import { PLAYER_COLORS } from '../../../art/palette';
import { look } from '../../../ui/look';
import { pipsSvg } from '../../pips';
import { BCOLORS, type BColor, type Card } from '../engine/types';

const O = '#4A3428';
const WILD = { main: '#5E4594', light: '#EEE6FB', dark: '#3D2A66' };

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
const animal = (c: BColor, x: number, y: number, size: number) => `<g transform="translate(${x} ${y}) scale(${size / 100})">${use(c)}</g>`;
const text = (n: number | string, x: number, y: number, size: number, fill: string, extra = '') =>
  `<text x="${x}" y="${y}" font-family="'Baloo 2', 'Segoe UI Rounded', sans-serif" font-weight="800" font-size="${size}" fill="${fill}" text-anchor="middle" ${extra}>${n}</text>`;

/** Os 4 bichinhos num círculo de 4 cores (coringas). */
function wildWheel(cx: number, cy: number, r: number): string {
  const quads = BCOLORS.map((c, i) => {
    const a0 = (i * Math.PI) / 2 - Math.PI / 2;
    const a1 = a0 + Math.PI / 2;
    const p = (a: number) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
    return `<path d="M${cx} ${cy} L${p(a0)} A${r} ${r} 0 0 1 ${p(a1)} Z" fill="${colorOf(c).main}" stroke="${O}" stroke-width="3"/>`;
  }).join('');
  const pos = [
    [cx + r * 0.1, cy - r * 0.88],
    [cx + r * 0.1, cy + r * 0.06],
    [cx - r * 0.88, cy + r * 0.06],
    [cx - r * 0.88, cy - r * 0.88],
  ];
  return quads + BCOLORS.map((c, i) => animal(c, pos[i][0], pos[i][1], r * 0.78)).join('');
}

/** Frente da carta (viewBox 100×140). `showNumber` = false em "Olho vivo" (só os bichinhos). */
export function cardFace(card: Card, showNumber: boolean): string {
  const col = card.color ? colorOf(card.color) : WILD;
  const frame = `<rect x="3" y="3" width="94" height="134" rx="12" fill="#fff" stroke="${O}" stroke-width="4"/><rect x="10" y="10" width="80" height="120" rx="8" fill="${col.light}" stroke="${col.main}" stroke-width="4"/>`;
  const c = card.color;
  switch (card.act) {
    case 'pular':
      // O bichinho com um "proibido" por cima: perde a vez.
      return `${frame}${animal(c!, 20, 38, 60)}<circle cx="50" cy="68" r="30" fill="none" stroke="${col.dark}" stroke-width="8"/><line x1="29" y1="89" x2="71" y2="47" stroke="${col.dark}" stroke-width="8" stroke-linecap="round"/>`;
    case 'inverter':
      // Duas setas girando em volta do bichinho: muda o sentido.
      return `${frame}${animal(c!, 28, 46, 44)}<path d="M24 58 A28 28 0 0 1 72 46" fill="none" stroke="${col.dark}" stroke-width="7" stroke-linecap="round"/><path d="M66 36 L76 48 L62 52Z" fill="${col.dark}"/><path d="M76 82 A28 28 0 0 1 28 94" fill="none" stroke="${col.dark}" stroke-width="7" stroke-linecap="round"/><path d="M34 104 L24 92 L38 88Z" fill="${col.dark}"/>`;
    case 'mais2':
      // Duas cartinhas e "+2": o próximo compra duas.
      return `${frame}<rect x="24" y="44" width="34" height="48" rx="6" fill="#fff" stroke="${O}" stroke-width="4" transform="rotate(-10 41 68)"/><rect x="42" y="50" width="34" height="48" rx="6" fill="#fff" stroke="${O}" stroke-width="4" transform="rotate(8 59 74)"/>${animal(c!, 44, 58, 30)}${text('+2', 50, 124, 26, col.dark)}`;
    case 'coringa':
      return `${frame}${wildWheel(50, 68, 34)}`;
    case 'mais4':
      return `${frame}${wildWheel(50, 62, 28)}${text('+4', 50, 124, 26, col.dark)}`;
  }
  // Número: os bichinhos arrumados como num dado (o 0 é um ninho vazio).
  if (card.n === 0) {
    return `${frame}<ellipse cx="50" cy="82" rx="28" ry="12" fill="none" stroke="${col.dark}" stroke-width="5" stroke-dasharray="7 6"/>${showNumber ? text(0, 22, 33, 25, col.dark) : ''}`;
  }
  const pips = pipsSvg(card.n, use(c!), 12, 40, 76, card.n <= 4 ? 1.3 : card.n <= 6 ? 1.1 : 1);
  return `${frame}${pips}${showNumber ? text(card.n, 22, 33, 25, col.dark) : ''}`;
}

/** Costas da carta (monte e mãos dos outros). */
export function cardBack(): string {
  const dots = [25, 50, 75].flatMap((x) => [35, 70, 105].map((y) => `<circle cx="${x}" cy="${y}" r="6" fill="#EEE6FB"/>`)).join('');
  return `<rect x="3" y="3" width="94" height="134" rx="12" fill="#9B7FD6" stroke="${O}" stroke-width="4"/><rect x="11" y="11" width="78" height="118" rx="8" fill="#B49AE6" stroke="#EEE6FB" stroke-width="3"/>${dots}`;
}

export function cardSvg(inner: string): string {
  return `<svg viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
}

/** Nome da carta para leitores de tela (adultos). */
export function cardLabel(c: Card, numbers: boolean): string {
  if (c.act === 'coringa') return 'Coringa';
  if (c.act === 'mais4') return 'Coringa mais 4';
  const color = colorOf(c.color!).name;
  if (c.act === 'pular') return `Pular ${color}`;
  if (c.act === 'inverter') return `Inverter ${color}`;
  if (c.act === 'mais2') return `Mais 2 ${color}`;
  return numbers ? `${c.n} ${color}` : `${COLOR_ANIMAL[c.color!]} ${color}`;
}
