// Coleção de jogos da Vila dos Bichinhos: a tela inicial mostra um cartão grande por jogo.
// O tabuleiro (Vila das Moedinhas) é o jogo original; os outros ensinam a contar, cores, números e atenção.

import { squareArtFor } from '../art';
import { coin } from '../art/icons';
import { PLAYER_COLORS } from '../art/palette';
import { look } from '../ui/look';
import { ORDER_SIZE } from './cozinha/engine/types';
import { chapa, hamburguer, itemArt, suco } from './cozinha/ui/art';
import { dominoArt, tileArt } from './domino/ui/art';
import { PAIRS } from './memoria/engine/types';
import { pipsSvg } from './pips';

export { DIFFICULTIES, difficultyInfo, type Difficulty, type DifficultyInfo, type GameId } from './ids';
import { DIFFICULTIES, difficultyInfo } from './ids';
import type { Difficulty, GameId } from './ids';

export interface GameInfo {
  id: GameId;
  name: string;
  /** Cor do cartão na tela inicial. */
  color: string;
  /** Desenho do cartão (SVG 100×100). */
  art: () => string;
  /** Já dá para jogar (os outros aparecem como "em breve"). */
  ready: boolean;
}

const O = '#4A3428';
const color = (id: string) => PLAYER_COLORS.find((c) => c.id === id)!;
const bicho = (characterId: string, x: number, y: number, s: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${look({ characterId }).art}</g>`;
const num = (n: number | string, x: number, y: number, size: number, fill = O) =>
  `<text x="${x}" y="${y}" font-family="'Baloo 2', 'Segoe UI Rounded', sans-serif" font-weight="800" font-size="${size}" fill="${fill}" text-anchor="middle">${n}</text>`;

/** Tabuleiro: as casas em volta, o leãozinho e uma moedinha. */
function boardArt(): string {
  const cells: string[] = [];
  const cell = (x: number, y: number, fill: string) => `<rect x="${x}" y="${y}" width="15" height="15" rx="3" fill="${fill}" stroke="${O}" stroke-width="2.5"/>`;
  const fills = ['#FFF6DA', '#FFE58A', '#FFF6DA', '#DDEBFF', '#FFF6DA'];
  for (let i = 0; i < 5; i++) {
    cells.push(cell(9 + i * 17, 9, fills[i]), cell(9 + i * 17, 76, fills[(i + 2) % 5]));
  }
  for (let i = 1; i < 4; i++) cells.push(cell(9, 9 + i * 16.75, fills[(i + 1) % 5]), cell(77, 9 + i * 16.75, fills[(i + 3) % 5]));
  return `<rect x="4" y="4" width="92" height="92" rx="12" fill="#8FD16A" stroke="${O}" stroke-width="4"/>${cells.join('')}${bicho('leao', 28, 25, 0.44)}<g transform="translate(56 52) scale(.2)">${coin}</g>`;
}

/** Bicho Baralho: duas cartas em leque, com bichinhos arrumados como no dado e o número no canto. */
function cardsArt(): string {
  const card = (dx: number, rot: number, colorId: string, n: number, characterId: string) => {
    const c = color(colorId);
    return `<g transform="translate(${dx} 0) rotate(${rot} 50 60)"><rect x="27" y="14" width="46" height="66" rx="8" fill="#fff" stroke="${O}" stroke-width="4"/><rect x="31.5" y="18.5" width="37" height="57" rx="5" fill="${c.light}" stroke="${c.main}" stroke-width="3"/>${pipsSvg(n, look({ characterId }).art, 31, 32, 38)}${num(n, 38, 31, 12, c.dark)}</g>`;
  };
  return card(-13, -14, 'azul', 3, 'passarinho') + card(13, 12, 'verde', 4, 'sapo');
}

/** Memória da Vila: cartas viradas para baixo e um par igualzinho virado para cima. */
function memoryArt(): string {
  const back = (x: number, y: number) =>
    `<rect x="${x}" y="${y}" width="38" height="38" rx="7" fill="#C6B0EE" stroke="${O}" stroke-width="3.5"/><circle cx="${x + 19}" cy="${y + 19}" r="9" fill="#EEE6FB"/>`;
  const front = (x: number, y: number, art: string) =>
    `<rect x="${x}" y="${y}" width="38" height="38" rx="7" fill="#FDE4F0" stroke="${O}" stroke-width="3.5"/><g transform="translate(${x + 5} ${y + 5}) scale(.28)">${art}</g>`;
  const berry = squareArtFor('confeitaria');
  return front(8, 9, berry) + back(54, 9) + back(8, 53) + front(54, 53, berry);
}

/** Na Memória o "nível" é o tamanho do tabuleiro: 12, 18 ou 24 cartas. */
export const memoryCards = (d: Difficulty): number => (PAIRS[d] ?? PAIRS.passos) * 2;

/** Desenho do tamanho do tabuleiro: as cartinhas na grade daquele tamanho. */
export function memoryBoardArt(d: Difficulty): string {
  const cards = memoryCards(d);
  const cols = cards > 18 ? 8 : 6;
  const rows = Math.ceil(cards / cols);
  const gap = 2;
  const w = (96 - (cols + 1) * gap) / cols;
  const h = Math.min(w * 1.1, (96 - (rows + 1) * gap) / rows);
  const top = 50 - (rows * h + (rows - 1) * gap) / 2;
  const left = 50 - (cols * w + (cols - 1) * gap) / 2;
  return Array.from({ length: cards }, (_, i) => {
    const x = left + (i % cols) * (w + gap);
    const y = top + Math.floor(i / cols) * (h + gap);
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${(w / 4).toFixed(1)}" fill="#C6B0EE" stroke="${O}" stroke-width="2.5"/>`;
  }).join('');
}

