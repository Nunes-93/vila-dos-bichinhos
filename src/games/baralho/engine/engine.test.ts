import { describe, expect, it } from 'vitest';
import { MiniRuleError } from '../../types';
import { bestCard, baralhoBotPlan } from './bot';
import { ANSWER_MS, BELL_MS, RESULT_MS, ROUND_MS, baralho, canPlay, isStar, makeDeck } from './engine';
import type { BMove, BState, Card } from './types';

const P = [
  { id: 'a', name: 'Ana', characterId: 'leao', colorId: 'amarelo' },
  { id: 'b', name: 'Bia', characterId: 'sapo', colorId: 'verde' },
  { id: 'c', name: 'Caio', characterId: 'raposa', colorId: 'laranja' },
];
const T0 = 1_000_000;

function game(players = 2, opts: { difficulty?: 'passos' | 'contador' | 'olho'; rounds?: number } = {}, seed = 7): BState {
  return baralho.create(P.slice(0, players), { difficulty: opts.difficulty ?? 'contador', rounds: opts.rounds ?? 1 }, seed, T0).state;
}
const card = (id: number, color: Card['color'], n: number): Card => ({ id, color, n });
/** Arruma a mesa e as mãos à mão para testar uma regra. */
function setup(s: BState, table: Card, hands: Card[][], pile: Card[] = []): BState {
  s.discard = [table];
  s.color = table.color;
  hands.forEach((h, i) => (s.players[i].hand = h));
  s.pile = pile;
  s.current = 0;
  s.phase = { kind: 'play' };
  return s;
}
const run = (s: BState, pid: string | null, move: BMove, now = T0) => baralho.reduce(s, pid, move, now);

describe('baralho e distribuição', () => {
  it('76 cartas: 4 cores × 1 a 9, duas de cada, mais 4 "Atenção!"; em Primeiros passos só até 5', () => {
    const deck = makeDeck(9);
    expect(deck).toHaveLength(76);
    expect(deck.filter((c) => c.n === 0)).toHaveLength(4);
    expect(new Set(deck.filter((c) => c.n === 0).map((c) => c.color)).size).toBe(4);
    expect(deck.filter((c) => c.color === 'azul' && c.n === 7)).toHaveLength(2);
    expect(makeDeck(5)).toHaveLength(44);
    expect(game(2, { difficulty: 'passos' }).maxN).toBe(5);
    expect(game(2, { difficulty: 'olho' }).maxN).toBe(9);
  });

  it('5 cartas para cada um, uma carta de bichinhos na mesa e o resto no monte', () => {
    const s = game(3);
    expect(s.players.map((p) => p.hand.length)).toEqual([5, 5, 5]);
    expect(s.discard).toHaveLength(1);
    expect(s.discard[0].n).toBeGreaterThan(0);
    expect(s.color).toBe(s.discard[0].color);
    expect(s.pile.length + 15 + 1).toBe(76);
  });

  it('a mesma semente dá exatamente a mesma partida', () => {
    expect(game(3, {}, 42)).toEqual(game(3, {}, 42));
    expect(game(3, {}, 42).pile).not.toEqual(game(3, {}, 43).pile);
  });
});

