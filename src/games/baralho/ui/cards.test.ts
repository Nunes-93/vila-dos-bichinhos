import { describe, expect, it } from 'vitest';
import { handLayout } from './cards';

// O número da carta fica no cantinho de cima à esquerda e ocupa os primeiros 35% da
// largura. Como cada carta cobre a anterior pela direita, a parte à mostra de cada uma
// tem de ser maior que isso — senão a criança não sabe que carta tem na mão.
const NUMERO = 0.35;
const LARGURA = 118;

describe('leque da mão', () => {
  it('deixa o número à mostra em toda carta, de 1 a 40 na mão', () => {
    for (let n = 1; n <= 40; n++) {
      const { cw, step } = handLayout(n, LARGURA);
      if (n === 1) continue;
      expect(step / cw, `mão de ${n}: aparece ${((step / cw) * 100).toFixed(0)}% da carta`).toBeGreaterThan(NUMERO);
    }
  });

  it('a mão inteira cabe na largura que tem', () => {
    for (let n = 1; n <= 40; n++) {
      const { cw, step } = handLayout(n, LARGURA);
      const total = (n - 1) * step + cw;
      expect(total, `mão de ${n} ocupa ${total.toFixed(1)}rem`).toBeLessThanOrEqual(LARGURA + 0.5);
    }
  });

  it('com poucas cartas a carta fica no tamanho cheio', () => {
    for (let n = 1; n <= 10; n++) expect(handLayout(n, LARGURA).cw).toBe(20);
  });

  it('a carta encolhe quando a mão cresce, mas nunca fica miúda demais', () => {
    expect(handLayout(20, LARGURA).cw).toBeLessThan(20);
    expect(handLayout(40, LARGURA).cw).toBeGreaterThanOrEqual(5);
    // e nunca cresce de volta: quanto mais carta, menor
    for (let n = 2; n <= 40; n++) {
      expect(handLayout(n, LARGURA).cw).toBeLessThanOrEqual(handLayout(n - 1, LARGURA).cw);
    }
  });
});
