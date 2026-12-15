// Cozinha da Vila: tipos do motor. Cada criança tem a SUA cozinha e o SEU freguês — ninguém
// espera ninguém e ninguém disputa o mesmo pedido. O freguês pede um LANCHE DE VERDADE (só
// figuras): pão com recheio, às vezes com uma bebida ou um acompanhamento, ou um lanchinho de
// docinho com bebida. A criança monta na bandeja (uns itens é só pegar, outros vão para a chapa
// ou para a torneira, com o dedo segurando) e, quando a bandeja fecha o pedido, o freguês leva
// sozinho — não precisa tocar em mais nada. No fim do tempo, quem atendeu mais vence.

import type { Difficulty } from '../../ids';

/**
 * O que o balcão tem — cada coisa é uma coisa SÓ, já pronta de fábrica (nada de montar):
 * `ready` é só pegar, `fry` vai para a chapa e `drink` enche o copo na torneira.
 */
export const ITEMS = {
  hamburguer: 'fry',
  almoco: 'fry',
  pizza: 'fry',
  nuggets: 'fry',
  batata: 'fry',
  suco: 'drink',
  leite: 'drink',
  salada: 'ready',
  sorvete: 'ready',
  bolo: 'ready',
  biscoito: 'ready',
  morango: 'ready',
} as const;

export type Item = keyof typeof ITEMS;
export type ItemKind = (typeof ITEMS)[Item];

export const itemKind = (item: Item): ItemKind => ITEMS[item];

/** O lugar de cada coisa no pedido. Um pedido é um COMBO: lanche, batata, bebida e sobremesa. */
export type Group = 'lanche' | 'extra' | 'bebida' | 'doce';

export const GROUPS: Group[] = ['lanche', 'extra', 'bebida', 'doce'];

export const GROUP: Record<Item, Group> = {
  hamburguer: 'lanche',
  almoco: 'lanche',
  pizza: 'lanche',
  batata: 'extra',
  nuggets: 'extra',
  salada: 'extra',
  suco: 'bebida',
  leite: 'bebida',
  sorvete: 'doce',
  bolo: 'doce',
  biscoito: 'doce',
  morango: 'doce',
};

/** O balcão de cada nível: quanto mais coisas, mais difícil achar o que o freguês pediu. */
export const COUNTERS: Record<Difficulty, Item[]> = {
  passos: ['hamburguer', 'batata', 'suco', 'sorvete'],
  contador: ['hamburguer', 'almoco', 'batata', 'salada', 'suco', 'sorvete'],
  olho: ['hamburguer', 'almoco', 'pizza', 'nuggets', 'batata', 'salada', 'suco', 'leite', 'sorvete', 'bolo'],
};

/** Quantas coisas o freguês pede em cada nível. */
export const ORDER_SIZE: Record<Difficulty, number> = { passos: 2, contador: 3, olho: 4 };

/**
 * Um freguês da FILA. A fila é uma só para a sala inteira: o primeiro freguês de todo mundo pede
 * a mesma coisa, o segundo também, e assim por diante. Assim ninguém sai na frente por ter tirado
 * um pedido mais fácil — a diferença é só o jeito de cozinhar de cada um.
 */
export interface Visitor {
  /** Bichinho que senta no balcão. */
  characterId: string;
  colorId: string;
  /** O lanche que ele pede (sem repetir; a ordem de montar não importa). */
  order: Item[];
}

/** O freguês da vez de um jogador. */
export interface Client extends Visitor {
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
  /** O pedido fechou: quando o freguês leva a bandeja (tempinho para a criança ver o ✓). */
  deliver: number | null;
  /** Quantos fregueses da fila já passaram por esta cozinha (é o lugar dela na fila). */
  seen: number;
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
  /** A fila de fregueses, igual para todo mundo (vai crescendo conforme a partida precisa). */
  queue: Visitor[];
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
  /** A bandeja fechou o pedido: aparece o ✓ e o freguês já vai levar. */
  | { type: 'done'; player: string; order: Item[] }
  /** O freguês levou o lanche e foi feliz (o placar sobe). */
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

export interface CViewPlayer extends Omit<CPlayer, 'client' | 'cook' | 'deliver'> {
  client: (Omit<Client, 'until'> & { waitLeft: number; patience: number }) | null;
  cook: CViewCook | null;
  /** O pedido fechou e o freguês está levando (quanto falta, em ms). */
  deliverIn: number | null;
}

export interface CView extends Omit<CState, 'players' | 'phase' | 'seed' | 'queue'> {
  /** Quem é este aparelho (null: só assiste). */
  me: string | null;
  players: CViewPlayer[];
  phase: Phase & { msLeft?: number };
}

/** O que ainda falta na bandeja para fechar o pedido (a ordem não importa). */
export function missing(p: { client: { order: Item[] } | null; tray: Item[] }): Item[] {
  if (!p.client) return [];
  const rest = [...p.tray];
  const left: Item[] = [];
  for (const item of p.client.order) {
    const i = rest.indexOf(item);
    if (i < 0) left.push(item);
    else rest.splice(i, 1);
  }
  return left;
}
