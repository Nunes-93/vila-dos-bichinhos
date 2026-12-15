// Tipos do motor de regras. Nada aqui depende de DOM: tudo é serializável (JSON)
// para poder salvar a partida e testar as regras isoladamente.

export type Die = 1 | 2 | 3 | 4 | 5 | 6;
export type DicePair = [Die, Die];

export type SquareKind =
  | 'start' // partida: quem passa ganha moedinhas
  | 'place' // lugar comprável
  | 'goodCard' // baú: carta boa
  | 'badCard' // nuvem engraçada: carta ruim
  | 'jump' // trampolim: pula casas pra frente
  | 'gift' // presente: escolhe um amigo pra ganhar moedinha
  | 'dance'; // dança: todo mundo dança e quem caiu ganha moedinha

export interface SquareDef {
  kind: SquareKind;
  /** Nome falado na narração ("Sorveteria"). */
  name: string;
  /** Artigo para a narração: "a Sorveteria", "o Circo". */
  artigo: 'o' | 'a';
  /** Chave da ilustração em src/art. */
  art: string;
  /** Preço em moedinhas (só para 'place'). */
  cost?: number;
  /** Quantas casas anda (só para 'jump'). */
  steps?: number;
}

export type CardEffect =
  | { type: 'coins'; amount: number } // ganha (+) ou perde (-) moedinhas
  | { type: 'move'; steps: number } // anda (+) ou volta (-) casas
  | { type: 'goToStart' } // vai andando até a partida
  | { type: 'everyoneGains'; amount: number } // todo mundo ganha do cofrinho
  | { type: 'fromEach'; amount: number } // cada amigo dá (o cofrinho cobre quem não tem)
  | { type: 'giveNext'; amount: number }; // dá para o próximo amigo (se não tiver, escapa)

export interface CardDef {
  id: string;
  deck: 'good' | 'bad';
  /** Frase curta, lida em voz alta. */
  text: string;
  /** Chave da ilustração em src/art/cards.ts. */
  art: string;
  effect: CardEffect;
}

export interface Rules {
  board: SquareDef[];
  cards: CardDef[];
}

export interface GameConfig {
  /**
   * 'laps': quem completa as voltas "chega" (para na partida e espera); termina quando todos chegam.
   * 'time': sem limite de voltas; quando o tempo acaba, fecha a rodada e termina.
   * 'broke': sem limite de voltas; vence quem sobrar.
   * Em TODOS os modos o aluguel é o preço do lugar + `rentExtra` (ex.: comprou por 3, cobra 7 com o padrão + 4).
   * Quem não tem moedas para o aluguel vende/entrega lugares; sem como pagar, sai do jogo.
   */
  endMode: 'laps' | 'time' | 'broke';
  /** Voltas para terminar (modo 'laps'). */
  laps: number;
  /** Minutos para terminar (modo 'time'). */
  minutes: number;
  startCoins: number;
  passStartBonus: number;
  /** Aluguel = preço do lugar + este valor (padrão 2). */
  rentExtra: number;
  /** Dados iguais: comemora e joga de novo (de novo a cada dupla, sem limite). */
  doublesRollAgain: boolean;
}

export const DEFAULT_CONFIG: GameConfig = {
  endMode: 'broke',
  laps: 3,
  minutes: 12,
  startCoins: 5,
  passStartBonus: 2,
  rentExtra: 4,
  doublesRollAgain: true,
};

export interface PlayerSetup {
  id: string;
  /** Nome opcional digitado pelo adulto; vazio = usa o nome do personagem. */
  name: string;
  characterId: string;
  /** Cor do jogador (paleta); vazio = cor natural do bichinho. */
  colorId?: string;
  /** Jogador controlado pelo computador (modo "contra o computador"). */
  bot?: boolean;
}

export interface PlayerState extends PlayerSetup {
  position: number;
  /** Casas andadas no total (líquido). Define as voltas e impede bônus repetido. */
  travelled: number;
  laps: number;
  coins: number;
  /** Completou as voltas: parou na partida e não joga mais (modo 'laps'). */
  finished?: boolean;
  /** Ficou sem moedas e sem lugares (modo 'broke'): saiu do jogo. */
  out?: boolean;
}

