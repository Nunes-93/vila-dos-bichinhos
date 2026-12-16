// Desenho das peças do Dominó da Vila (SVG em código).
// Cada número tem a sua cor e as bolinhas ficam arrumadas como num dado — a criança casa as
// pontas pela cor e pelo desenho, sem precisar contar. Peça de dominó de verdade só tem
// bolinha; o algarismo escrito no cantinho é a ajuda do nível "Primeiros passos".

import { PLAYER_COLORS } from '../../../art/palette';
import { PIPS } from '../../pips';

const O = '#4A3428';
const cor = (id: string) => PLAYER_COLORS.find((c) => c.id === id)!;

/** Uma cor por número, bem diferentes entre si (o 0 é a metade vazia). */
const NUM_COLOR = ['cinza', 'vermelho', 'laranja', 'verde', 'turquesa', 'azul', 'roxo'];
export const numColor = (n: number) => cor(NUM_COLOR[Math.max(0, Math.min(NUM_COLOR.length - 1, n))]);

const digit = (n: number, x: number, y: number, size: number, fill: string) =>
  `<text x="${x}" y="${y}" font-family="'Baloo 2', 'Segoe UI Rounded', sans-serif" font-weight="800" font-size="${size}" fill="${fill}" text-anchor="middle">${n}</text>`;

/**
 * As bolinhas arrumadas como num dado, do tamanho de bolinha de dominó de verdade (nem o 1
 * vira um ponto gigante). A caixa delas é menor que a metade, para sobrar o cantinho do número.
 */
function bolinhas(n: number, x: number, y: number, lado: number, cor: string, girado: boolean): string {
  const caixa = lado * 0.6;
  const ox = x + lado * 0.2;
  const oy = y + lado * 0.2;
  const r = caixa * 0.155;
  return (PIPS[n] ?? [])
    // Deitar a peça gira as bolinhas junto, como acontece quando se vira uma peça na mão:
    // o 6 em pé são duas colunas de três, e deitado são duas fileiras de três.
    .map(([px, py]) => (girado ? [1 - py, px] : [px, py]))
    .map(([px, py]) => `<circle cx="${(ox + px * caixa).toFixed(1)}" cy="${(oy + py * caixa).toFixed(1)}" r="${r.toFixed(1)}" fill="${cor}" stroke="${O}" stroke-width="${(r * 0.3).toFixed(2)}"/>`)
    .join('');
}

/** As bolinhas de uma metade, no quadrado (x, y, lado). Com `numero`, o algarismo no canto. */
function metade(n: number, x: number, y: number, lado: number, numero: boolean, girado: boolean): string {
  const c = numColor(n);
  const fundo = `<rect x="${x + lado * 0.06}" y="${y + lado * 0.06}" width="${lado * 0.88}" height="${lado * 0.88}" rx="${lado * 0.14}" fill="${c.light}" stroke="${c.main}" stroke-width="${lado * 0.05}"/>`;
  const marca = numero ? digit(n, x + lado * 0.17, y + lado * 0.26, lado * 0.21, c.dark) : '';
  // Metade vazia: vazia mesmo. No dominó de verdade o branco é só branco.
  if (n === 0) return `${fundo}${marca}`;
  return `${fundo}${bolinhas(n, x, y, lado, c.dot, girado)}${marca}`;
}

/**
 * Uma peça. `deitada` = viewBox 200×100 com `a` à esquerda (é assim que ela fica na mesa);
 * em pé = viewBox 100×200 com `a` em cima (é assim que ela fica na mão e no carretão).
 */
export function tileArt(a: number, b: number, deitada: boolean, numero = false): string {
  const [w, hgt] = deitada ? [200, 100] : [100, 200];
  const corpo = `<rect x="3" y="3" width="${w - 6}" height="${hgt - 6}" rx="12" fill="#FFFDF6" stroke="${O}" stroke-width="5"/>`;
  const risco = deitada
    ? `<line x1="100" y1="12" x2="100" y2="88" stroke="${O}" stroke-width="5" stroke-linecap="round"/>`
    : `<line x1="12" y1="100" x2="88" y2="100" stroke="${O}" stroke-width="5" stroke-linecap="round"/>`;
  const lado = 86;
  const um = metade(a, 7, 7, lado, numero, deitada);
  const dois = deitada ? metade(b, 107, 7, lado, numero, true) : metade(b, 7, 107, lado, numero, false);
  return `${corpo}${um}${dois}${risco}`;
}

/** Costas da peça: só a madeirinha lisa, virada para baixo — não é carta de baralho. */
export function tileBack(): string {
  return `<rect x="3" y="3" width="94" height="194" rx="12" fill="#C69C7E" stroke="${O}" stroke-width="5"/><rect x="12" y="12" width="76" height="176" rx="8" fill="#D8B392" stroke="#A6875C" stroke-width="3"/>`;
}

export function tileSvg(inner: string, deitada: boolean): string {
  const box = deitada ? '0 0 200 100' : '0 0 100 200';
  return `<svg viewBox="${box}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
}

/** Nome da peça para leitores de tela (adultos). */
export const tileLabel = (a: number, b: number): string => `Peça ${a} e ${b}`;

/** Cartão do jogo na tela inicial: três peças soltas na mesa verde. */
export function dominoArt(): string {
  const peca = (x: number, y: number, rot: number, a: number, b: number) =>
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(.3)">${tileArt(a, b, true)}</g>`;
  return (
    `<rect x="4" y="4" width="92" height="92" rx="12" fill="#5FB3A1" stroke="${O}" stroke-width="4"/>` +
    peca(8, 18, -8, 5, 3) +
    peca(14, 48, 6, 3, 6) +
    `<g transform="translate(70 24) rotate(10) scale(.3)">${tileArt(2, 2, false)}</g>`
  );
}
