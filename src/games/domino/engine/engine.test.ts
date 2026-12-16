import { describe, expect, it } from 'vitest';
import { MiniRuleError } from '../../types';
import { bestPlay, dominoBotPlan } from './bot';
import { PECAS, PINTAS, ROUND_MS, TRAVA_MS, domino, encaixa, fullSet, handSize, pontos, serve, temJogada } from './engine';
import type { DMove, DState, Peca } from './types';

const P = [
  { id: 'a', name: 'Ana', characterId: 'leao', colorId: 'amarelo' },
  { id: 'b', name: 'Bia', characterId: 'sapo', colorId: 'verde' },
  { id: 'c', name: 'Caio', characterId: 'raposa', colorId: 'laranja' },
  { id: 'd', name: 'Duda', characterId: 'passarinho', colorId: 'azul' },
];
const T0 = 1_000_000;

function game(players = 2, opts: { difficulty?: 'passos' | 'contador' | 'olho'; wins?: number } = {}, seed = 7): DState {
  return domino.create(P.slice(0, players), { difficulty: opts.difficulty ?? 'contador', wins: opts.wins ?? 1 }, seed, T0).state;
}
let next = 1000;
const peca = (a: number, b: number): Peca => ({ id: next++, a, b });
/** Arruma a mesa e as mãos à mão para testar uma regra. */
function setup(s: DState, mesa: [number, number][], hands: Peca[][], monte: Peca[] = []): DState {
  s.mesa = mesa.map(([a, b]) => ({ id: next++, a, b, dupla: a === b }));
  s.esq = mesa.length ? mesa[0][0] : -1;
  s.dir = mesa.length ? mesa[mesa.length - 1][1] : -1;
  hands.forEach((h, i) => (s.players[i].hand = h));
  s.monte = monte;
  s.current = 0;
  s.passed = [];
  s.phase = { kind: 'play' };
  return s;
}
const run = (s: DState, pid: string | null, move: DMove, now = T0) => domino.reduce(s, pid, move, now);
const cur = (s: DState) => s.players[s.current].id;

describe('peças e distribuição', () => {
  it('são as 28 peças do dominó, de 0|0 a 6|6, sem repetir', () => {
    expect(PINTAS).toBe(6);
    expect(PECAS).toBe(28);
    const set = fullSet();
    expect(set).toHaveLength(28);
    const chaves = set.map((p) => `${p.a}|${p.b}`);
    expect(new Set(chaves).size).toBe(28);
    expect(set.every((p) => p.a <= p.b)).toBe(true);
    expect(set.filter((p) => p.a === p.b)).toHaveLength(7);
    expect(Math.max(...set.map((p) => p.b))).toBe(6);
  });

  it('o nível NÃO mexe nas peças: são 28 em todos', () => {
    for (const difficulty of ['passos', 'contador', 'olho'] as const) {
      const s = game(2, { difficulty });
      const todas = [...s.monte, ...s.players.flatMap((p) => p.hand)];
      expect(todas).toHaveLength(28);
      expect(Math.max(...todas.map((p) => p.b))).toBe(6);
    }
  });

  it('são 7 pedras para cada um, em dois, em três ou em quatro', () => {
    for (const n of [2, 3, 4]) {
      const s = game(n);
      expect(handSize(n), `com ${n} jogadores a mão não deu 7`).toBe(7);
      expect(s.players.every((p) => p.hand.length === 7)).toBe(true);
      expect(s.monte.length).toBe(28 - 7 * n);
      // Nenhuma peça saiu duas vezes.
      const todas = [...s.monte, ...s.players.flatMap((p) => p.hand)];
      expect(new Set(todas.map((p) => p.id)).size).toBe(28);
    }
    // Em quatro as 28 peças vão todas para as mãos e não sobra monte: é assim no dominó de mesa.
    expect(game(2).monte).toHaveLength(14);
    expect(game(3).monte).toHaveLength(7);
    expect(game(4).monte).toHaveLength(0);
  });

  it('em quatro, sem monte nenhum, quem não tem peça que case passa a vez', () => {
    // Mesa 2|5: só `a` tem peça que casa, e sobra uma na mão dele que não serve.
    const s = setup(game(4), [[2, 5]], [[peca(5, 5), peca(6, 6)], [peca(1, 3)], [peca(4, 6)], [peca(0, 3)]], []);
    expect(s.monte).toHaveLength(0);
    let st = run(s, 'a', { type: 'play', peca: s.players[0].hand[0].id, ponta: 'dir' }).state;
    for (const quem of ['b', 'c', 'd', 'a']) {
      // Sem monte não dá para comprar: é passar mesmo.
      expect(() => run(st, quem, { type: 'draw' })).toThrow(MiniRuleError);
      st = run(st, quem, { type: 'pass' }, T0).state;
    }
    expect(st.phase).toMatchObject({ kind: 'roundOver', bateu: false, winners: ['d'] });
  });

  it('a mesma semente dá sempre a mesma distribuição; sementes diferentes, não', () => {
    expect(game(3, {}, 42).players[0].hand).toEqual(game(3, {}, 42).players[0].hand);
    expect(game(3, {}, 42).players[0].hand).not.toEqual(game(3, {}, 43).players[0].hand);
  });

  it('a mesa começa vazia e quem abre é o sorteado', () => {
    const s = domino.create(P.slice(0, 3), { difficulty: 'contador', wins: 1, first: 2 }, 5, T0).state;
    expect(s.mesa).toHaveLength(0);
    expect(cur(s)).toBe('c');
  });
});

