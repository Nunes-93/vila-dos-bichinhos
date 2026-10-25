// Cores dos jogadores e repintura dos personagens.
// Qualquer bichinho pode jogar com qualquer cor: o desenho é o mesmo e trocam só a
// cor principal, o tom escuro e o tom claro. A cor é o que diferencia os jogadores
// (bandeirinha, dados, peão), por isso duas crianças não podem ter a mesma cor.

import { characterArt } from './characters';

export interface PlayerColor {
  id: string;
  name: string;
  main: string;
  dark: string;
  light: string;
  /** Cor das bolinhas do dado nessa cor. */
  dot: string;
}

// Tons pastel (suaves), bem diferentes entre si. As bolinhas do dado usam o tom escuro.
export const PLAYER_COLORS: PlayerColor[] = [
  { id: 'vermelho', name: 'Morango', main: '#F28E8E', dark: '#B5525A', light: '#FDE0E0', dot: '#8E3A42' },
  { id: 'laranja', name: 'Pêssego', main: '#F8BB86', dark: '#C07A3E', light: '#FDE7D3', dot: '#8F5523' },
  { id: 'amarelo', name: 'Baunilha', main: '#F6DD84', dark: '#BC9B33', light: '#FCF3CF', dot: '#7D6418' },
  { id: 'verde', name: 'Menta', main: '#A3D9A0', dark: '#5A9A5E', light: '#E0F4DE', dot: '#3C6E40' },
  { id: 'turquesa', name: 'Água', main: '#97D7D0', dark: '#4C9A92', light: '#DCF2EF', dot: '#2F6E68' },
  { id: 'azul', name: 'Céu', main: '#A2C4F1', dark: '#5781BE', light: '#DEEAFB', dot: '#365C94' },
  { id: 'roxo', name: 'Lavanda', main: '#C6B0EE', dark: '#8669BE', light: '#EEE6FB', dot: '#5E4594' },
  { id: 'rosa', name: 'Chiclete', main: '#F6B3D6', dark: '#C46E9C', light: '#FDE4F0', dot: '#924A72' },
  { id: 'marrom', name: 'Chocolate', main: '#C69C7E', dark: '#875F44', light: '#EEDFD3', dot: '#5E3F2B' },
  { id: 'cinza', name: 'Nuvem', main: '#BAC2D0', dark: '#7A8497', light: '#EAEDF2', dot: '#525C6E' },
  { id: 'caramelo', name: 'Areia', main: '#E2C79D', dark: '#A6875C', light: '#F6ECDC', dot: '#6F5737' },
  { id: 'branco', name: 'Leite', main: '#F6F3EC', dark: '#BDB5A6', light: '#FFFFFF', dot: '#6E6658' },
  { id: 'preto', name: 'Preto', main: '#77717F', dark: '#4B4652', light: '#DEDAE2', dot: '#FFFFFF' },
];

/** Cores que fazem sentido para cada bichinho (a primeira é a natural). */
export const ANIMAL_COLORS: Record<string, string[]> = {
  leao: ['amarelo', 'caramelo', 'laranja', 'branco'],
  raposa: ['laranja', 'vermelho', 'branco', 'cinza'],
  passarinho: ['vermelho', 'azul', 'amarelo', 'verde', 'turquesa', 'laranja', 'rosa', 'roxo'],
  sapo: ['verde', 'turquesa', 'azul', 'amarelo', 'vermelho'],
  dino: ['verde', 'turquesa', 'azul', 'roxo', 'laranja', 'amarelo'],
  pinguim: ['preto', 'azul', 'cinza'],
  elefante: ['cinza', 'branco', 'azul'],
  porquinho: ['rosa', 'marrom', 'preto'],
  coelho: ['branco', 'cinza', 'marrom', 'caramelo', 'preto'],
  gato: ['cinza', 'preto', 'branco', 'laranja', 'caramelo', 'marrom'],
  cachorro: ['caramelo', 'marrom', 'branco', 'preto', 'cinza', 'amarelo'],
  urso: ['marrom', 'branco', 'preto', 'caramelo'],
};

export function allowedColors(characterId: string): string[] {
  return ANIMAL_COLORS[characterId] ?? PLAYER_COLORS.map((c) => c.id);
}

export function colorById(id: string | undefined): PlayerColor {
  return PLAYER_COLORS.find((c) => c.id === id) ?? PLAYER_COLORS[0];
}

type Role = 'main' | 'dark' | 'light';

/** Em cada desenho, quais cores são "a cor do bicho" (e com qual papel). */
export const COLOR_ROLES: Record<string, Record<string, Role>> = {
  leao: { '#FFC93C': 'main', '#E08A1E': 'dark', '#FFE7A6': 'light' },
  raposa: { '#FF8C1A': 'main', '#C25E00': 'dark' },
  passarinho: { '#E5383B': 'main', '#A31D20': 'dark', '#FFD8CC': 'light' },
  sapo: { '#45B649': 'main', '#C3F09A': 'light' },
  dino: { '#1FB5A8': 'main', '#C8F4EE': 'light', '#8EE4D9': 'light' },
  pinguim: { '#2D7FF9': 'main' },
  elefante: { '#9B5DE5': 'main', '#6633A8': 'dark', '#F1E8FD': 'light', '#C7A6F2': 'light' },
  porquinho: { '#FF6FAE': 'main', '#C93C7B': 'dark', '#FFB3D3': 'light', '#FFA6CC': 'light', '#F7B2D6': 'light' },
  coelho: { '#F4F1EA': 'main', '#B9B2A5': 'dark', '#FFFFFF': 'light' },
  gato: { '#8E9AAF': 'main', '#5C677D': 'dark', '#E3E8F0': 'light' },
  cachorro: { '#D9A066': 'main', '#9C6B3A': 'dark', '#F6E1C6': 'light' },
  urso: { '#A0673F': 'main', '#6B4226': 'dark', '#F0D9C0': 'light' },
};

const cache = new Map<string, string>();

/** Desenho do bichinho pintado na cor pedida (sem cor = cor natural). */
export function paintCharacter(characterId: string, colorId?: string): string {
  const base = characterArt[characterId] ?? '';
  const roles = COLOR_ROLES[characterId];
  if (!colorId || !roles) return base;
  const key = `${characterId}:${colorId}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = colorById(colorId);
  // Uma passada só: uma cor já trocada nunca é trocada de novo.
  const map = new Map(Object.entries(roles).map(([hex, role]) => [hex.toUpperCase(), c[role]]));
  const pattern = new RegExp([...map.keys()].join('|'), 'gi');
  const out = base.replace(pattern, (m) => map.get(m.toUpperCase()) ?? m);
  cache.set(key, out);
  return out;
}
