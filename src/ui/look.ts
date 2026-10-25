// Aparência de um jogador: bichinho + cor escolhida (bandeira, dados, peão, desenho).

import { characterInColor, type CharacterDef } from '../data/characters';
import { paintCharacter } from '../art/palette';

export interface Look extends CharacterDef {
  /** Desenho do bichinho já pintado na cor do jogador. */
  art: string;
}

export function look(p: { characterId: string; colorId?: string }): Look {
  const ch = characterInColor(p.characterId, p.colorId);
  return { ...ch, art: paintCharacter(ch.id, ch.colorId) };
}