describe('jogar uma carta', () => {
  it('combina pela cor ou pela quantidade; "Atenção!" serve sempre', () => {
    const s = { discard: [card(1, 'azul', 4)], color: 'azul' as const };
    expect(canPlay(s, card(2, 'azul', 9))).toBe(true);
    expect(canPlay(s, card(3, 'verde', 4))).toBe(true);
    expect(canPlay(s, card(4, 'verde', 5))).toBe(false);
    expect(canPlay(s, card(5, 'vermelho', 0))).toBe(true);
  });

  it('carta que não combina, fora da vez ou que não está na mão: não vale', () => {
    const s = setup(game(), card(1, 'azul', 4), [[card(2, 'verde', 5), card(3, 'azul', 1), card(5, 'vermelho', 8)], [card(4, 'azul', 2)]]);
    expect(() => run(s, 'a', { type: 'play', card: 2 })).toThrow(MiniRuleError);
    expect(() => run(s, 'b', { type: 'play', card: 4 })).toThrow(MiniRuleError);
    expect(() => run(s, 'a', { type: 'play', card: 99 })).toThrow(MiniRuleError);
    const r = run(s, 'a', { type: 'play', card: 3 });
    expect(r.state.discard.at(-1)?.id).toBe(3);
    expect(r.state.players[r.state.current].id).toBe('b');
  });

  it('MAIS 1 / MENOS 1: mesma cor com a quantidade vizinha ganha estrela', () => {
    expect(isStar(card(1, 'azul', 4), card(2, 'azul', 5))).toBe(true);
    expect(isStar(card(1, 'azul', 4), card(2, 'azul', 3))).toBe(true);
    expect(isStar(card(1, 'azul', 4), card(2, 'verde', 5))).toBe(false);
    expect(isStar(card(1, 'azul', 4), card(2, 'azul', 6))).toBe(false);
    const s = setup(game(), card(1, 'azul', 4), [[card(2, 'azul', 5), card(3, 'verde', 1), card(5, 'verde', 2)], [card(4, 'azul', 2)]]);
    const r = run(s, 'a', { type: 'play', card: 2 });
    expect(r.state.players[0].stars).toBe(1);
    expect(r.events).toContainEqual({ type: 'played', player: 'a', card: card(2, 'azul', 5), star: true });
  });
});

describe('comprar', () => {
  it('só compra sem carta que sirva; se a comprada servir, joga ou passa', () => {
    let s = setup(game(), card(1, 'azul', 4), [[card(2, 'verde', 5), card(3, 'vermelho', 7)], [card(4, 'azul', 2)]], [card(9, 'azul', 8)]);
    s.players[0].hand.push(card(10, 'azul', 1));
    expect(() => run(s, 'a', { type: 'draw' })).toThrow(MiniRuleError);
    s = setup(s, card(1, 'azul', 4), [[card(2, 'verde', 5), card(3, 'vermelho', 7)], [card(4, 'azul', 2)]], [card(9, 'azul', 8)]);
    const drawn = run(s, 'a', { type: 'draw' }).state;
    expect(drawn.phase).toEqual({ kind: 'drawn', card: 9 });
    expect(run(drawn, 'a', { type: 'pass' }).state.players[1].id).toBe('b');
    expect(run(drawn, 'a', { type: 'play', card: 9 }).state.discard.at(-1)?.id).toBe(9);
    expect(() => run(drawn, 'a', { type: 'play', card: 2 })).toThrow(MiniRuleError);
  });

  it('comprada que não serve: a vez passa; monte vazio embaralha a mesa', () => {
    const s = setup(game(), card(1, 'azul', 4), [[card(2, 'verde', 5), card(5, 'verde', 6)], [card(4, 'azul', 2)]], []);
    s.discard = [card(7, 'vermelho', 9), card(8, 'vermelho', 3), card(1, 'azul', 4)];
    const r = run(s, 'a', { type: 'draw' });
    expect(r.events.map((e) => e.type)).toEqual(['reshuffled', 'drew']);
    expect(r.state.discard.map((c) => c.id)).toEqual([1]);
    expect(r.state.players[r.state.current].id).toBe('b');
  });
});

