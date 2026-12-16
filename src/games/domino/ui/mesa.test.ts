import { describe, expect, it } from 'vitest';
import { MESA_H, MESA_W, anda, caixa, handLayout, mesaLayout, type Posto, type TemDupla } from './mesa';

/** Uma mesa de mentirinha: `D` marca a bucha. */
const pecas = (txt: string): TemDupla[] => [...txt].map((c) => ({ dupla: c === 'D' }));

/** 28 peças de verdade, com as 7 buchas espalhadas como numa partida. */
const mesaCheia = (): TemDupla[] => Array.from({ length: 28 }, (_, i) => ({ dupla: i % 4 === 1 }));

const encosta = (a: Posto<TemDupla>, b: Posto<TemDupla>): boolean => {
  const sobrepoeX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const sobrepoeY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  const colada = (Math.abs(sobrepoeX) < 1e-9 && sobrepoeY > 1e-9) || (Math.abs(sobrepoeY) < 1e-9 && sobrepoeX > 1e-9);
  return colada;
};

const sobrepoe = (a: Posto<TemDupla>, b: Posto<TemDupla>): boolean =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-9 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-9;

describe('a cobrinha da mesa', () => {
  it('cabe na mesa, por maior que fique a corrente', () => {
    for (const n of [1, 2, 5, 9, 14, 20, 28, 30]) {
      const { postos } = mesaLayout(mesaCheia().slice(0, n));
      const c = caixa(postos);
      expect(c.w, `${n} peças passam da largura`).toBeLessThanOrEqual(MESA_W + 1e-9);
      expect(c.h, `${n} peças passam da altura`).toBeLessThanOrEqual(MESA_H + 1e-9);
      expect(c.x, `${n} peças saem pela esquerda`).toBeGreaterThanOrEqual(-1e-9);
      expect(c.y, `${n} peças saem por cima`).toBeGreaterThanOrEqual(-1e-9);
    }
  });

  it('nenhuma peça fica em cima da outra', () => {
    for (const n of [3, 8, 13, 21, 28, 30]) {
      const { postos } = mesaLayout(mesaCheia().slice(0, n));
      for (let i = 0; i < postos.length; i++) {
        for (let j = i + 1; j < postos.length; j++) {
          expect(sobrepoe(postos[i], postos[j]), `com ${n} peças, a ${i + 1}ª e a ${j + 1}ª se sobrepõem`).toBe(false);
        }
      }
    }
  });

  it('cada peça encosta na seguinte — inclusive na curva', () => {
    for (const n of [2, 7, 12, 19, 28, 30]) {
      const { postos } = mesaLayout(mesaCheia().slice(0, n));
      for (let i = 1; i < postos.length; i++) {
        expect(encosta(postos[i - 1], postos[i]), `com ${n} peças, a ${i + 1}ª não encosta na anterior`).toBe(true);
      }
    }
  });

  it('não perde nem troca a ordem das peças', () => {
    const corrente = mesaCheia();
    const { postos } = mesaLayout(corrente);
    expect(postos).toHaveLength(corrente.length);
    expect(postos.map((p) => p.peca)).toEqual(corrente);
  });

  it('a peça de dois números fica deitada e a bucha atravessada', () => {
    const { postos } = mesaLayout(pecas('xxDxxDxx'));
    for (const p of postos.filter((q) => q.rumo !== 'S')) {
      expect(p.deitada, p.peca.dupla ? 'a bucha deitou' : 'a peça comum ficou em pé').toBe(!p.peca.dupla);
    }
  });

  it('a bucha fica sempre virada ao contrário da peça do lado dela, na fila e na curva', () => {
    // Em toda mesa possível: nenhuma bucha pode ficar LADO A LADO com uma peça de números
    // diferentes virada do mesmo jeito que ela — nem com a peça que faz a curva, que fica em pé.
    for (const n of [6, 9, 12, 15, 18, 21, 24, 28]) {
      for (let semente = 0; semente < 40; semente++) {
        const corrente = Array.from({ length: n }, (_, i) => ({ dupla: (i * 7 + semente * 3) % 4 === 0 }));
        const { postos } = mesaLayout(corrente);
        for (let i = 1; i < postos.length; i++) {
          const [a, b] = [postos[i - 1], postos[i]];
          if (a.peca.dupla === b.peca.dupla) continue;
          // "Lado a lado" é uma ao lado da outra na mesma fila; empilhadas na curva, não.
          const ladoALado = Math.abs(Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) < 1e-9;
          if (!ladoALado) continue;
          expect(a.deitada, `mesa de ${n} (semente ${semente}): a ${i}ª e a ${i + 1}ª ficaram viradas igual`).not.toBe(b.deitada);
        }
      }
    }
  });

  it('a peça da curva fica em pé e liga a fila de cima na de baixo', () => {
    const { comp, postos } = mesaLayout(mesaCheia());
    const curvas = postos.filter((p) => p.rumo === 'S');
    expect(curvas.length, 'a cobrinha nem fez a volta').toBeGreaterThan(0);
    for (const c of curvas) {
      expect(c.h).toBeCloseTo(comp);
      expect(c.w).toBeCloseTo(comp / 2);
      expect(c.deitada).toBe(false);
      const i = postos.indexOf(c);
      // A metade de cima fica na altura exata da fila que acaba...
      expect(postos[i - 1].y + postos[i - 1].h / 2, 'a metade de cima não está na fila de cima').toBeCloseTo(c.y + comp / 4);
      // ...e a fila que começa nasce colada embaixo dela, no mesmo lugar da peça da curva.
      const abaixo = postos[i + 1];
      expect(abaixo.y, 'a fila de baixo não nasce colada na curva').toBeCloseTo(c.y + c.h);
      const juntos = Math.min(c.x + c.w, abaixo.x + abaixo.w) - Math.max(c.x, abaixo.x);
      expect(juntos, 'a fila de baixo não começa embaixo da peça da curva').toBeCloseTo(c.w);
    }
  });

  it('a corrente vai e volta: uma fila para cada lado', () => {
    const { postos } = mesaLayout(mesaCheia());
    const rumos = [...new Set(postos.map((p) => p.rumo))];
    expect(rumos).toContain('E');
    expect(rumos).toContain('O');
    expect(rumos).toContain('S');
  });

  it('com poucas peças elas ficam grandes, numa fila só', () => {
    const { comp, postos } = mesaLayout(pecas('xxxxx'));
    expect(comp).toBe(20);
    expect(postos.every((p) => p.rumo === 'E')).toBe(true);
  });

  it('a peça encolhe conforme a mesa enche, e nunca cresce', () => {
    let antes = Infinity;
    for (let n = 1; n <= 28; n++) {
      const { comp } = mesaLayout(mesaCheia().slice(0, n));
      expect(comp, `com ${n} peças a peça cresceu`).toBeLessThanOrEqual(antes);
      antes = comp;
    }
  });

  it('mesa estreita faz a cobrinha dobrar mais vezes', () => {
    const larga = anda(mesaCheia(), 10, 128).filter((p) => p.rumo === 'S').length;
    const estreita = anda(mesaCheia(), 10, 60).filter((p) => p.rumo === 'S').length;
    expect(estreita).toBeGreaterThan(larga);
  });

  it('só buchas também faz a volta sem se sobrepor', () => {
    const { postos } = mesaLayout(pecas('DDDDDDDDDDDDDDDDDDDDDDDDDDDD'));
    for (let i = 0; i < postos.length; i++)
      for (let j = i + 1; j < postos.length; j++) expect(sobrepoe(postos[i], postos[j])).toBe(false);
    const c = caixa(postos);
    expect(c.w).toBeLessThanOrEqual(MESA_W + 1e-9);
    expect(c.h).toBeLessThanOrEqual(MESA_H + 1e-9);
  });

  it('a mesa vazia não quebra', () => {
    expect(mesaLayout([]).postos).toEqual([]);
    expect(caixa([])).toEqual({ x: 0, y: 0, w: 0, h: 0 });
  });
});

describe('a mão do dominó', () => {
  it('cabe na mão por mais peças que ela tenha', () => {
    for (let n = 1; n <= 14; n++) {
      const { larg, porFileira } = handLayout(n);
      expect(porFileira * larg + (porFileira - 1) * 1, `${n} peças passam da largura`).toBeLessThanOrEqual(112 + 1e-9);
      expect(larg).toBeGreaterThanOrEqual(3.5);
    }
  });

  it('com a mão pequena a peça não fica gigante', () => {
    expect(handLayout(1).larg).toBeLessThanOrEqual(10);
    expect(handLayout(7).porFileira).toBeLessThanOrEqual(7);
  });

  it('a peça da mão nunca cresce quando chega mais peça', () => {
    let antes = Infinity;
    for (let n = 1; n <= 20; n++) {
      const { larg } = handLayout(n);
      expect(larg).toBeLessThanOrEqual(antes + 1e-9);
      antes = larg;
    }
  });
});
