import { describe, expect, it } from 'vitest';
import { GAP_X, GAP_Y, MESA_H, MESA_W, filasDaMesa, handLayout, larguraNaMesa, mesaLayout } from './mesa';

const comuns = (n: number) => Array.from({ length: n }, () => ({ dupla: false }));
const largura = (fila: { dupla: boolean }[], comp: number) =>
  fila.reduce((w, p) => w + larguraNaMesa(p, comp), 0) + (fila.length - 1) * GAP_X;
const altura = (filas: unknown[], comp: number) => filas.length * comp + (filas.length - 1) * GAP_Y;

describe('a cobrinha da mesa', () => {
  it('nenhuma fila passa da largura da mesa', () => {
    for (let n = 1; n <= 28; n++) {
      const { comp, filas } = mesaLayout(comuns(n));
      for (const fila of filas) expect(largura(fila, comp), `${n} peças`).toBeLessThanOrEqual(MESA_W + 0.001);
    }
  });

  it('a cobrinha inteira cabe na altura da mesa', () => {
    for (let n = 1; n <= 28; n++) {
      const { comp, filas } = mesaLayout(comuns(n));
      expect(altura(filas, comp), `${n} peças em ${filas.length} filas de ${comp}rem`).toBeLessThanOrEqual(MESA_H + 0.001);
    }
  });

  it('não perde nem troca a ordem das peças', () => {
    const pecas = Array.from({ length: 28 }, (_, i) => ({ dupla: i % 7 === 0, id: i }));
    const { filas } = mesaLayout(pecas);
    expect(filas.flat()).toEqual(pecas);
  });

  it('enquanto cabe numa fila só, a peça fica no tamanho cheio', () => {
    const { comp, filas } = mesaLayout(comuns(6));
    expect(filas).toHaveLength(1);
    expect(comp).toBe(20);
  });

  it('a mesa cheia faz a volta em vez de esticar', () => {
    const { filas } = mesaLayout(comuns(28));
    expect(filas.length).toBeGreaterThan(1);
  });

  it('a peça encolhe só o quanto precisa: mais peças, peça igual ou menor', () => {
    let antes = Infinity;
    for (let n = 1; n <= 28; n++) {
      const { comp } = mesaLayout(comuns(n));
      expect(comp, `${n} peças`).toBeLessThanOrEqual(antes);
      antes = comp;
    }
  });

  it('a dupla ocupa o dobro da largura da peça em pé', () => {
    expect(larguraNaMesa({ dupla: true }, 20)).toBe(20);
    expect(larguraNaMesa({ dupla: false }, 20)).toBe(10);
  });

  it('a quebra respeita a largura mesmo com todas duplas', () => {
    const duplas = Array.from({ length: 7 }, () => ({ dupla: true }));
    const { comp, filas } = mesaLayout(duplas);
    for (const fila of filas) expect(largura(fila, comp)).toBeLessThanOrEqual(MESA_W + 0.001);
    expect(filas.flat()).toHaveLength(7);
  });

  it('numa largura apertada cada peça vai para a sua fila', () => {
    expect(filasDaMesa(comuns(3), 20, 12)).toHaveLength(3);
  });
});

describe('a mão em pé', () => {
  it('a mão inteira cabe na largura e na altura que tem', () => {
    for (let n = 1; n <= 28; n++) {
      const { larg, porFileira } = handLayout(n);
      const fileiras = Math.ceil(n / porFileira);
      expect(porFileira * larg + (porFileira - 1) * GAP_X, `${n} peças de largura`).toBeLessThanOrEqual(112.001);
      expect(fileiras * larg * 2 + (fileiras - 1) * GAP_Y, `${n} peças de altura`).toBeLessThanOrEqual(29.001);
    }
  });

  it('a peça em pé nunca fica mais larga que meia peça deitada', () => {
    for (let n = 1; n <= 28; n++) expect(handLayout(n).larg).toBeLessThanOrEqual(10);
  });

  it('com a mão do dominó (6 ou 7 peças) cabe tudo numa fileira', () => {
    for (const n of [6, 7]) {
      const { porFileira } = handLayout(n);
      expect(porFileira).toBe(n);
    }
  });
});
