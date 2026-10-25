// Ponto único para buscar arte por chave (com reserva se faltar alguma).

import { characterArt } from './characters';
import { placeArt, squareArt } from './places';
import { cardArt } from './cards';

const MISSING = `<circle cx="50" cy="50" r="38" fill="#FFF3D6" stroke="#4A3428" stroke-width="4" stroke-dasharray="8 6"/>`;

export function squareArtFor(key: string): string {
  return placeArt[key] ?? squareArt[key] ?? MISSING;
}

export function cardArtFor(key: string): string {
  return cardArt[key] ?? MISSING;
}

export function characterArtFor(id: string): string {
  return characterArt[id] ?? MISSING;
}
