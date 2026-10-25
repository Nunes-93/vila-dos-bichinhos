// Coleção de jogos da Vila dos Bichinhos: a tela inicial mostra um cartão grande por jogo.
// O tabuleiro (Vila das Moedinhas) é o jogo original; os outros ensinam a contar, cores, números e atenção.

import { coin } from '../art/icons';
import { PLAYER_COLORS } from '../art/palette';
import { look } from '../ui/look';
import { pipsSvg } from './pips';

export { DIFFICULTIES, difficultyInfo, type Difficulty, type DifficultyInfo, type GameId } from './ids';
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

/** Festival dos Números: balões com 1, 2 e 3 e confete. */
function festivalArt(): string {
  const balloon = (x: number, y: number, colorId: string, n: number) => {
    const c = color(colorId);
    return `<path d="M${x} ${y + 17} q-3 12 2 22" fill="none" stroke="${O}" stroke-width="2"/><ellipse cx="${x}" cy="${y}" rx="15" ry="17" fill="${c.main}" stroke="${O}" stroke-width="3.5"/><path d="M${x - 3} ${y + 17} l3 4 l3 -4 z" fill="${c.dark}"/>${num(n, x, y + 7, 20)}`;
  };
  const dots = [[12, 14, '#F25C54'], [86, 20, '#4D96FF'], [20, 70, '#FFD23F'], [80, 66, '#9B5DE5'], [50, 8, '#4CC163']]
    .map(([x, y, f]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="${f}"/>`)
    .join('');
  return dots + balloon(28, 36, 'vermelho', 1) + balloon(72, 32, 'azul', 3) + balloon(50, 52, 'amarelo', 2) + bicho('porquinho', 30, 66, 0.34);
}

/** Memória da Vila: cartas viradas para baixo; duas viradas mostram a mesma quantidade. */
function memoryArt(): string {
  const back = (x: number, y: number) =>
    `<rect x="${x}" y="${y}" width="38" height="38" rx="7" fill="#C6B0EE" stroke="${O}" stroke-width="3.5"/><circle cx="${x + 19}" cy="${y + 19}" r="9" fill="#EEE6FB"/>`;
  const front = (x: number, y: number, inner: string) =>
    `<rect x="${x}" y="${y}" width="38" height="38" rx="7" fill="#fff" stroke="${O}" stroke-width="3.5"/>${inner}`;
  return (
    front(8, 9, pipsSvg(3, look({ characterId: 'sapo' }).art, 9, 10, 36)) +
    back(54, 9) +
    back(8, 53) +
    front(54, 53, num(3, 73, 84, 34, color('verde').dark))
  );
}

export const GAMES: GameInfo[] = [
  { id: 'vila', name: 'Vila das Moedinhas', color: '#4CC163', art: boardArt, ready: true },
  { id: 'baralho', name: 'Bicho Baralho', color: '#4D96FF', art: cardsArt, ready: true },
  { id: 'festival', name: 'Festival dos Números', color: '#FF9F1C', art: festivalArt, ready: false },
  { id: 'memoria', name: 'Memória da Vila', color: '#9B5DE5', art: memoryArt, ready: false },
];

/** Desenho do nível: bolinhas tipo dado (com o número), ou o olho (sem número). */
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
