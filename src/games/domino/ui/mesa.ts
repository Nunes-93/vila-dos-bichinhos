// Como as peças se arrumam na tela do Dominó, em rem do canvas de 160×100.
//
// A mesa é a cobrinha do dominó de verdade:
//
// - a peça de dois números fica DEITADA, no sentido em que a fila anda;
// - a bucha (os dois lados iguais) entra ATRAVESSADA, comprida para o outro lado — ela fica
//   sempre virada ao contrário das peças de números diferentes que estão ao lado dela;
// - quando a fila chega na beirada ela não some nem estica: faz a CURVA. A peça da curva fica
//   EM PÉ, encostada pela metade de cima na fila que acaba e pela de baixo na fila que começa.
//   É essa peça que liga uma fila na outra, e é por isso que os números continuam casando de
//   uma fila para a outra.
//
// Tudo aqui é conta pura, em rem, para o teste poder provar que nada se sobrepõe, que a
// cobrinha inteira cabe na mesa e que cada peça encosta na seguinte.

/** O espaço que a mesa tem, igual ao que o CSS reserva para `.dm-mesa`. */
export const MESA_W = 128;
export const MESA_H = 52;

/** O espaço que a mão tem, igual ao que o CSS reserva para `.dm-hand`. */
export const MAO_W = 112;
export const MAO_H = 29;

/** Folga entre uma peça e outra na mão (na mesa elas se encostam, como na de verdade). */
export const GAP_X = 1;
export const GAP_Y = 0.8;

/** O comprimento da peça: o maior que a mesa aceita e o menor que ainda dá para ver. */
const COMP_MAIOR = 20;
const COMP_MENOR = 5;

/** Para onde a cobrinha anda agora: leste, oeste ou descendo a curva. */
export type Rumo = 'E' | 'O' | 'S';

/** O que o layout precisa saber de uma peça: só se ela é bucha. */
export interface TemDupla {
  dupla: boolean;
}

/** Onde uma peça ficou, em rem, medido do canto de cima à esquerda da mesa. */
export interface Posto<T> {
  peca: T;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Desenhada comprida na horizontal. */
  deitada: boolean;
  /** A cobrinha entra nela pelo lado direito: o lado `b` é que aparece primeiro. */
  vira: boolean;
  rumo: Rumo;
}

/** O retângulo que a cobrinha inteira ocupa. */
export function caixa<T>(postos: Posto<T>[]): { x: number; y: number; w: number; h: number } {
  if (!postos.length) return { x: 0, y: 0, w: 0, h: 0 };
  const x = Math.min(...postos.map((p) => p.x));
  const y = Math.min(...postos.map((p) => p.y));
  const x2 = Math.max(...postos.map((p) => p.x + p.w));
  const y2 = Math.max(...postos.map((p) => p.y + p.h));
  return { x, y, w: x2 - x, h: y2 - y };
}

/**
 * Anda com a cobrinha e marca onde cada peça para.
 *
 * A "ponta aberta" é o ponto onde a próxima peça encosta: o meio da beirada livre. Cada peça
 * mede `comp` no sentido em que a fila anda e meio `comp` de través — a bucha é o contrário.
 * Na curva a conta é a mesma, só que a fila passa a andar para baixo: por isso a peça da curva
 * liga certinho a fila de cima na de baixo.
 */
export function anda<T extends TemDupla>(pecas: T[], comp: number, largura = MESA_W): Posto<T>[] {
  const u = comp / 2;
  const postos: Posto<T>[] = [];
  // O sentido da fila horizontal de agora, e o rumo do passo que vem.
  let fila: 'E' | 'O' = 'E';
  let rumo: Rumo = 'E';
  let hx = u;
  let hy = u;
  // Quanto a peça mede no sentido da fila, e de través. A bucha é a atravessada.
  const aoLongo = (p: TemDupla): number => (p.dupla ? u : comp);
  // Cabe nesta fila? Sempre sobra meia peça de folga na beirada: é onde a curva vai caber.
  const cabeNaFila = (x: number, ao: number, lado: 'E' | 'O'): boolean => (lado === 'E' ? x + ao <= largura - u : x - ao >= u);
  for (const [i, p] of pecas.entries()) {
    const ao = aoLongo(p);
    const cruz = p.dupla ? comp : u;
    // Acabou de descer a curva: a fila nova começa logo abaixo da peça da curva, encostada
    // nela. Quem manda na altura é esta peça: a bucha é mais alta, então a fila desce mais.
    if (rumo === 'S') {
      fila = fila === 'E' ? 'O' : 'E';
      hx += fila === 'E' ? -u / 2 : u / 2;
      hy += cruz / 2;
      rumo = fila;
    }
    let cabe = cabeNaFila(hx, ao, fila);
    // A peça da curva fica EM PÉ. Então a bucha nunca pode ser a última da fila: as duas
    // ficariam em pé, lado a lado, e a bucha tem de ficar sempre atravessada em relação à
    // peça de números diferentes que está do lado dela. Sendo a última, é ELA que faz a curva.
    const prox = pecas[i + 1];
    if (cabe && p.dupla && prox && !cabeNaFila(fila === 'E' ? hx + ao : hx - ao, aoLongo(prox), fila)) cabe = false;
    if (!cabe) {
      // A curva. A peça fica em pé (meio `comp` de largura, `comp` de altura), com a metade de
      // cima na altura da fila que acaba e a de baixo na altura da fila que começa.
      hx += fila === 'E' ? u / 2 : -u / 2;
      hy -= u / 2;
      rumo = 'S';
      postos.push({ peca: p, x: hx - u / 2, y: hy, w: u, h: comp, deitada: false, vira: false, rumo });
      hy += comp;
      continue;
    }
    const x = fila === 'E' ? hx : hx - ao;
    postos.push({ peca: p, x, y: hy - cruz / 2, w: ao, h: cruz, deitada: ao > cruz, vira: fila === 'O', rumo });
    hx += fila === 'E' ? ao : -ao;
  }
  return postos;
}

/** Empurra a cobrinha inteira para o meio da mesa. */
function centra<T>(postos: Posto<T>[], largura: number, altura: number): Posto<T>[] {
  const c = caixa(postos);
  const dx = (largura - c.w) / 2 - c.x;
  const dy = (altura - c.h) / 2 - c.y;
  return postos.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
}

/**
 * O maior tamanho de peça em que a cobrinha inteira ainda cabe na mesa. Encolhe de meio em
 * meio rem até caber; no limite devolve a menor peça e a cobrinha que der.
 */
export function mesaLayout<T extends TemDupla>(
  pecas: T[],
  largura = MESA_W,
  altura = MESA_H,
): { comp: number; postos: Posto<T>[] } {
  for (let comp = COMP_MAIOR; comp >= COMP_MENOR; comp -= 0.5) {
    const postos = anda(pecas, comp, largura);
    const c = caixa(postos);
    if (c.w <= largura && c.h <= altura) return { comp, postos: centra(postos, largura, altura) };
  }
  return { comp: COMP_MENOR, postos: centra(anda(pecas, COMP_MENOR, largura), largura, altura) };
}

/**
 * A mão, com as peças em pé: o maior tamanho que cabe, testando uma, duas ou três fileiras.
 * `porFileira` sai junto para a mão quebrar equilibrada em vez de encher a primeira.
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