describe('campainha', () => {
  const oneLeft = () => setup(game(), card(1, 'azul', 4), [[card(2, 'azul', 9), card(3, 'verde', 1)], [card(4, 'azul', 2), card(6, 'verde', 8)]], [card(9, 'vermelho', 2)]);

  it('ficou com 1 carta: tocando a tempo, a vez passa', () => {
    const r = run(oneLeft(), 'a', { type: 'play', card: 2 });
    expect(r.state.phase).toEqual({ kind: 'bell', until: T0 + BELL_MS });
    const ok = run(r.state, 'a', { type: 'bell' }, T0 + 1000);
    expect(ok.state.players[0].hand).toHaveLength(1);
    expect(ok.state.players[ok.state.current].id).toBe('b');
  });

  it('sem tocar em 3 s, compra 1; tocar depois do prazo não vale', () => {
    const r = run(oneLeft(), 'a', { type: 'play', card: 2 });
    expect(() => run(r.state, 'a', { type: 'bell' }, T0 + BELL_MS + 1)).toThrow(MiniRuleError);
    expect(run(r.state, null, { type: 'tick' }, T0 + 100).state.phase.kind).toBe('bell'); // ainda não venceu
    const late = run(r.state, null, { type: 'tick' }, T0 + BELL_MS);
    expect(late.state.players[0].hand).toHaveLength(2);
    expect(late.events).toContainEqual({ type: 'drew', player: 'a', card: card(9, 'vermelho', 2), reason: 'bell' });
  });
});

describe('"Atenção!"', () => {
  const withAttention = () =>
    setup(
      game(3),
      card(1, 'azul', 4),
      [
        [card(20, 'verde', 0), card(2, 'verde', 9), card(3, 'verde', 1)],
        [card(4, 'azul', 2), card(5, 'vermelho', 6), card(6, 'vermelho', 1), card(7, 'vermelho', 2)],
        [card(8, 'laranja', 3), card(9, 'laranja', 5), card(10, 'laranja', 6), card(11, 'laranja', 7)],
      ],
      [card(30, 'azul', 3), card(31, 'azul', 5)],
    );

  it('todos respondem; quem acerta descarta a carta de mais bichinhos; depois quem jogou escolhe a cor', () => {
    const r = run(withAttention(), 'a', { type: 'play', card: 20 });
    const ph = r.state.phase;
    expect(ph.kind).toBe('attention');
    if (ph.kind !== 'attention') return;
    const right = ph.q.answer!;
    const wrong = ph.q.options.find((o) => o !== right)!;
    let s = run(r.state, 'a', { type: 'answer', choice: right }, T0 + 2500).state;
    expect(() => run(s, 'a', { type: 'answer', choice: right }, T0 + 2600)).toThrow(MiniRuleError); // uma resposta só
    s = run(s, 'b', { type: 'answer', choice: wrong }, T0 + 2700).state;
    const done = run(s, 'c', { type: 'answer', choice: right }, T0 + 2800); // todos responderam: acaba na hora
    expect(done.state.phase.kind).toBe('attentionResult');
    expect(done.events.find((e) => e.type === 'attentionResult')).toMatchObject({ correct: ['a', 'c'] });
    expect(done.state.players.map((p) => p.hand.length)).toEqual([1, 4, 3]);
    expect(done.state.players[0].hand.map((c) => c.n)).toEqual([1]); // saiu o 9
    const pick = run(done.state, null, { type: 'tick' }, T0 + 2800 + RESULT_MS).state;
    expect(pick.phase).toEqual({ kind: 'chooseColor', by: 'a' });
    expect(() => run(pick, 'b', { type: 'color', color: 'laranja' })).toThrow(MiniRuleError);
    const chosen = run(pick, 'a', { type: 'color', color: 'laranja' }, T0 + 9000).state;
    expect(chosen.color).toBe('laranja');
    expect(chosen.phase).toEqual({ kind: 'bell', until: T0 + 9000 + BELL_MS }); // ficou com 1 carta
  });

  it('o tempo acaba: vale quem respondeu', () => {
    const r = run(withAttention(), 'a', { type: 'play', card: 20 });
    const ph = r.state.phase;
    if (ph.kind !== 'attention') throw new Error();
    const s = run(r.state, 'b', { type: 'answer', choice: ph.q.answer! }, ph.showUntil + 1000).state;
    const out = run(s, null, { type: 'tick' }, ph.until);
    expect(out.events.find((e) => e.type === 'attentionResult')).toMatchObject({ correct: ['b'] });
    expect(() => run(s, 'c', { type: 'answer', choice: ph.q.answer! }, ph.until + 1)).toThrow(MiniRuleError);
    expect(ph.until - ph.showUntil).toBe(ANSWER_MS);
  });

  it('a tela não recebe a resposta certa antes da hora, nem o que os outros escolheram', () => {
    const r = run(withAttention(), 'a', { type: 'play', card: 20 });
    const ph = r.state.phase;
    if (ph.kind !== 'attention') throw new Error();
    const s = run(r.state, 'b', { type: 'answer', choice: ph.q.options[0] }, ph.showUntil).state;
    const v = baralho.view(s, 'c', ph.showUntil + 1000);
    if (v.phase.kind !== 'attention') throw new Error();
    expect(v.phase.q.answer).toBeUndefined();
    expect(v.phase.answers).toEqual({ b: '?' });
    expect(v.phase.msLeft).toBe(ANSWER_MS - 1000);
  });
});