describe('encaixe', () => {
  it('com a mesa vazia qualquer peça serve, nas duas pontas', () => {
    const vazia = { mesa: [], esq: -1, dir: -1 };
    expect(encaixa(vazia, peca(3, 5), 'esq')).toBe(true);
    expect(encaixa(vazia, peca(3, 5), 'dir')).toBe(true);
  });

  it('a peça só casa com a ponta que tem um dos seus números', () => {
    const s = setup(game(2), [[2, 5]], [[], []]);
    expect(encaixa(s, peca(1, 2), 'esq')).toBe(true);
    expect(encaixa(s, peca(1, 2), 'dir')).toBe(false);
    expect(encaixa(s, peca(5, 6), 'dir')).toBe(true);
    expect(encaixa(s, peca(5, 6), 'esq')).toBe(false);
    expect(serve(s, peca(1, 6))).toBe(false);
    expect(serve(s, peca(0, 5))).toBe(true);
  });

  it('pontos é a soma das bolinhas da mão, e a bucha de branco vale zero', () => {
    expect(pontos([peca(0, 0)])).toBe(0);
    expect(pontos([peca(6, 6), peca(1, 2)])).toBe(15);
    // A bucha de branco não vale dez nem nada: ela vale o que mostra, que é nada.
    expect(pontos([peca(0, 0), peca(0, 0), peca(3, 4)])).toBe(7);
    // Cada número aparece 8 vezes nas 28 peças: 8 × (0+1+…+6) = 168 bolinhas no total.
    expect(pontos(fullSet())).toBe(168);
  });
});

