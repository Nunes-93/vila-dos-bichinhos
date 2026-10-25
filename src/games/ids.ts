// Ids dos jogos e dificuldades (sem desenhos: os motores e a rede usam só isto).

export type GameId = 'vila' | 'baralho' | 'festival' | 'memoria';

/** Vale para todos da sala. "Olho vivo" esconde o número escrito: só contando os desenhos. */
export type Difficulty = 'passos' | 'contador' | 'olho';

export interface DifficultyInfo {
  id: Difficulty;
  name: string;
  /** Maior quantidade que aparece (1 até este número). */
  max: number;
  /** Mostra o número escrito ao lado dos desenhos. */
  numbers: boolean;
}

export const DIFFICULTIES: DifficultyInfo[] = [
  { id: 'passos', name: 'Primeiros passos', max: 5, numbers: true },
  { id: 'contador', name: 'Contador', max: 9, numbers: true },
  { id: 'olho', name: 'Olho vivo', max: 9, numbers: false },
];

export function difficultyInfo(id: Difficulty | undefined): DifficultyInfo {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[0];
}