/** Cozinha da Vila: o freguês no balcão, o lanche e o copo prontos e a chapa ao fundo. */
function kitchenArt(): string {
  return (
    `<rect x="4" y="4" width="92" height="92" rx="12" fill="#FFE1A8" stroke="${O}" stroke-width="4"/>` +
    `<g transform="translate(54 8) scale(.32)">${chapa}</g>` +
    bicho('coelho', 2, 12, 0.46) +
    `<g transform="translate(34 24) scale(.44)">${hamburguer(1)}</g>` +
    `<g transform="translate(66 30) scale(.32)">${suco(1)}</g>` +
    `<rect x="4" y="62" width="92" height="18" rx="6" fill="#E2B27A" stroke="${O}" stroke-width="4"/>` +
    `<path d="M14 70 H86" stroke="#C08E57" stroke-width="4" stroke-linecap="round"/>`
  );
}

/** Na Cozinha o "nível" é o tamanho do pedido: o balãozinho com 2, 3 ou 4 coisas. */
export function orderArt(d: Difficulty): string {
  const picks = (['hamburguer', 'batata', 'suco', 'sorvete'] as const).slice(0, ORDER_SIZE[d] ?? 2);
  const cols = picks.length === 4 ? 2 : picks.length;
  const rows = Math.ceil(picks.length / cols);
  const cw = 76 / cols;
  const ch = 54 / rows;
  const s = (Math.min(cw, ch) * 0.94) / 100;
  const art = picks
    .map((it, i) => {
      const cx = 12 + (i % cols) * cw + cw / 2;
      const cy = 16 + Math.floor(i / cols) * ch + ch / 2;
      return `<g transform="translate(${(cx - 50 * s).toFixed(1)} ${(cy - 50 * s).toFixed(1)}) scale(${s.toFixed(3)})">${itemArt(it)}</g>`;
    })
    .join('');
  return `<path d="M30 72 L24 92 L52 74Z" fill="#fff" stroke="${O}" stroke-width="4" stroke-linejoin="round"/><rect x="6" y="10" width="88" height="64" rx="16" fill="#fff" stroke="${O}" stroke-width="4.5"/>${art}`;
}

export const GAMES: GameInfo[] = [
  { id: 'vila', name: 'Vila das Moedinhas', color: '#4CC163', art: boardArt, ready: true },
  { id: 'baralho', name: 'Bicho Baralho', color: '#4D96FF', art: cardsArt, ready: true },
  { id: 'memoria', name: 'Memória da Vila', color: '#9B5DE5', art: memoryArt, ready: true },
  { id: 'cozinha', name: 'Cozinha da Vila', color: '#FF9F1C', art: kitchenArt, ready: true },
  { id: 'domino', name: 'Dominó da Vila', color: '#2EC4B6', art: dominoArt, ready: true },
];

/** No Dominó são sempre as 28 peças: o nível muda só a ajuda, e é isso que o desenho mostra. */
export function dominoLevelArt(d: Difficulty): string {
  const peca = `<g transform="translate(2 30) scale(.46)">${tileArt(6, 3, true)}</g>`;
  if (d !== 'olho') return peca;
  // "Olho vivo": nada acende, então entra o olhinho dos outros jogos.
  return `${peca}<g transform="translate(52 2) scale(.42)"><ellipse cx="50" cy="50" rx="44" ry="30" fill="#fff" stroke="#4A3428" stroke-width="8"/><circle cx="50" cy="50" r="17" fill="#4A3428"/></g>`;
}