describe('rodadas e vencedor', () => {
  it('zerou a mão: coroa; com 3 rodadas, distribui de novo e começa o próximo', () => {
    const s = setup(game(2, { rounds: 3 }), card(1, 'azul', 4), [[card(2, 'azul', 9)], [card(4, 'azul', 2), card(5, 'verde', 1)]]);
    const won = run(s, 'a', { type: 'play', card: 2 });
    expect(won.state.phase).toEqual({ kind: 'roundOver', winners: ['a'], until: T0 + ROUND_MS });
    expect(won.state.players[0].crowns).toBe(1);
    const next = run(won.state, null, { type: 'tick' }, T0 + ROUND_MS).state;
    expect(next.round).toBe(2);
    expect(next.players.map((p) => p.hand.length)).toEqual([5, 5]);
    expect(next.players[next.current].id).toBe('b');
  });

  it('fim: mais coroas; empate desempata nas estrelas; empate de novo, os dois vencem', () => {
    const end = (crowns: number[], stars: number[]) => {
      const s = setup(game(2, { rounds: 1 }), card(1, 'azul', 4), [[card(2, 'azul', 9)], [card(4, 'azul', 2), card(5, 'verde', 1)]]);
      s.players.forEach((p, i) => ((p.crowns = crowns[i]), (p.stars = stars[i])));
      const r = run(run(s, 'a', { type: 'play', card: 2 }).state, null, { type: 'tick' }, T0 + ROUND_MS);
      return baralho.winners(r.state);
    };
    expect(end([0, 0], [0, 0])).toEqual(['a']); // a ganhou a rodada
    expect(end([0, 1], [0, 0])).toEqual(['a', 'b']); // 1 × 1 coroa, 0 × 0 estrela
    expect(end([0, 1], [0, 2])).toEqual(['b']); // empate em coroas, b tem mais estrelas
  });

  it('quem sai é pulado; sobrou um, ele vence', () => {
    let s = game(3);
    s.current = 1;
    s = baralho.remove(s, 'b', T0).state;
    expect(s.players[s.current].id).toBe('c');
    expect(s.pile.length).toBeGreaterThan(0);
    const alone = baralho.remove(s, 'c', T0);
    expect(baralho.winners(alone.state)).toEqual(['a']);
  });

  it('a tela de cada um só vê a própria mão (dos outros, a quantidade) e não vê o monte', () => {
    const s = game(3);
    const v = baralho.view(s, 'b', T0);
    expect(v.players[1].hand).toHaveLength(5);
    expect(v.players[0].hand).toEqual([]);
    expect(v.players[0].count).toBe(5);
    expect('pile' in v).toBe(false);
    expect('seed' in v).toBe(false);
    expect(v.pileCount).toBe(s.pile.length);
    const ev = baralho.viewEvents([{ type: 'drew', player: 'a', card: card(1, 'azul', 1), reason: 'turn' }], 'b');
    expect(ev[0]).toMatchObject({ type: 'drew', player: 'a', card: undefined });
  });
});

