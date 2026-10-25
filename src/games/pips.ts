// Arrumação fixa "tipo dado" para mostrar de 1 a 9 coisas: a criança aprende a reconhecer a
// quantidade pelo desenho, sem precisar contar uma por uma. Posições num quadrado 0..1.

const L = 0.18;
const M = 0.5;
const R = 0.82;

export const PIPS: Record<number, [number, number][]> = {
  1: [[M, M]],
  2: [[L, L], [R, R]],
  3: [[L, L], [M, M], [R, R]],
  4: [[L, L], [R, L], [L, R], [R, R]],
  5: [[L, L], [R, L], [M, M], [L, R], [R, R]],
  6: [[L, L], [R, L], [L, M], [R, M], [L, R], [R, R]],
  7: [[L, L], [R, L], [L, M], [M, M], [R, M], [L, R], [R, R]],
  8: [[L, L], [M, L], [R, L], [L, M], [R, M], [L, R], [M, R], [R, R]],
  9: [[L, L], [M, L], [R, L], [L, M], [M, M], [R, M], [L, R], [M, R], [R, R]],
};

/**
 * Desenha `n` cópias de `inner` (SVG 100×100) arrumadas como num dado, dentro da caixa
 * (x, y, lado). O tamanho de cada desenho diminui um pouco quando são muitos; `grow` aumenta
 * todos (quando há espaço, ex.: nas cartas).
 */
export function pipsSvg(n: number, inner: string, x: number, y: number, side: number, grow = 1): string {
  const spots = PIPS[Math.max(1, Math.min(9, n))];
  const size = side * (n <= 1 ? 0.62 : n <= 4 ? 0.38 : n <= 6 ? 0.32 : 0.28) * (n <= 1 ? Math.min(grow, 1.25) : grow);
  return spots
    .map(([px, py]) => {
      const cx = x + px * side - size / 2;
      const cy = y + py * side - size / 2;
      return `<g transform="translate(${cx.toFixed(2)} ${cy.toFixed(2)}) scale(${(size / 100).toFixed(4)})">${inner}</g>`;
    })
    .join('');
}
