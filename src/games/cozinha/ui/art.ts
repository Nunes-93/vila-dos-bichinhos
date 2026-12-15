// Desenhos da Cozinha da Vila (SVG 100×100 em código). Cada coisa do balcão é uma coisa SÓ, já
// pronta: o lanche, o prato feito, a salada, a batata, a bebida, a sobremesa. O que vai para a
// chapa muda de cor enquanto esquenta (frio -> no ponto -> queimado) e o copo vai enchendo, para
// a criança ver o ponto certo sem precisar de número nenhum.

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

/** Cor da comida na chapa: fria, no ponto, e daí para o carvãozinho. */
export function cookColor(t: number): string {
  return t <= 1 ? mix('#D9A77A', '#8A5A33', t) : mix('#8A5A33', '#3A2A22', Math.min(1, t - 1));
}

/** Cor do pão/massa: pálido, douradinho, queimado. */
const paoColor = (t: number): string => (t <= 1 ? mix('#F3DFBE', '#E8B96B', t) : mix('#E8B96B', '#6B4A28', Math.min(1, t - 1)));

// ---------------------------------------------------------------------------
// As coisas do balcão

/** Lanche pronto: é só esquentar na chapa. */
export const hamburguer = (t = 1): string =>
  // Cada camada é desenhada de baixo para cima e aparece um pedaço de cada uma:
  // pão, carne, queijo escorrendo, tomate, alface e o pão de cima com as sementinhas.
  `<path d="M11 68 h78 v4 q0 13 -39 13 q-39 0 -39 -13 Z" fill="${paoColor(t)}" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>` +
  // carne: uma fatia larga e reta, encostada no queijo em cima e no pão embaixo
  `<rect x="13" y="52" width="74" height="18" rx="7" fill="${cookColor(t)}" stroke="${O}" stroke-width="4"/>` +
  // queijo escorrendo (a fatia tampa a carne de ponta a ponta)
  `<path d="M10 46 h80 v6 ${'a8 6.5 0 0 1 -16 0 '.repeat(5)}v-6 Z" fill="#FFD23F" stroke="${O}" stroke-width="3.6" stroke-linejoin="round"/>` +
  // tomate
  `<path d="M12 40 h76 v6 ${'a9.5 4.5 0 0 1 -19 0 '.repeat(4)}v-6 Z" fill="#F25C54" stroke="${O}" stroke-width="3.4" stroke-linejoin="round"/>` +
  // alface
  `<path d="M8 34 h84 v6 ${'a6 5 0 0 1 -12 0 '.repeat(7)}v-6 Z" fill="#6BCB77" stroke="${O}" stroke-width="3.2" stroke-linejoin="round"/>` +
  // pão de cima com sementinhas
  `<path d="M12 35 v-5 q0 -21 38 -21 q38 0 38 21 v5 Z" fill="${paoColor(t)}" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>` +
  [
    [36, 24],
    [50, 20],
    [64, 24],
  ]
    .map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="2.2" fill="#FFF3DC" stroke="#C99550" stroke-width="1.4"/>`)
    .join('');

/** Prato feito: arroz, feijão e bife. Esquenta na chapa. */
export const almoco = (t = 1): string =>
  // o prato
  `<ellipse cx="50" cy="58" rx="45" ry="30" fill="#fff" stroke="${O}" stroke-width="5"/>` +
  `<ellipse cx="50" cy="58" rx="35" ry="21" fill="#F7F1E4"/>` +
  // arroz: um montinho branco com os grãozinhos
  `<path d="M20 50 q3 -12 15 -12 q12 0 15 12 q-7 5 -15 5 q-8 0 -15 -5 Z" fill="#FFFDF5" stroke="#C9BBA0" stroke-width="2.6" stroke-linejoin="round"/>` +
  `<path d="M27 46 l3.5 -2 M34 42 l3.5 -2 M40 46 l3.5 -2" fill="none" stroke="#C9BBA0" stroke-width="2" stroke-linecap="round"/>` +
  // feijão: o caldinho com os feijões
  `<ellipse cx="68" cy="47" rx="16" ry="9" fill="#7A4722" stroke="${O}" stroke-width="2.8"/>` +
  [
    [62, 45],
    [73, 46],
    [67, 50],
  ]
    .map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3.4" ry="2.3" fill="#3E2411"/>`)
    .join('') +
  // bife: é ele que muda de cor na chapa
  `<path d="M31 63 q7 -7 19 -6 q14 1 19 7 q2 8 -7 11 q-13 4 -25 1 q-9 -4 -6 -13 Z" fill="${cookColor(t)}" stroke="${O}" stroke-width="3.4" stroke-linejoin="round"/>` +
  `<path d="M38 66 h22 M36 71 h25" fill="none" stroke="${mix(cookColor(t), '#000000', 0.3)}" stroke-width="2.6" stroke-linecap="round"/>`;