describe('computador', () => {
  it('prefere a carta que dá estrela e deixa a "Atenção!" por último', () => {
    const s = setup(game(), card(1, 'azul', 4), [[card(20, 'verde', 0), card(2, 'verde', 4), card(3, 'azul', 5), card(5, 'azul', 9)], []]);
    expect(bestCard(s, s.players[0].hand)?.id).toBe(3);
    s.players[0].hand = [card(20, 'verde', 0), card(2, 'verde', 4)];
    expect(bestCard(s, s.players[0].hand)?.id).toBe(2);
    s.players[0].hand = [card(20, 'verde', 0), card(6, 'verde', 9)];
    expect(bestCard(s, s.players[0].hand)?.id).toBe(20);
  });

  it('joga com 1 a 2 s de atraso e erra de propósito ~10% das perguntas', () => {
    const s = game(3);
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const plan = baralhoBotPlan(s, s.players[s.current].id, rnd, T0)!;
    expect(plan.delayMs).toBeGreaterThanOrEqual(1000);
    expect(plan.delayMs).toBeLessThanOrEqual(2000);
    const q = setup(game(3), card(1, 'azul', 4), [[card(20, 'verde', 0), card(2, 'verde', 9)], [card(4, 'azul', 2)], [card(8, 'laranja', 3)]]);
    const att = run(q, 'a', { type: 'play', card: 20 }).state;
    const ph = att.phase;
    if (ph.kind !== 'attention') throw new Error();
    let wrong = 0;
    for (let i = 0; i < 2000; i++) {
      const p = baralhoBotPlan(att, 'b', rnd, T0)!;
      if (p.move.type === 'answer' && p.move.choice !== ph.q.answer) wrong++;
    }
    expect(wrong / 2000).toBeGreaterThan(0.06);
    expect(wrong / 2000).toBeLessThan(0.14);
  });

  it('partidas inteiras só com o computador terminam, sem erro, em todas as dificuldades', () => {
    for (const difficulty of ['passos', 'contador', 'olho'] as const) {
      for (let seed = 1; seed <= 15; seed++) {
        let s = baralho.create(P.slice(0, 2 + (seed % 2)), { difficulty, rounds: 3 }, seed, T0).state;
        let now = T0;
        let r = seed;
        const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647);
        for (let guard = 0; guard < 5000 && !baralho.over(s); guard++) {
          const plans = s.players.filter((p) => !p.out).map((p) => ({ p, plan: baralhoBotPlan(s, p.id, rnd, now) })).filter((x) => x.plan);
          const deadline = baralho.nextDeadline(s);
          const soonest = plans.sort((x, y) => x.plan!.delayMs - y.plan!.delayMs)[0];
          if (soonest && (deadline === null || now + soonest.plan!.delayMs < deadline)) {
            now += soonest.plan!.delayMs;
            try {
              s = baralho.reduce(s, soonest.p.id, soonest.plan!.move, now).state;
            } catch (e) {
              if (!(e instanceof MiniRuleError)) throw e; // jogada atrasada (ex.: campainha esquecida)
              if (deadline !== null) s = baralho.reduce(s, null, { type: 'tick' }, (now = Math.max(now, deadline))).state;
            }
          } else if (deadline !== null) {
            now = Math.max(now, deadline);
            s = baralho.reduce(s, null, { type: 'tick' }, now).state;
          } else throw new Error(`travou em ${s.phase.kind}`);
          const all = [...s.pile, ...s.discard, ...s.players.flatMap((p) => p.hand)];
          expect(all.length).toBe(makeDeck(s.maxN).length); // nenhuma carta some nem aparece
        }
        expect(baralho.over(s)).toBe(true);
        expect(baralho.winners(s).length).toBeGreaterThan(0);
      }
    }
  }, 60000);
});