describe('jogar uma peça', () => {
  it('a primeira peça abre a mesa e deixa os dois números nas pontas', () => {
    const p = peca(3, 5);
    const s = setup(game(2), [], [[p], []]);
    const { state, events } = run(s, 'a', { type: 'play', peca: p.id, ponta: 'dir' });
    expect(state.mesa).toHaveLength(1);
    expect([state.esq, state.dir]).toEqual([3, 5]);
    expect(state.players[0].hand).toHaveLength(0);
    expect(events.some((e) => e.type === 'played')).toBe(true);
  });

  it('a peça vira para encostar: o lado que casa fica junto da mesa', () => {
    const p = peca(1, 2);
    const s = setup(game(2), [[2, 5]], [[p], []]);
    const { state } = run(s, 'a', { type: 'play', peca: p.id, ponta: 'esq' });
    // 1|2 encostou pelo 2: a mesa virou 1 ... 5
    expect(state.mesa[0]).toMatchObject({ a: 1, b: 2 });
    expect(state.esq).toBe(1);
    expect(state.dir).toBe(5);
  });

  it('na ponta direita o lado que casa fica à esquerda da peça', () => {
    const p = peca(4, 5);
    const s = setup(game(2), [[2, 5]], [[p], []]);
    const { state } = run(s, 'a', { type: 'play', peca: p.id, ponta: 'dir' });
    expect(state.mesa[state.mesa.length - 1]).toMatchObject({ a: 5, b: 4 });
    expect(state.dir).toBe(4);
    expect(state.esq).toBe(2);
  });

  it('o carretão fica marcado como dupla (na tela ele atravessa)', () => {
    const p = peca(5, 5);
    const s = setup(game(2), [[2, 5]], [[p], []]);
    const { state } = run(s, 'a', { type: 'play', peca: p.id, ponta: 'dir' });
    expect(state.mesa[1].dupla).toBe(true);
    expect(state.dir).toBe(5);
  });

  it('peça que não casa, peça que não é da mão e vez do outro são recusadas', () => {
    const minha = peca(1, 1);
    const dela = peca(2, 2);
    const s = setup(game(2), [[2, 5]], [[minha], [dela]]);
    expect(() => run(s, 'a', { type: 'play', peca: minha.id, ponta: 'esq' })).toThrow(MiniRuleError);
    expect(() => run(s, 'a', { type: 'play', peca: dela.id, ponta: 'esq' })).toThrow(MiniRuleError);
    expect(() => run(s, 'b', { type: 'play', peca: dela.id, ponta: 'esq' })).toThrow(MiniRuleError);
  });

  it('depois de jogar é a vez do próximo', () => {
    const p = peca(2, 3);
    const s = setup(game(3), [[2, 5]], [[p, peca(6, 6)], [peca(1, 1)], [peca(1, 1)]]);
    expect(cur(run(s, 'a', { type: 'play', peca: p.id, ponta: 'esq' }).state)).toBe('b');
  });
});

describe('comprar e passar', () => {
  it('sem peça que sirva, compra do monte', () => {
    const comprada = peca(0, 5);
    const s = setup(game(2), [[2, 5]], [[peca(1, 1)], [peca(3, 3)]], [comprada]);
    const { state, events } = run(s, 'a', { type: 'draw' });
    expect(state.players[0].hand).toHaveLength(2);
    expect(state.monte).toHaveLength(0);
    expect(cur(state)).toBe('a'); // continua a vez de quem comprou
    expect(events).toContainEqual({ type: 'drew', player: 'a', count: 1, pecas: [comprada] });
    expect(temJogada(state, state.players[0])).toBe(true);
  });

  it('não dá para comprar tendo peça que serve, nem com o monte vazio', () => {
    const boa = setup(game(2), [[2, 5]], [[peca(5, 6)], [peca(3, 3)]], [peca(0, 0)]);
    expect(() => run(boa, 'a', { type: 'draw' })).toThrow(MiniRuleError);
    const seco = setup(game(2), [[2, 5]], [[peca(1, 1)], [peca(3, 3)]], []);
    expect(() => run(seco, 'a', { type: 'draw' })).toThrow(MiniRuleError);
  });

  it('monte vazio e nada que sirva: passa a vez', () => {
    const s = setup(game(3), [[2, 5]], [[peca(1, 1)], [peca(3, 3)], [peca(4, 4)]], []);
    const { state, events } = run(s, 'a', { type: 'pass' });
    expect(events).toContainEqual({ type: 'passed', player: 'a' });
    expect(cur(state)).toBe('b');
    expect(state.passed).toEqual(['a']);
  });

  it('não dá para passar tendo peça que serve ou monte para comprar', () => {
    const boa = setup(game(2), [[2, 5]], [[peca(5, 6)], [peca(3, 3)]], []);
    expect(() => run(boa, 'a', { type: 'pass' })).toThrow(MiniRuleError);
    const comMonte = setup(game(2), [[2, 5]], [[peca(1, 1)], [peca(3, 3)]], [peca(0, 0)]);
    expect(() => run(comMonte, 'a', { type: 'pass' })).toThrow(MiniRuleError);
  });

  it('jogar zera a lista de quem passou', () => {
    const p = peca(2, 3);
    const s = setup(game(3), [[2, 5]], [[p, peca(6, 6)], [], []], []);
    s.passed = ['b', 'c'];
    expect(run(s, 'a', { type: 'play', peca: p.id, ponta: 'esq' }).state.passed).toEqual([]);
  });

  it('quem sai sai da conta: os que ficam ainda podem jogar', () => {
    // a passou; b é a vez e sai. c nem jogou ainda, então a mesa NÃO travou.
    const s = setup(game(3), [[2, 5]], [[peca(1, 1)], [peca(3, 3)], [peca(5, 6)]], []);
    const depois = run(s, 'a', { type: 'pass' }).state;
    const { state } = domino.remove(depois, 'b', T0);
    expect(state.phase.kind).toBe('play');
    expect(cur(state)).toBe('c');
  });
});

