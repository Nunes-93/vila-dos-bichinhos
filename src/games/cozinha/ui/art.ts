// Desenhos da Cozinha da Vila (SVG 100×100 em código). O que vai para a chapa muda de cor
// enquanto frita (cru -> dourado -> queimado) e o copo vai enchendo, para a criança ver o
// ponto certo sem precisar de número nenhum.

import { cookie, strawberry } from '../../../art/treats';
import type { Item } from '../engine/types';

const O = '#4A3428';

/** Mistura duas cores (0 = a, 1 = b). */
function mix(a: string, b: string, t: number): string {
  const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [r1, g1, b1] = hex(a);
  const [r2, g2, b2] = hex(b);
  const k = Math.max(0, Math.min(1, t));
  const v = (x: number, y: number) => Math.round(x + (y - x) * k);
  return `#${[v(r1, r2), v(g1, g2), v(b1, b2)].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

/** Cor da comida na chapa: crua, no ponto, e daí para o carvãozinho. */
export function cookColor(t: number): string {
  return t <= 1 ? mix('#E8C9A6', '#8A5A33', t) : mix('#8A5A33', '#3A2A22', Math.min(1, t - 1));
}

export const pao = `<ellipse cx="50" cy="56" rx="40" ry="26" fill="#E8B96B" stroke="${O}" stroke-width="5"/><path d="M26 48 q8 -8 16 0 M50 44 q8 -8 16 0" fill="none" stroke="#B9874E" stroke-width="4" stroke-linecap="round"/><path d="M14 62 q36 14 72 0" fill="none" stroke="#B9874E" stroke-width="4"/>`;

export const queijo = `<path d="M14 70 L50 26 L88 50 L88 74 Q50 84 14 70Z" fill="#FFD23F" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><circle cx="46" cy="58" r="7" fill="#F0B400"/><circle cx="68" cy="64" r="5" fill="#F0B400"/><circle cx="30" cy="64" r="4" fill="#F0B400"/>`;

export const alface = `<path d="M50 84 Q14 76 12 50 Q22 56 26 48 Q20 32 36 26 Q40 36 48 32 Q52 18 68 24 Q64 36 74 36 Q90 40 84 58 Q76 54 78 62 Q74 80 50 84Z" fill="#6BCB77" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><path d="M50 82 V44 M50 60 L34 48 M50 58 L68 46" fill="none" stroke="#3E9B52" stroke-width="4" stroke-linecap="round"/>`;

export const tomate = `<circle cx="50" cy="52" r="36" fill="#F25C54" stroke="${O}" stroke-width="5"/><circle cx="50" cy="52" r="24" fill="#FF8A80"/>${[0, 72, 144, 216, 288]
  .map((a) => `<ellipse cx="50" cy="34" rx="5" ry="10" fill="#FFD9D4" transform="rotate(${a} 50 52)"/>`)
  .join('')}<circle cx="50" cy="52" r="6" fill="#FFD9D4"/>`;

export const morango = strawberry;
export const biscoito = cookie;

/** Hambúrguer: a cor conta o ponto (0 = cru, 1 = no ponto, 2 = queimado). */
export const hamburguer = (t = 1): string =>
  `<ellipse cx="50" cy="58" rx="38" ry="24" fill="${cookColor(t)}" stroke="${O}" stroke-width="5"/><ellipse cx="50" cy="50" rx="38" ry="22" fill="${cookColor(t)}" stroke="${O}" stroke-width="5"/><path d="M26 44 q6 -6 12 0 M52 42 q6 -6 12 0" fill="none" stroke="${mix(cookColor(t), '#000000', 0.25)}" stroke-width="4" stroke-linecap="round"/>`;

/** Batata frita: o saquinho fica igual e os palitos é que douram. */
export const batata = (t = 1): string =>
  `${[22, 34, 46, 58, 70].map((x, i) => `<rect x="${x}" y="${16 + (i % 2) * 6}" width="11" height="46" rx="4" fill="${cookColor(t)}" stroke="${O}" stroke-width="4"/>`).join('')}<path d="M18 52 H82 L74 92 H26Z" fill="#F25C54" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><path d="M34 62 H66" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".8"/>`;

/** Ovo frito: a clara é sempre branca, a borda é que doura. */
export const ovo = (t = 1): string =>
  `<path d="M26 40 q-16 16 -4 30 q10 12 26 8 q18 6 28 -8 q12 -16 -2 -30 q-12 -14 -24 -8 q-14 -6 -24 8Z" fill="#fff" stroke="${cookColor(t)}" stroke-width="6" stroke-linejoin="round"/><circle cx="50" cy="54" r="15" fill="#FFC53D" stroke="${mix('#FFC53D', '#B97F00', 0.5)}" stroke-width="3"/><circle cx="45" cy="49" r="5" fill="#FFE08A"/>`;

/** Copo: `fill` 0 a 1 diz até onde o líquido chegou (1 = cheio no ponto). */
function glass(color: string, fill: number): string {
  const top = 78 - Math.max(0, Math.min(1.08, fill)) * 46;
  const over = fill > 1;
  return `<path d="M28 20 H72 L66 84 H34Z" fill="#EAF6FF" stroke="${O}" stroke-width="5" stroke-linejoin="round" opacity=".9"/><path d="M${28 + (top - 20) * 0.093} ${top} H${72 - (top - 20) * 0.093} L66 84 H34Z" fill="${color}"/>${
    over ? `<path d="M30 18 q8 -10 18 -2 M52 16 q10 -8 18 2" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/>` : ''
  }<path d="M28 20 H72 L66 84 H34Z" fill="none" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><rect x="54" y="8" width="8" height="26" rx="4" fill="#F25C54" stroke="${O}" stroke-width="3" transform="rotate(12 58 20)"/>`;
}

export const suco = (fill = 1): string => glass('#FF8A3D', fill);
export const leite = (fill = 1): string => glass('#FFF3E2', fill);

/** Desenho de um item do balcão (sempre "no ponto"). */
export function itemArt(item: Item): string {
  switch (item) {
    case 'pao': return pao;
    case 'queijo': return queijo;
    case 'alface': return alface;
    case 'tomate': return tomate;
    case 'morango': return morango;
    case 'biscoito': return biscoito;
    case 'hamburguer': return hamburguer(1);
    case 'batata': return batata(1);
    case 'ovo': return ovo(1);
    case 'suco': return suco(1);
    case 'leite': return leite(1);
  }
}

/** O mesmo item enquanto está na chapa ou enchendo: `t` 0 = começando, 1 = no ponto, 2 = passou. */
export function cookingArt(item: Item, t: number): string {
  switch (item) {
    case 'hamburguer': return hamburguer(t);
    case 'batata': return batata(t);
    case 'ovo': return ovo(t);
    case 'suco': return suco(t);
    case 'leite': return leite(t);
    default: return itemArt(item);
  }
}

/** Nome de cada coisa (para leitores de tela e para o rótulo dos botões). */
export const ITEM_NAME: Record<Item, string> = {
  pao: 'Pão',
  queijo: 'Queijo',
  alface: 'Alface',
  tomate: 'Tomate',
  morango: 'Morango',
  biscoito: 'Biscoito',
  hamburguer: 'Hambúrguer',
  batata: 'Batata frita',
  ovo: 'Ovo',
  suco: 'Suco',
  leite: 'Leite',
};

/** Prato servido: é o "ponto" da Cozinha (um freguês atendido). */
export const prato = `<ellipse cx="50" cy="72" rx="44" ry="18" fill="#fff" stroke="${O}" stroke-width="5"/><ellipse cx="50" cy="70" rx="28" ry="9" fill="#EAF6FF"/><g transform="translate(20 18) scale(.6)">${hamburguer(1)}</g>`;

/** A chapa quente (fundo do lugar de fritar). */
export const chapa = `<rect x="6" y="30" width="88" height="44" rx="10" fill="#8C97A8" stroke="${O}" stroke-width="5"/><rect x="12" y="36" width="76" height="32" rx="6" fill="#5F6B7C"/><path d="M20 80 H80" stroke="${O}" stroke-width="6" stroke-linecap="round"/>`;

/** A torneira do suco/leite. */
export const torneira = `<rect x="20" y="10" width="60" height="18" rx="8" fill="#8C97A8" stroke="${O}" stroke-width="5"/><rect x="44" y="26" width="12" height="16" fill="#8C97A8" stroke="${O}" stroke-width="4"/><rect x="14" y="78" width="72" height="12" rx="6" fill="#8C97A8" stroke="${O}" stroke-width="5"/>`;

/** Bandeja onde o pedido vai sendo montado. */
export const bandeja = `<rect x="6" y="40" width="88" height="40" rx="12" fill="#E2B27A" stroke="${O}" stroke-width="5"/><rect x="14" y="46" width="72" height="22" rx="8" fill="#F6E3C8"/>`;

/** Fumacinha de quem queimou. */
export const fumaca = `<path d="M40 80 q-10 -14 2 -24 q10 -8 2 -20 M60 80 q10 -16 -2 -26 q-8 -8 0 -18" fill="none" stroke="#9AA9C7" stroke-width="7" stroke-linecap="round" opacity=".8"/>`;