/** Desenho do nível: bolinhas tipo dado com o número, e o olho quando não há ajuda. */
export function levelArt(d: Difficulty): string {
  const dot = '<circle cx="50" cy="50" r="40" fill="#4CC163" stroke="#4A3428" stroke-width="8"/>';
  const num = (n: number, x: number, y: number) => `<text x="${x}" y="${y}" font-family="'Baloo 2', sans-serif" font-weight="800" font-size="30" fill="#4A3428" text-anchor="middle">${n}</text>`;
  if (d === 'passos') return pipsSvg(3, dot, 8, 8, 64) + num(3, 84, 92);
  if (d === 'contador') return pipsSvg(9, dot.replace('#4CC163', '#4D96FF'), 4, 4, 72) + num(9, 86, 94);
  return `${pipsSvg(7, dot.replace('#4CC163', '#9B5DE5'), 4, 4, 64)}<g transform="translate(52 56) scale(.44)"><ellipse cx="50" cy="50" rx="44" ry="30" fill="#fff" stroke="#4A3428" stroke-width="8"/><circle cx="50" cy="50" r="17" fill="#4A3428"/></g>`;
}

export function gameInfo(id: GameId | undefined): GameInfo {
  return GAMES.find((g) => g.id === (id ?? 'vila')) ?? GAMES[0];
}

// ---------------------------------------------------------------------------
// O "nível" tem cara diferente em cada jogo: aqui ficam o título, o desenho, o nome e a
// explicação, para a sala, o assistente e a tela de mudar a regra dizerem sempre a mesma coisa.

// No Bicho Baralho o nível muda o tamanho do baralho e a ajuda. O número escrito nunca some:
// é por ele que se joga uma carta de outra cor.
const LEVEL_DESC: Record<Difficulty, string> = {
  passos: 'Cartas de 0 a 5, e o jogo acende o que dá para jogar.',
  contador: 'Cartas de 0 a 9, e o jogo acende o que dá para jogar.',
  olho: 'Cartas de 0 a 9, e você acha sozinho o que dá para jogar.',
};
const CARDS_DESC: Record<Difficulty, string> = { passos: 'Tabuleiro pequeno, para começar.', contador: 'Um pouco maior.', olho: 'Tabuleiro cheio, bem difícil.' };
const ORDER_DESC: Record<Difficulty, string> = { passos: 'Pedido curtinho e freguês paciente.', contador: 'Mais coisas no balcão.', olho: 'Pedido grande e freguês apressado.' };
// No Dominó são sempre as 28 peças, de 0 a 6, como no dominó de mesa, e as regras são as
// mesmas em todo nível. O que muda é só a ajuda — por isso aqui são DOIS níveis, não três.
const DOMINO_DESC: Record<Difficulty, string> = {
  passos: 'O jogo acende as peças que dá para jogar.',
  contador: 'O jogo acende as peças que dá para jogar.',
  olho: 'Você acha sozinho as peças que dá para jogar.',
};
const DOMINO_NOME: Partial<Record<Difficulty, string>> = { passos: 'Com ajuda' };

/**
 * Os níveis que cada jogo oferece. O Dominó tem só dois: as peças e as regras são sempre as
 * mesmas, e o que muda é a ajuda — um nível do meio seria igual a um dos outros.
 */
export function levelsOf(game: GameId | undefined): Difficulty[] {
  return game === 'domino' ? ['passos', 'olho'] : DIFFICULTIES.map((d) => d.id);
}

/** O nível que vale neste jogo: se o guardado não existe aqui, cai no primeiro. */
export function levelFor(game: GameId | undefined, d: Difficulty): Difficulty {
  const ds = levelsOf(game);
  return ds.includes(d) ? d : ds[0];
}

export function levelTitle(game: GameId | undefined): string {
  return game === 'memoria' ? 'Quantas cartas?' : game === 'cozinha' ? 'Pedidos de quantas coisas?' : 'Qual nível?';
}

export function levelIcon(game: GameId | undefined, d: Difficulty): string {
  return game === 'memoria' ? memoryBoardArt(d) : game === 'cozinha' ? orderArt(d) : game === 'domino' ? dominoLevelArt(d) : levelArt(d);
}

export function levelName(game: GameId | undefined, d: Difficulty): string {
  if (game === 'memoria') return `${memoryCards(d)} cartas`;
  if (game === 'cozinha') return `${ORDER_SIZE[d] ?? 2} coisas`;
  return (game === 'domino' ? DOMINO_NOME[d] : undefined) ?? difficultyInfo(d).name;
}

export function levelDesc(game: GameId | undefined, d: Difficulty): string {
  return (game === 'memoria' ? CARDS_DESC : game === 'cozinha' ? ORDER_DESC : game === 'domino' ? DOMINO_DESC : LEVEL_DESC)[d];
}