describe('fim de rodada', () => {
  it('quem joga a última peça bateu e ganha a coroa', () => {
    const p = peca(2, 3);
    const s = setup(game(2, {}, 7), [[2, 5]], [[p], [peca(4, 4)]], [peca(0, 0)]);
    const { state, events } = run(s, 'a', { type: 'play', peca: p.id, ponta: 'esq' }, T0);
    expect(state.players[0].crowns).toBe(1);
    expect(events).toContainEqual({ type: 'roundWon', winners: ['a'], round: 1, bateu: true });
    expect(state.phase).toEqual({ kind: 'roundOver', winners: ['a'], until: T0 + ROUND_MS, bateu: true });
  });

  it('todos passando em seguida trava a mesa: ganha quem tem menos bolinhas', () => {
    const s = setup(game(3), [[2, 5]], [[peca(1, 1)], [peca(0, 1)], [peca(6, 6)]], []);
    let st = run(s, 'a', { type: 'pass' }).state;
    st = run(st, 'b', { type: 'pass' }).state;
    const fim = run(st, 'c', { type: 'pass' }, T0);
    expect(fim.state.phase).toMatchObject({ kind: 'roundOver', winners: ['b'], bateu: false });
    expect(fim.state.players[1].crowns).toBe(1);
  });

  it('empate em bolinhas na mesa travada dá mais de um vencedor', () => {
    const s = setup(game(2), [[2, 5]], [[peca(0, 1)], [peca(1, 0)]], []);
    let st = run(s, 'a', { type: 'pass' }).state;
    st = run(st, 'b', { type: 'pass' }, T0).state;
    expect(st.phase).toMatchObject({ kind: 'roundOver', winners: ['a', 'b'], bateu: false });
  });

  it('a mesa travada abre a mão de todo mundo, da menor soma para a maior', () => {
    const s = setup(game(4), [[2, 5]], [[peca(6, 6)], [peca(1, 3)], [peca(4, 6)], [peca(0, 0)]], []);
    let st = s;
    for (const quem of ['a', 'b', 'c', 'd']) st = run(st, quem, { type: 'pass' }, T0).state;
    const ph = st.phase;
    if (ph.kind !== 'roundOver') throw new Error('a rodada tinha de ter acabado');
    // Ganha quem tem menos: `d` só tem a bucha de branco, que vale zero.
    expect(ph.winners).toEqual(['d']);
    expect(ph.bateu).toBe(false);
    // As mãos vêm todas, da menor soma para a maior, com as peças para a tela virar.
    expect(ph.maos?.map((m) => [m.player, m.pontos])).toEqual([
      ['d', 0],
      ['b', 4],
      ['c', 10],
      ['a', 12],
    ]);
    expect(ph.maos?.every((m) => m.hand.length === 1)).toBe(true);
    // E a janela fica mais tempo no ar: ninguém confere soma em três segundos.
    expect(ph.until).toBe(T0 + TRAVA_MS);
    expect(TRAVA_MS).toBeGreaterThan(ROUND_MS);
  });

  it('na mesa travada cada aparelho recebe as mãos abertas, para poder conferir a conta', () => {
    const s = setup(game(3), [[2, 5]], [[peca(6, 6)], [peca(1, 3)], [peca(0, 0)]], []);
    let st = s;
    for (const quem of ['a', 'b', 'c']) st = run(st, quem, { type: 'pass' }, T0).state;
    const v = domino.view(st, 'a', T0);
    // No painel, a mão dos outros continua escondida...
    expect(v.players.filter((p) => p.id !== 'a').every((p) => p.hand.length === 0)).toBe(true);
    // ...mas a contagem do fim da rodada traz as peças de todo mundo.
    const ph = v.phase;
    expect(ph.kind === 'roundOver' && ph.maos?.map((m) => m.pontos)).toEqual([0, 4, 12]);
  });

  it('quem bateu não abre a mão de ninguém: não tem conta para fazer', () => {
    const p = peca(2, 3);
    const s = setup(game(2), [[2, 5]], [[p], [peca(4, 4)]], [peca(0, 0)]);
    const fim = run(s, 'a', { type: 'play', peca: p.id, ponta: 'esq' }, T0).state;
    expect(fim.phase).toMatchObject({ kind: 'roundOver', bateu: true, maos: undefined });
  });

  it('o tick só vira a rodada quando o prazo vence, e quem abre é quem ganhou', () => {
    const p = peca(2, 3);
    const s = setup(game(2, { wins: 3 }), [[2, 5]], [[p], [peca(4, 4)]], [peca(0, 0)]);
    s.starter = 0;
    const fim = run(s, 'a', { type: 'play', peca: p.id, ponta: 'esq' }, T0).state;
    expect(domino.nextDeadline(fim)).toBe(T0 + ROUND_MS);
    expect(run(fim, null, { type: 'tick' }, T0 + 10).state.phase.kind).toBe('roundOver');
    const nova = run(fim, null, { type: 'tick' }, T0 + ROUND_MS).state;
    expect(nova.phase.kind).toBe('play');
    expect(nova.round).toBe(2);
    expect(nova.starter).toBe(0);
    expect(cur(nova)).toBe('a');
    expect(nova.mesa).toHaveLength(0);
    expect(nova.players.every((x) => x.hand.length === handSize(2))).toBe(true);
  });

  it('quem bate abre a rodada seguinte, mesmo não tendo aberto a que acabou', () => {
    const p = peca(2, 3);
    const s = setup(game(3, { wins: 3 }), [[2, 5]], [[peca(6, 6)], [peca(4, 4)], [p]], [peca(0, 0)]);
    s.starter = 0;
    s.current = 2;
    const fim = run(s, 'c', { type: 'play', peca: p.id, ponta: 'esq' }, T0).state;
    expect(fim.phase).toMatchObject({ kind: 'roundOver', winners: ['c'], bateu: true });
    const nova = run(fim, null, { type: 'tick' }, T0 + ROUND_MS).state;
    expect(nova.starter).toBe(2);
    expect(cur(nova)).toBe('c');
  });

  it('empate na mesa travada: abre o próximo dos empatados, para a vez andar', () => {
    const s = setup(game(2, { wins: 3 }), [[2, 5]], [[peca(0, 1)], [peca(1, 0)]], []);
    s.starter = 0;
    let st = run(s, 'a', { type: 'pass' }).state;
    st = run(st, 'b', { type: 'pass' }, T0).state;
    expect(st.phase).toMatchObject({ kind: 'roundOver', winners: ['a', 'b'] });
    const nova = run(st, null, { type: 'tick' }, T0 + TRAVA_MS).state;
    expect(nova.starter).toBe(1);
    expect(cur(nova)).toBe('b');
  });

  it('a partida é por vitórias de cada um, e não pelo número de rodadas jogadas', () => {
    const p = peca(2, 3);
    const base = () => setup(game(2, { wins: 3 }), [[2, 5]], [[p], [peca(4, 4)]], [peca(0, 0)]);
    // `a` bateu e ficou com 1 coroa de 3: a partida continua.
    const uma = run(base(), 'a', { type: 'play', peca: p.id, ponta: 'esq' }, T0).state;
    expect(uma.players[0].crowns).toBe(1);
    expect(run(uma, null, { type: 'tick' }, T0 + ROUND_MS).state.phase.kind).toBe('play');
    // Muitas rodadas jogadas e ninguém com as 3 coroas: a partida NÃO acaba por isso.
    const longa = base();
    longa.players[0].crowns = 1;
    longa.round = 9;
    const segue = run(run(longa, 'a', { type: 'play', peca: p.id, ponta: 'esq' }, T0).state, null, { type: 'tick' }, T0 + ROUND_MS).state;
    expect(segue.players[0].crowns).toBe(2);
    expect(segue.phase.kind).toBe('play');
    expect(segue.round).toBe(10);
    // Agora sim: esta vitória é a terceira dele, e aí acaba.
    const quase = base();
    quase.players[0].crowns = 2;
    const fim = run(quase, 'a', { type: 'play', peca: p.id, ponta: 'esq' }, T0).state;
    expect(fim.players[0].crowns).toBe(3);
    expect(run(fim, null, { type: 'tick' }, T0 + ROUND_MS).state.phase).toEqual({ kind: 'over', winners: ['a'] });
  });

  it('combinada uma vitória só, a primeira rodada já leva a partida', () => {
    const p = peca(2, 3);
    const s = setup(game(2, { wins: 1 }), [[2, 5]], [[p], [peca(4, 4)]], [peca(0, 0)]);
    const fim = run(s, 'a', { type: 'play', peca: p.id, ponta: 'esq' }, T0).state;
    const over = run(fim, null, { type: 'tick' }, T0 + ROUND_MS);
    expect(over.state.phase).toEqual({ kind: 'over', winners: ['a'] });
    expect(over.events).toContainEqual({ type: 'gameOver', winners: ['a'] });
    expect(domino.over(over.state)).toBe(true);
    expect(domino.winners(over.state)).toEqual(['a']);
    expect(domino.scores(over.state)).toEqual({ a: 1, b: 0 });
    expect(domino.nextDeadline(over.state)).toBeNull();
  });
});

