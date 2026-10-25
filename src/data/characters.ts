// Personagens originais. Cada bichinho tem uma cor natural, mas pode jogar com
// qualquer cor da paleta (src/art/palette.ts): duas crianças podem ser o mesmo
// bichinho, desde que com cores diferentes.
// "artigo" serve para a narração: "Vez do Leãozinho" / "Vez da Raposinha".

import { colorById } from '../art/palette';

export interface CharacterDef {
  id: string;
  name: string;
  artigo: 'o' | 'a';
  /** Cor natural (id da paleta). */
  colorId: string;
  /** Cor do jogador: bandeirinha, dados e peão. */
  color: string;
  /** Tom escuro da mesma cor, para contornos e sombras. */
  dark: string;
  /** Cor das bolinhas do dado. */
  dot: string;
}

const BASE: { id: string; name: string; artigo: 'o' | 'a'; colorId: string }[] = [
  { id: 'leao', name: 'Leãozinho', artigo: 'o', colorId: 'amarelo' },
  { id: 'raposa', name: 'Raposinha', artigo: 'a', colorId: 'laranja' },
  { id: 'passarinho', name: 'Passarinho', artigo: 'o', colorId: 'vermelho' },
  { id: 'sapo', name: 'Sapinho', artigo: 'o', colorId: 'verde' },
  { id: 'dino', name: 'Dininho', artigo: 'o', colorId: 'turquesa' },
  { id: 'pinguim', name: 'Pinguim', artigo: 'o', colorId: 'preto' },
  { id: 'elefante', name: 'Elefantinho', artigo: 'o', colorId: 'cinza' },
  { id: 'porquinho', name: 'Porquinho', artigo: 'o', colorId: 'rosa' },
  { id: 'coelho', name: 'Coelhinho', artigo: 'o', colorId: 'branco' },
  { id: 'gato', name: 'Gatinho', artigo: 'o', colorId: 'cinza' },
  { id: 'cachorro', name: 'Cachorrinho', artigo: 'o', colorId: 'caramelo' },
  { id: 'urso', name: 'Ursinho', artigo: 'o', colorId: 'marrom' },
];

function withColor(c: (typeof BASE)[number], colorId = c.colorId): CharacterDef {
  const col = colorById(colorId);
  return { ...c, colorId, color: col.main, dark: col.dark, dot: col.dot };
}

export const CHARACTERS: CharacterDef[] = BASE.map((c) => withColor(c));

export function characterById(id: string): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

/** O personagem pintado na cor escolhida pelo jogador (sem cor = cor natural). */
export function characterInColor(id: string, colorId?: string): CharacterDef {
  const base = BASE.find((c) => c.id === id) ?? BASE[0];
  return withColor(base, colorId || base.colorId);
}