/** Prato de salada pronto: é só pegar. */
export const salada = `<path d="M10 48 h80 q-5 34 -40 34 q-35 0 -40 -34 Z" fill="#fff" stroke="${O}" stroke-width="5" stroke-linejoin="round"/>` +
  `<ellipse cx="50" cy="48" rx="40" ry="8" fill="#F2F7EE" stroke="${O}" stroke-width="4"/>` +
  [
    [28, 42, 11],
    [48, 36, 13],
    [68, 42, 11],
  ]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#6BCB77" stroke="${O}" stroke-width="3.4"/>`)
    .join('') +
  `<circle cx="38" cy="46" r="6" fill="#F25C54" stroke="${O}" stroke-width="2.6"/><circle cx="62" cy="47" r="5" fill="#F25C54" stroke="${O}" stroke-width="2.6"/>`;

/** Fatia de pizza: esquenta na chapa. */
export const pizza = (t = 1): string =>
  `<path d="M50 10 L88 76 Q50 90 12 76 Z" fill="${mix('#FFD98A', '#F0B400', 0.2)}" stroke="${O}" stroke-width="4.5" stroke-linejoin="round"/>` +
  `<path d="M12 76 Q50 90 88 76 L92 86 Q50 100 8 86 Z" fill="${paoColor(t)}" stroke="${O}" stroke-width="4.5" stroke-linejoin="round"/>` +
  [
    [50, 36],
    [36, 60],
    [64, 62],
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#F25C54" stroke="${mix('#F25C54', O, 0.4)}" stroke-width="2.4"/>`)
    .join('');

/** Nuggets: três pedacinhos na chapa. */
export const nuggets = (t = 1): string =>
  [
    [30, 62],
    [62, 66],
    [50, 36],
  ]
    .map(
      ([x, y]) =>
        `<path d="M${x - 18} ${y} q-2 -13 11 -14 q7 -9 18 -2 q13 0 11 12 q2 11 -13 11 q-11 6 -20 -1 q-9 0 -7 -6 Z" fill="${cookColor(t)}" stroke="${O}" stroke-width="3.6" stroke-linejoin="round"/>`,
    )
    .join('');

/** Batata frita: o saquinho fica igual e os palitos é que douram. */
export const batata = (t = 1): string =>
  `${[22, 34, 46, 58, 70].map((x, i) => `<rect x="${x}" y="${16 + (i % 2) * 6}" width="11" height="46" rx="4" fill="${mix('#F6D38A', cookColor(t), 0.55)}" stroke="${O}" stroke-width="4"/>`).join('')}<path d="M18 52 H82 L74 92 H26Z" fill="#F25C54" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><path d="M34 62 H66" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".8"/>`;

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

/** Sorvete de casquinha. */
export const sorvete = `<path d="M33 50 L50 92 L67 50 Z" fill="#E8B96B" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>` +
  `<path d="M38 60 L46 54 M44 72 L54 64 M50 82 L60 74" stroke="#C99550" stroke-width="3" stroke-linecap="round"/>` +
  `<circle cx="40" cy="44" r="16" fill="#FFB7C5" stroke="${O}" stroke-width="4"/>` +
  `<circle cx="60" cy="42" r="16" fill="#FFF3E2" stroke="${O}" stroke-width="4"/>` +
  `<circle cx="50" cy="26" r="7" fill="#F25C54" stroke="${O}" stroke-width="3"/>`;

/** Fatia de bolo. */
export const bolo = `<path d="M22 46 L50 30 L78 46 V72 Q50 84 22 72 Z" fill="#FFE8C2" stroke="${O}" stroke-width="4.5" stroke-linejoin="round"/>` +
  `<path d="M22 46 L50 30 L78 46 Q50 58 22 46 Z" fill="#C97B4A" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>` +
  `<path d="M22 58 Q50 70 78 58 V64 Q50 76 22 64 Z" fill="#F7A8C0"/>` +
  `<circle cx="50" cy="26" r="7" fill="#F25C54" stroke="${O}" stroke-width="3"/>`;

export const morango = strawberry;
export const biscoito = cookie;

/** Desenho de uma coisa do balcão (sempre "no ponto"), do tamanho do botão. */
export function itemArt(item: Item): string {
  switch (item) {
    case 'hamburguer': return hamburguer(1);
    case 'almoco': return almoco(1);
    case 'salada': return salada;
    case 'pizza': return pizza(1);
    case 'nuggets': return nuggets(1);
    case 'batata': return batata(1);
    case 'suco': return suco(1);
    case 'leite': return leite(1);
    case 'sorvete': return sorvete;
    case 'bolo': return bolo;
    case 'biscoito': return biscoito;
    case 'morango': return morango;
  }
}

/** A mesma coisa enquanto esquenta ou enche: `t` 0 = começando, 1 = no ponto, 2 = passou. */
export function cookingArt(item: Item, t: number): string {
  switch (item) {
    case 'hamburguer': return hamburguer(t);
    case 'almoco': return almoco(t);
    case 'pizza': return pizza(t);
    case 'nuggets': return nuggets(t);
    case 'batata': return batata(t);
    case 'suco': return suco(t);
    case 'leite': return leite(t);
    default: return itemArt(item);
  }
}

/** Nome de cada coisa (para leitores de tela e para o rótulo dos botões). */
export const ITEM_NAME: Record<Item, string> = {
  hamburguer: 'Lanche',
  almoco: 'Prato feito',
  salada: 'Salada',
  pizza: 'Pizza',
  nuggets: 'Nuggets',
  batata: 'Batata frita',
  suco: 'Suco',
  leite: 'Leite',
  sorvete: 'Sorvete',
  bolo: 'Bolo',
  biscoito: 'Biscoito',
  morango: 'Morango',
};

/** A chapa quente (fundo do lugar de esquentar). */
export const chapa = `<rect x="6" y="30" width="88" height="44" rx="10" fill="#8C97A8" stroke="${O}" stroke-width="5"/><rect x="12" y="36" width="76" height="32" rx="6" fill="#5F6B7C"/><path d="M20 80 H80" stroke="${O}" stroke-width="6" stroke-linecap="round"/>`;

/** A torneira do suco/leite. */
export const torneira = `<rect x="20" y="10" width="60" height="18" rx="8" fill="#8C97A8" stroke="${O}" stroke-width="5"/><rect x="44" y="26" width="12" height="16" fill="#8C97A8" stroke="${O}" stroke-width="4"/><rect x="14" y="78" width="72" height="12" rx="6" fill="#8C97A8" stroke="${O}" stroke-width="5"/>`;

/** Fumacinha de quem queimou. */
export const fumaca = `<path d="M40 80 q-10 -14 2 -24 q10 -8 2 -20 M60 80 q10 -16 -2 -26 q-8 -8 0 -18" fill="none" stroke="#9AA9C7" stroke-width="7" stroke-linecap="round" opacity=".8"/>`;

/** Pedido entregue: é o "ponto" da Cozinha (vale um no placar). */
export const prato =
  `<ellipse cx="50" cy="80" rx="44" ry="15" fill="#fff" stroke="${O}" stroke-width="5"/><ellipse cx="50" cy="78" rx="28" ry="7" fill="#EAF6FF"/>` +
  `<g transform="translate(18 -2) scale(.64)">${hamburguer(1)}</g>`;

/** O ✓ verde que aparece quando o pedido fecha. */
export const certo = `<circle cx="50" cy="50" r="42" fill="#4CC163" stroke="${O}" stroke-width="5"/><path d="M28 52 L44 68 L74 32" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`;