describe('sair no meio', () => {
  it('as peças de quem saiu voltam para o monte e a rodada continua', () => {
    const s = setup(game(3), [[2, 5]], [[peca(1, 1)], [peca(2, 2)], [peca(3, 3)]], []);
    s.current = 1;
    const { state, events } = domino.remove(s, 'b', T0);
    expect(state.players[1].out).toBe(true);
    expect(state.players[1].hand).toHaveLength(0);
    expect(state.monte).toHaveLength(1);
    expect(events).toContainEqual({ type: 'left', player: 'b' });
    expect(cur(state)).toBe('c'); // era a vez dela: passa para o próximo
  });

  it('sobrando um só, a partida acaba com ele', () => {
    const s = setup(game(2), [[2, 5]], [[peca(1, 1)], [peca(2, 2)]], []);
    const { state } = domino.remove(s, 'b', T0);
    expect(state.phase).toEqual({ kind: 'over', winners: ['a'] });
  });

  it('as peças de quem sai enchem o monte: quem tinha passado pode comprar de novo', () => {
    const s = setup(game(3), [[2, 5]], [[peca(1, 1)], [peca(0, 1)], [peca(6, 6)]], []);
    let st = run(s, 'a', { type: 'pass' }).state;
    st = run(st, 'b', { type: 'pass' }).state;
    expect(st.passed).toEqual(['a', 'b']);
    const { state } = domino.remove(st, 'c', T0);
    expect(state.monte).toHaveLength(1);
    expect(state.passed).toEqual([]);
    expect(state.phase.kind).toBe('play');
    expect(cur(state)).toBe('a');
    // e agora a compra volta a valer
    expect(() => run(state, 'a', { type: 'pass' })).toThrow(MiniRuleError);
    expect(run(state, 'a', { type: 'draw' }).state.players[0].hand).toHaveLength(2);
  });
});

