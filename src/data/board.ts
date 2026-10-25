// Tabuleiro: 28 casas em circuito, começando no canto de cima à esquerda e
// andando no sentido horário. Edite à vontade: nomes são falados na narração,
// "art" aponta para a ilustração em src/art/places.ts.
//
// Layout na tela: 10 colunas x 6 linhas (só a borda).
//   0..9   linha de cima, da esquerda pra direita
//   10..13 coluna da direita, de cima pra baixo
//   14..23 linha de baixo, da direita pra esquerda
//   24..27 coluna da esquerda, de baixo pra cima

import type { SquareDef } from '../engine/types';

// Preços fixos e misturados pelo tabuleiro (cinco de 3, seis de 4, cinco de 5; nunca dois iguais
// em seguida), para não ficar tudo barato de um lado e caro do outro.
export const BOARD: SquareDef[] = [
  { kind: 'start', name: 'Partida', artigo: 'a', art: 'start' },
  { kind: 'place', name: 'Padaria', artigo: 'a', art: 'padaria', cost: 3 },
  { kind: 'place', name: 'Sorveteria', artigo: 'a', art: 'sorveteria', cost: 4 },
  { kind: 'goodCard', name: 'Baú', artigo: 'o', art: 'goodCard' },
  { kind: 'place', name: 'Parquinho', artigo: 'o', art: 'parquinho', cost: 5 },
  { kind: 'place', name: 'Pipoqueiro', artigo: 'o', art: 'pipoqueiro', cost: 3 },
  { kind: 'badCard', name: 'Nuvem', artigo: 'a', art: 'badCard' },
  { kind: 'place', name: 'Floricultura', artigo: 'a', art: 'floricultura', cost: 4 },
  { kind: 'place', name: 'Pet Shop', artigo: 'o', art: 'petshop', cost: 5 },
  { kind: 'jump', name: 'Trampolim', artigo: 'o', art: 'jump', steps: 2 },
  { kind: 'place', name: 'Pizzaria', artigo: 'a', art: 'pizzaria', cost: 3 },
  { kind: 'goodCard', name: 'Baú', artigo: 'o', art: 'goodCard' },
  { kind: 'place', name: 'Aquário', artigo: 'o', art: 'aquario', cost: 4 },
  { kind: 'place', name: 'Piscina', artigo: 'a', art: 'piscina', cost: 5 },
  { kind: 'dance', name: 'Dança', artigo: 'a', art: 'dance' },
  { kind: 'place', name: 'Carrossel', artigo: 'o', art: 'carrossel', cost: 4 },
  { kind: 'badCard', name: 'Nuvem', artigo: 'a', art: 'badCard' },
  { kind: 'place', name: 'Fazendinha', artigo: 'a', art: 'fazendinha', cost: 3 },
  { kind: 'goodCard', name: 'Baú', artigo: 'o', art: 'goodCard' },
  { kind: 'place', name: 'Loja de Brinquedos', artigo: 'a', art: 'brinquedos', cost: 5 },
  { kind: 'place', name: 'Confeitaria', artigo: 'a', art: 'confeitaria', cost: 3 },
  { kind: 'goodCard', name: 'Baú', artigo: 'o', art: 'goodCard' },
  { kind: 'place', name: 'Circo', artigo: 'o', art: 'circo', cost: 4 },
  { kind: 'gift', name: 'Presente', artigo: 'o', art: 'gift' },
  { kind: 'place', name: 'Zoológico', artigo: 'o', art: 'zoologico', cost: 5 },
  { kind: 'badCard', name: 'Nuvem', artigo: 'a', art: 'badCard' },
  { kind: 'place', name: 'Roda-Gigante', artigo: 'a', art: 'rodagigante', cost: 4 },
  { kind: 'goodCard', name: 'Baú', artigo: 'o', art: 'goodCard' },
];

export const BOARD_COLS = 10;
export const BOARD_ROWS = 6;

/** Coluna/linha de cada casa no grid 10x6. */
export function cellOf(index: number): { col: number; row: number } {
  const c = BOARD_COLS;
  const r = BOARD_ROWS;
  if (index < c) return { col: index, row: 0 };
  if (index < c + (r - 2)) return { col: c - 1, row: index - c + 1 };
  if (index < 2 * c + (r - 2)) return { col: c - 1 - (index - c - (r - 2)), row: r - 1 };
  return { col: 0, row: r - 2 - (index - 2 * c - (r - 2)) };
}
