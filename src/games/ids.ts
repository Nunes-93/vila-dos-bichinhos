// Ids dos jogos e dificuldades (sem desenhos: os motores e a rede usam só isto).

export type GameId = 'vila' | 'baralho' | 'memoria' | 'cozinha' | 'domino';

/** Vale para todos da sala: muda o tamanho do baralho, do tabuleiro, do pedido e da ajuda. */
export type Difficulty = 'passos' | 'contador' | 'olho';

export interface DifficultyInfo {
  id: Difficulty;
  name: string;
  /** Maior quantidade que aparece (1 até este número). */
  max: number;
}

export const DIFFICULTIES: DifficultyInfo[] = [
  { id: 'passos', name: 'Primeiros passos', max: 5 },
  { id: 'contador', name: 'Contador', max: 9 },
  { id: 'olho', name: 'Olho vivo', max: 9 },
];

export function difficultyInfo(id: Difficulty | undefined): DifficultyInfo {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[0];
}