describe('o que cada aparelho vê', () => {
  it('a minha mão vem inteira; a dos outros, só a quantidade; o monte, só o tamanho', () => {
    const s = game(3);
    const v = domino.view(s, 'b', T0);
    expect(v.me).toBe('b');
    expect(v.players[1].hand).toHaveLength(s.players[1].hand.length);
    expect(v.players[0].hand).toHaveLength(0);
    expect(v.players[0].count).toBe(s.players[0].hand.length);
    expect(v.monteCount).toBe(s.monte.length);
    expect(v).not.toHaveProperty('monte');
    expect(v).not.toHaveProperty('seed');
  });

  it('o tempo que falta da festa vem calculado', () => {
    const p = peca(2, 3);
    const s = setup(game(2), [[2, 5]], [[p], [peca(4, 4)]], [peca(0, 0)]);
    const fim = run(s, 'a', { type: 'play', peca: p.id, ponta: 'esq' }, T0).state;
    expect(domino.view(fim, 'a', T0 + 800).phase.msLeft).toBe(ROUND_MS - 800);
    expect(domino.view(fim, 'a', T0 + ROUND_MS + 999).phase.msLeft).toBe(0);
  });

  it('a peça comprada pelo outro não aparece para mim', () => {
    const comprada = peca(0, 5);
    const eventos = [{ type: 'drew' as const, player: 'a', count: 1, pecas: [comprada] }];
    expect(domino.viewEvents(eventos, 'a')[0]).toHaveProperty('pecas', [comprada]);
    expect(domino.viewEvents(eventos, 'b')[0]).toHaveProperty('pecas', undefined);
  });
});