export type Phase =
  | { kind: 'roll' }
  | { kind: 'buy'; square: number }
  | { kind: 'gift' }
  /** Deve `amount` ao dono da casa e não tem moedas: vende ou entrega um lugar. */
  | { kind: 'debt'; square: number; creditor: number; amount: number }
  | { kind: 'over' };

export interface GameState {
  v: 1;
  config: GameConfig;
  players: PlayerState[];
  /** Dono de cada casa (id do jogador) ou null. */
  owners: (string | null)[];
  current: number;
  /** Quem começou a partida (sorteado). Partidas salvas antes disto começavam no primeiro. */
  starter?: number;
  phase: Phase;
  /** Monte de compra de cada baralho (ids, o topo é o fim do array). */
  piles: { good: string[]; bad: string[] };
  seed: number;
  /** O tempo acabou: a rodada termina e acaba o jogo. */
  finalRound: boolean;
  /** Tirou dupla: joga de novo ao fim desta jogada. */
  bonusRoll: boolean;
  /** Está numa jogada extra (veio de dupla). */
  usedBonus: boolean;
  turn: number;
  lastDice: DicePair | null;
}

export type Action =
  | { type: 'roll'; dice: DicePair }
  | { type: 'buy' }
  | { type: 'skip' }
  | { type: 'gift'; to: number }
  /** Vende um ou mais lugares ao banco (recebe o preço de cada um) e paga a dívida. */
  | { type: 'sell'; squares: number[] }
  /** Entrega um ou mais lugares ao dono da casa como pagamento (com troco, se passar). */
  | { type: 'timeUp' };

export type GameEvent =
  | { type: 'turnStart'; player: number }
  | { type: 'rolled'; player: number; dice: DicePair; total: number; double: boolean; bonus: boolean }
  | { type: 'step'; player: number; to: number; count: number; dir: 1 | -1 }
  | { type: 'passStart'; player: number; amount: number; lap: number }
  | { type: 'blockedAtStart'; player: number }
  | { type: 'landed'; player: number; square: number }
  | { type: 'offerBuy'; player: number; square: number; cost: number }
  | { type: 'cantAfford'; player: number; square: number; cost: number }
  | { type: 'bought'; player: number; square: number; cost: number }
  | { type: 'declined'; player: number; square: number }
  | { type: 'ownPlace'; player: number; square: number }
  | { type: 'rent'; from: number; to: number; square: number; paid: number; fromBank: number }
  | { type: 'card'; player: number; cardId: string }
  | { type: 'coins'; player: number; delta: number }
  | { type: 'escaped'; player: number }
  | { type: 'transfer'; from: number; to: number; paid: number; fromBank: number }
  | { type: 'jump'; player: number; steps: number }
  /** Carta do foguete: o peão voa direto até a casa `to` (os passos seguintes não são animados). */
  | { type: 'rocket'; player: number; to: number }
  | { type: 'askGift'; player: number }
  | { type: 'gift'; from: number; to: number; amount: number }
  | { type: 'dance'; player: number; amount: number }
  | { type: 'rollAgain'; player: number }
  | { type: 'finalRound'; player: number; reason: 'time' }
  | { type: 'finished'; player: number; remaining: number }
  | { type: 'debt'; player: number; creditor: number; square: number; amount: number }
  | { type: 'sold'; player: number; square: number; value: number }
  /** O dono devolveu troco porque os lugares entregues valiam mais que a dívida. */
  /** O dono não tinha troco: os lugares foram vendidos ao banco no lugar da entrega. */
  | { type: 'bankrupt'; player: number; creditor: number; coins: number; remaining: number; freed: number[] }
  /** Saiu da partida (rede): perde tudo, os lugares voltam para a cidade. */
  | { type: 'left'; player: number; remaining: number; freed: number[] }
  | { type: 'gameOver'; scores: number[]; winners: number[] };

export interface StepResult {
  state: GameState;
  events: GameEvent[];
}
