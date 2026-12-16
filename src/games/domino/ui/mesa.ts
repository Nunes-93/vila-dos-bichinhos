// Como as peças se arrumam na tela do Dominó, em rem do canvas de 160×100.
//
// Na mesa de verdade a fila não estica para sempre: quando chega na beirada ela faz a volta e
// segue no sentido contrário, como uma cobrinha. É isso que `mesaLayout` monta — e, para a volta
// ficar certa, a fila de ida corre da esquerda para a direita e a de volta ao contrário.

/** Folga entre uma peça e outra. */
export const GAP_X = 1;
export const GAP_Y = 0.8;

/** O espaço que a mesa tem, igual ao que o CSS reserva para `.dm-mesa`. */
export const MESA_W = 128;
export const MESA_H = 52;

/** O espaço que a mão tem, igual ao que o CSS reserva para `.dm-hand`. */
const MAO_W = 112;
const MAO_H = 29;

const COMP_MAIOR = 20;
const COMP_MENOR = 7;

/** O que o layout precisa saber de uma peça: só se ela é dupla (a dupla entra atravessada). */
export interface TemDupla {
  dupla: boolean;
}

/** A largura que a peça ocupa na fila: a comum fica em pé, a dupla deitada. */
export const larguraNaMesa = (p: TemDupla, comp: number): number => (p.dupla ? comp : comp / 2);

/**
 * Quebra a corrente em filas que cabem na largura, na ordem em que as peças estão na mesa
 * (da ponta esquerda para a direita). Quem lê de volta inverte as filas ímpares.
 */
export function filasDaMesa<T extends TemDupla>(pecas: T[], comp: number, largura = MESA_W): T[][] {
  const filas: T[][] = [];
  let atual: T[] = [];
  let usado = 0;
  for (const p of pecas) {
    const w = larguraNaMesa(p, comp);
    if (atual.length && usado + GAP_X + w > largura) {
      filas.push(atual);
      atual = [];
      usado = 0;
    }
    usado += (atual.length ? GAP_X : 0) + w;
    atual.push(p);
  }
  if (atual.length) filas.push(atual);
  return filas;
}

/**
 * O maior tamanho de peça em que a cobrinha inteira ainda cabe na mesa. Encolhe de meio em
 * meio rem até caber; no limite devolve a menor peça e a cobrinha que der.
 */
export function mesaLayout<T extends TemDupla>(
  pecas: T[],
  largura = MESA_W,
  altura = MESA_H,
): { comp: number; filas: T[][] } {
  for (let comp = COMP_MAIOR; comp >= COMP_MENOR; comp -= 0.5) {
    const filas = filasDaMesa(pecas, comp, largura);
    const alto = filas.length * comp + (filas.length - 1) * GAP_Y;
    if (alto <= altura) return { comp, filas };
  }
  return { comp: COMP_MENOR, filas: filasDaMesa(pecas, COMP_MENOR, largura) };
}

/**
 * A mão, também com as peças em pé: o maior tamanho que cabe, testando uma, duas ou três
 * fileiras. `porFileira` sai junto para a mão quebrar equilibrada em vez de encher a primeira.
 */
export function handLayout(n: number, largura = MAO_W, altura = MAO_H): { larg: number; porFileira: number } {
  let melhor = { larg: 0, porFileira: Math.max(1, n) };
  for (const fileiras of [1, 2, 3]) {
    const porFileira = Math.ceil(Math.max(1, n) / fileiras);
    const cabeNaLargura = (largura + GAP_X) / porFileira - GAP_X;
    // Em pé a peça é duas vezes mais alta que larga.
    const cabeNaAltura = (altura - (fileiras - 1) * GAP_Y) / (2 * fileiras);
    const larg = Math.min(COMP_MAIOR / 2, cabeNaLargura, cabeNaAltura);
    if (larg > melhor.larg) melhor = { larg, porFileira };
  }
  return { larg: Math.max(3.5, melhor.larg), porFileira: melhor.porFileira };
}
