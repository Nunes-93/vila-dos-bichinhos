// Cozinha da Vila: tipos do motor. Cada criança tem a SUA cozinha e o SEU freguês — ninguém
// espera ninguém e ninguém disputa o mesmo pedido. O freguês pensa o que quer (só figuras),
// a criança prepara (uns itens é só pegar, outros vão para a chapa ou para a torneira, com o
// dedo segurando) e toca o sino para entregar. No fim do tempo, quem atendeu mais vence.

import type { Difficulty } from '../../ids';

/** O que o balcão tem. `ready`: é só pegar. `fry`: vai para a chapa. `drink`: enche o copo. */
export const ITEMS = {
  pao: 'ready',
  queijo: 'ready',
  alface: 'ready',
  tomate: 'ready',
  morango: 'ready',
  biscoito: 'ready',
  hamburguer: 'fry',
  batata: 'fry',
  ovo: 'fry',
  suco: 'drink',
  leite: 'drink',
} as const;

export type Item = keyof typeof ITEMS;
export type ItemKind = (typeof ITEMS)[Item];

export const itemKind = (item: Item): ItemKind => ITEMS[item];

/** O balcão de cada nível: quanto mais coisas, mais difícil achar o que o freguês pediu. */
export const COUNTERS: Record<Difficulty, Item[]> = {
  passos: ['pao', 'hamburguer', 'morango', 'suco'],
  contador: ['pao', 'queijo', 'hamburguer', 'batata', 'morango', 'suco'],
  olho: ['pao', 'queijo', 'alface', 'tomate', 'hamburguer', 'batata', 'ovo', 'biscoito', 'suco', 'leite'],
};

/** Quantas coisas o freguês pede em cada nível. */
export const ORDER_SIZE: Record<Difficulty, number> = { passos: 2, contador: 3, olho: 4 };

/** O freguês da vez de um jogador. */
export interface Client {
  /** Bichinho que está sentado no balcão. */
  characterId: string;
  colorId: string;
  /** O que ele pediu (sem repetir; a ordem não importa na hora de montar). */
  order: Item[];
  /** Quando ele desiste e vai embora (sem bronca nenhuma). */
  until: number;
}

/** O que está na chapa ou enchendo agora (a criança está com o dedo em cima). */
export interface Cook {
  item: Item;
  kind: ItemKind;
  /** Quando começou. */
  start: number;
  /** A partir daqui já está bom (soltar antes: cru / pouco). */
  ready: number;
  /** Daqui em diante queima (ou transborda) e tem que fazer outro. */
  burn: number;
}

export interface CPlayer {
  id: string;
  name: string;
  characterId: string;
  colorId: string;
  bot?: boolean;
  /** Saiu da partida (a cozinha dele fecha). */
  out?: boolean;
  /** Fregueses atendidos (é o placar). */
  served: number;
  client: Client | null;
  /** O que já está na bandeja, na ordem em que foi posto. */
  tray: Item[];
  cook: Cook | null;
}

export type Phase =
  /** Todo mundo cozinhando até o tempo acabar. */
  | { kind: 'open'; until: number }
  | { kind: 'over'; winners: string[] };

export interface CState {
  v: 1;
  game: 'cozinha';
  difficulty: Difficulty;
  /** Os itens do balcão (iguais para todos, sempre na mesma ordem). */
  counter: Item[];
  /** Quantas coisas cada pedido tem. */
  orderSize: number;
  players: CPlayer[];
  phase: Phase;
  /** Conta as mudanças (identifica cada decisão do computador). */
  step: number;
  seed: number;
}

export type CMove =
  /** Pegou uma coisa pronta do balcão. */
  | { type: 'take'; item: Item }
  /** Pôs na chapa (ou no copo) e está segurando o dedo. */
  | { type: 'cook'; item: Item }
  /** Tirou o dedo: se já estava bom, vai para a bandeja; se não, era cedo demais. */
  | { type: 'stop' }
  /** Tocou o sino: entrega o pedido. */
  | { type: 'serve' }
  /** Sistema: um prazo venceu (só o anfitrião manda). */
  | { type: 'tick' };

export type CEvent =
  | { type: 'opened'; seconds: number }
  /** Chegou um freguês na cozinha de `player`. */
  | { type: 'client'; player: string; order: Item[]; characterId: string }
  | { type: 'took'; player: string; item: Item }
  /** Pôs na chapa / no copo. */
  | { type: 'cooking'; player: string; item: Item; kind: ItemKind }
  /** Ficou bom e foi para a bandeja. */
  | { type: 'cooked'; player: string; item: Item; kind: ItemKind }
  /** Tirou cedo demais (cru / pouco cheio): pode fazer outro. */
  | { type: 'raw'; player: string; item: Item; kind: ItemKind }
  /** Esqueceu na chapa: queimou (ou o copo transbordou). */
  | { type: 'burnt'; player: string; item: Item; kind: ItemKind }
  /** Tocou numa coisa que o freguês não pediu (ou que já está na bandeja). */
  | { type: 'oops'; player: string; item: Item }
  /** Entregou certinho: o freguês come e vai feliz. */
  | { type: 'served'; player: string; total: number }
  /** O freguês cansou de esperar e foi embora (chega outro na hora). */
  | { type: 'gaveUp'; player: string }
  | { type: 'left'; player: string }
  | { type: 'gameOver'; winners: string[] };

/** O que o aparelho vê de uma fritura (tempos já em "falta tanto", do relógio do anfitrião). */
export interface CViewCook {
  item: Item;
  kind: ItemKind;
  /** Quanto tempo já está na chapa. */
  elapsed: number;
  /** Quanto falta para ficar bom (0: já está). */
  readyIn: number;
  /** Quanto falta para queimar. */
  burnIn: number;
}

export interface CViewPlayer extends Omit<CPlayer, 'client' | 'cook'> {
  client: (Omit<Client, 'until'> & { waitLeft: number; patience: number }) | null;
  cook: CViewCook | null;
}

export interface CView extends Omit<CState, 'players' | 'phase' | 'seed'> {
  /** Quem é este aparelho (null: só assiste). */
  me: string | null;
  players: CViewPlayer[];
  phase: Phase & { msLeft?: number };
}

/** O que ainda falta na bandeja para fechar o pedido (a ordem de montar não importa). */
export function missing(p: { client: { order: Item[] } | null; tray: Item[] }): Item[] {
  if (!p.client) return [];
  const tray = [...p.tray];
  const left: Item[] = [];
  for (const item of p.client.order) {
    const i = tray.indexOf(item);
    if (i < 0) left.push(item);
    else tray.splice(i, 1);
  }
  return left;
}