describe('computador', () => {
  const rnd = () => 0.5;

  it('escolhe a peça mais pesada que serve', () => {
    const s = setup(game(2), [[2, 5]], [[peca(0, 2), peca(5, 6), peca(1, 1)], []]);
    expect(bestPlay(s, s.players[0].hand)).toMatchObject({ peca: { a: 5, b: 6 }, ponta: 'dir' });
  });

  it('joga sozinho quando é a vez dele, e só então', () => {
    const p = peca(2, 3);
    const s = setup(game(2), [[2, 5]], [[p], [peca(4, 4)]], [peca(0, 0)]);
    const plano = dominoBotPlan(s, 'a', rnd, T0);
    expect(plano?.move).toEqual({ type: 'play', peca: p.id, ponta: 'esq' });
    expect(plano?.delayMs).toBeGreaterThan(0);
    expect(dominoBotPlan(s, 'b', rnd, T0)).toBeNull();
  });

  it('sem peça que sirva, compra; sem monte, passa', () => {
    const comMonte = setup(game(2), [[2, 5]], [[peca(1, 1)], [peca(4, 4)]], [peca(0, 0)]);
    expect(dominoBotPlan(comMonte, 'a', rnd, T0)?.move).toEqual({ type: 'draw' });
    const seco = setup(game(2), [[2, 5]], [[peca(1, 1)], [peca(4, 4)]], []);
    expect(dominoBotPlan(seco, 'a', rnd, T0)?.move).toEqual({ type: 'pass' });
  });

  it('a chave da decisão muda a cada compra, para ele pensar de novo', () => {
    const s = setup(game(2), [[2, 5]], [[peca(1, 1)], [peca(4, 4)]], [peca(0, 0), peca(0, 1)]);
    const antes = dominoBotPlan(s, 'a', rnd, T0)!.key;
    const depois = run(s, 'a', { type: 'draw' }).state;
    expect(dominoBotPlan(depois, 'a', rnd, T0)!.key).not.toBe(antes);
  });

  it('setBot marca o jogador sem mexer no resto', () => {
    const s = game(2);
    const marcado = domino.setBot(s, 'b', true);
    expect(marcado.players[1].bot).toBe(true);
    expect(marcado.players[0].bot).toBeUndefined();
    expect(s.players[1].bot).toBeUndefined();
  });

  it('uma partida inteira só de computador termina sem travar', () => {
    let s = game(4, { wins: 3 }, 123);
    let now = T0;
    for (let i = 0; i < 4000 && !domino.over(s); i++) {
      const prazo = domino.nextDeadline(s);
      if (prazo !== null) {
        now = Math.max(now, prazo);
        s = domino.reduce(s, null, { type: 'tick' }, now).state;
        continue;
      }
      const quem = s.players[s.current];
      const plano = dominoBotPlan(s, quem.id, () => 0.5, now);
      expect(plano).not.toBeNull();
      now += plano!.delayMs;
      s = domino.reduce(s, quem.id, plano!.move, now).state;
    }
    expect(domino.over(s)).toBe(true);
    expect(domino.winners(s).length).toBeGreaterThan(0);
    // Acabou porque alguém juntou as 3 vitórias — e isso leva pelo menos 3 rodadas.
    expect(Math.max(...s.players.map((p) => p.crowns))).toBeGreaterThanOrEqual(3);
    expect(s.round).toBeGreaterThanOrEqual(3);
  });
});
