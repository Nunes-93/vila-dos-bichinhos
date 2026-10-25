import { describe, expect, it } from 'vitest';
import { MiniRuleError } from '../../types';
import { bestCard, baralhoBotPlan, favoriteColor } from './bot';
import { BELL_MS, HAND_SIZE, ROUND_MS, baralho, canPlay, makeDeck } from './engine';
import type { Act, BColor, BMove, BState, Card } from './types';

const P = [
  { id: 'a', name: 'Ana', characterId: 'leao', colorId: 'amarelo' },
  { id: 'b', name: 'Bia', characterId: 'sapo', colorId: 'verde' },
  { id: 'c', name: 'Caio', characterId: 'raposa', colorId: 'laranja' },
];
const T0 = 1_000_000;

function game(players = 2, opts: { difficulty?: 'passos' | 'contador' | 'olho'; rounds?: number } = {}, seed = 7): BState {
  return baralho.create(P.slice(0, players), { difficulty: opts.difficulty ?? 'contador', rounds: opts.rounds ?? 1 }, seed, T0).state;
}
let next = 1000;
const num = (color: BColor, n: number): Card => ({ id: next++, color, n });
const act = (color: BColor | null, a: Act): Card => ({ id: next++, color, n: -1, act: a });
/** Arruma a mesa e as mãos à mão para testar uma regra. */
function setup(s: BState, table: Card, hands: Card[][], pile: Card[] = []): BState {
  s.discard = [table];
  s.color = table.color ?? 'azul';
  hands.forEach((h, i) => (s.players[i].hand = h));
  s.pile = pile;
  s.current = 0;
  s.direction = 1;
  s.phase = { kind: 'play' };
  return s;
}
const run = (s: BState, pid: string | null, move: BMove, now = T0) => baralho.reduce(s, pid, move, now);
const cur = (s: BState) => s.players[s.current].id;
const filler = () => [num('vermelho', 9), num('vermelho', 8), num('vermelho', 7)];

describe('baralho e distribuição', () => {
  it('108 cartas como no UNO: por cor um 0, dois de 1 a 9, dois Pular, Inverter e +2; mais 4 Coringas e 4 +4', () => {
    const deck = makeDeck(9);
    expect(deck).toHaveLength(108);
    expect(deck.filter((c) => c.color === 'azul' && c.n === 0)).toHaveLength(1);
    expect(deck.filter((c) => c.color === 'verde' && c.n === 7)).toHaveLength(2);
    for (const a of ['pular', 'inverter', 'mais2'] as Act[]) expect(deck.filter((c) => c.act === a)).toHaveLength(8);
    expect(deck.filter((c) => c.act === 'coringa' && c.color === null)).toHaveLength(4);
    expect(deck.filter((c) => c.act === 'mais4' && c.color === null)).toHaveLength(4);
    expect(makeDeck(5)).toHaveLength(76); // Primeiros passos: números de 0 a 5
    expect(game(2, { difficulty: 'passos' }).maxN).toBe(5);
  });

  it('7 cartas para cada um e uma carta de número na mesa', () => {
    const s = game(3);
    expect(s.players.map((p) => p.hand.length)).toEqual([HAND_SIZE, HAND_SIZE, HAND_SIZE]);
    expect(s.discard[0].act).toBeUndefined();
    expect(s.color).toBe(s.discard[0].color);
    expect(s.pile.length + 3 * HAND_SIZE + 1).toBe(108);
  });

  it('a mesma semente dá exatamente a mesma partida', () => {
    expect(game(3, {}, 42)).toEqual(game(3, {}, 42));
    expect(game(3, {}, 42).pile).not.toEqual(game(3, {}, 43).pile);
  });
});

describe('o que combina', () => {
  it('mesma cor, mesmo número ou mesmo símbolo; Coringa sempre', () => {
    const s = { discard: [num('azul', 4)], color: 'azul' as const };
    expect(canPlay(s, num('azul', 9), [])).toBe(true);
    expect(canPlay(s, num('verde', 4), [])).toBe(true);
    expect(canPlay(s, num('verde', 5), [])).toBe(false);
    expect(canPlay(s, act('verde', 'pular'), [])).toBe(false);
    expect(canPlay(s, act('azul', 'pular'), [])).toBe(true);
    expect(canPlay({ discard: [act('azul', 'mais2')], color: 'azul' }, act('vermelho', 'mais2'), [])).toBe(true);
    expect(canPlay(s, act(null, 'coringa'), [])).toBe(true);
  });

  it('+4 só quando a mão não tem nenhuma carta da cor da mesa', () => {
    const s = { discard: [num('azul', 4)], color: 'azul' as const };
    const four = act(null, 'mais4');
    expect(canPlay(s, four, [four, num('verde', 1)])).toBe(true);
    expect(canPlay(s, four, [four, num('azul', 1)])).toBe(false);
  });

  it('carta que não combina, fora da vez ou que não está na mão: não vale', () => {
    const bad = num('verde', 5);
    const good = num('azul', 1);
    const s = setup(game(), num('azul', 4), [[bad, good, ...filler()], [num('azul', 2)]]);
    expect(() => run(s, 'a', { type: 'play', card: bad.id })).toThrow(MiniRuleError);
    expect(() => run(s, 'b', { type: 'play', card: s.players[1].hand[0].id })).toThrow(MiniRuleError);
    expect(() => run(s, 'a', { type: 'play', card: 99999 })).toThrow(MiniRuleError);
    const r = run(s, 'a', { type: 'play', card: good.id });
    expect(r.state.discard.at(-1)?.id).toBe(good.id);
    expect(cur(r.state)).toBe('b');
  });
});

describe('cartas de ação', () => {
  it('Pular: o próximo perde a vez', () => {
    const skip = act('azul', 'pular');
    const s = setup(game(3), num('azul', 4), [[skip, ...filler()], filler(), filler()]);
    const r = run(s, 'a', { type: 'play', card: skip.id });
    expect(r.events).toContainEqual({ type: 'skipped', player: 'b' });
    expect(cur(r.state)).toBe('c');
  });

  it('Inverter: muda o sentido; com 2 jogadores, é como pular', () => {
    const rev = act('azul', 'inverter');
    const s3 = setup(game(3), num('azul', 4), [[rev, ...filler()], filler(), filler()]);
    const r3 = run(s3, 'a', { type: 'play', card: rev.id });
    expect(r3.state.direction).toBe(-1);
    expect(cur(r3.state)).toBe('c');
    const rev2 = act('azul', 'inverter');
    const s2 = setup(game(2), num('azul', 4), [[rev2, ...filler()], filler()]);
    expect(cur(run(s2, 'a', { type: 'play', card: rev2.id }).state)).toBe('a');
  });

  it('+2: o próximo compra 2 e perde a vez', () => {
    const two = act('azul', 'mais2');
    const s = setup(game(3), num('azul', 4), [[two, ...filler()], filler(), filler()], [num('verde', 1), num('verde', 2), num('verde', 3)]);
    const r = run(s, 'a', { type: 'play', card: two.id });
    expect(r.state.players[1].hand).toHaveLength(5);
    expect(r.events).toContainEqual(expect.objectContaining({ type: 'drew', player: 'b', count: 2, reason: 'mais2' }));
    expect(cur(r.state)).toBe('c');
  });

  it('Coringa e +4: escolhe a cor; no +4 o próximo compra 4 e perde a vez', () => {
    const wild = act(null, 'coringa');
    const s = setup(game(3), num('azul', 4), [[wild, ...filler()], filler(), filler()]);
    const r = run(s, 'a', { type: 'play', card: wild.id });
    expect(r.state.phase).toMatchObject({ kind: 'chooseColor', by: 'a' });
    expect(() => run(r.state, 'b', { type: 'color', color: 'verde' })).toThrow(MiniRuleError);
    const c = run(r.state, 'a', { type: 'color', color: 'verde' });
    expect(c.state.color).toBe('verde');
    expect(cur(c.state)).toBe('b');
    const four = act(null, 'mais4');
    const s4 = setup(game(3), num('azul', 4), [[four, ...filler()], filler(), filler()], Array.from({ length: 6 }, (_, i) => num('verde', i)));
    const p4 = run(run(s4, 'a', { type: 'play', card: four.id }).state, 'a', { type: 'color', color: 'laranja' });
    expect(p4.state.players[1].hand).toHaveLength(7);
    expect(cur(p4.state)).toBe('c');
  });
});

describe('comprar', () => {
  it('compra 1; se servir, joga ou passa; se não servir, a vez passa', () => {
    const fits = num('azul', 8);
    const s = setup(game(), num('azul', 4), [[num('verde', 5), num('vermelho', 7)], filler()], [fits]);
    const drawn = run(s, 'a', { type: 'draw' }).state;
    expect(drawn.phase).toEqual({ kind: 'drawn', card: fits.id });
    expect(cur(run(drawn, 'a', { type: 'pass' }).state)).toBe('b');
    expect(run(drawn, 'a', { type: 'play', card: fits.id }).state.discard.at(-1)?.id).toBe(fits.id);
    const s2 = setup(game(), num('azul', 4), [[num('verde', 5), num('vermelho', 7)], filler()], [num('vermelho', 1)]);
    expect(cur(run(s2, 'a', { type: 'draw' }).state)).toBe('b');
  });

  it('monte vazio embaralha a mesa', () => {
    const s = setup(game(), num('azul', 4), [[num('verde', 5), num('verde', 6)], filler()], []);
    const tableTop = num('azul', 4);
    s.discard = [num('vermelho', 9), num('vermelho', 3), tableTop];
    const r = run(s, 'a', { type: 'draw' });
    expect(r.events.map((e) => e.type)).toEqual(['reshuffled', 'drew']);
    expect(r.state.discard.map((c) => c.id)).toEqual([tableTop.id]);
  });
});

describe('campainha ("UNO!")', () => {
  const oneLeft = () => {
    const play = num('azul', 9);
    return { play, s: setup(game(), num('azul', 4), [[play, num('verde', 1)], filler()], [num('vermelho', 2), num('vermelho', 3)]) };
  };

  it('ficou com 1 carta: tocando a tempo, a vez passa', () => {
    const { play, s } = oneLeft();
    const r = run(s, 'a', { type: 'play', card: play.id });
    expect(r.state.phase).toMatchObject({ kind: 'bell', until: T0 + BELL_MS });
    const ok = run(r.state, 'a', { type: 'bell' }, T0 + 1000);
    expect(ok.state.players[0].hand).toHaveLength(1);
    expect(cur(ok.state)).toBe('b');
  });

  it('esqueceu: compra 2; tocar depois do prazo não vale', () => {
    const { play, s } = oneLeft();
    const r = run(s, 'a', { type: 'play', card: play.id });
    expect(() => run(r.state, 'a', { type: 'bell' }, T0 + BELL_MS + 1)).toThrow(MiniRuleError);
    const late = run(r.state, null, { type: 'tick' }, T0 + BELL_MS);
    expect(late.state.players[0].hand).toHaveLength(3);
    expect(cur(late.state)).toBe('b');
  });
});

describe('rodadas, saídas e telas', () => {
  it('zerou a mão: coroa; com 3 rodadas, distribui de novo', () => {
    const last = num('azul', 9);
    const s = setup(game(2, { rounds: 3 }), num('azul', 4), [[last], filler()]);
    const won = run(s, 'a', { type: 'play', card: last.id });
    expect(won.state.phase).toEqual({ kind: 'roundOver', winners: ['a'], until: T0 + ROUND_MS });
    const nxt = run(won.state, null, { type: 'tick' }, T0 + ROUND_MS).state;
    expect(nxt.round).toBe(2);
    expect(nxt.players.map((p) => p.hand.length)).toEqual([7, 7]);
    expect(cur(nxt)).toBe('b');
  });

  it('fim: mais coroas vence; empate, os dois vencem', () => {
    const end = (crowns: number[]) => {
      const last = num('azul', 9);
      const s = setup(game(2, { rounds: 1 }), num('azul', 4), [[last], filler()]);
      s.players.forEach((p, i) => (p.crowns = crowns[i]));
      return baralho.winners(run(run(s, 'a', { type: 'play', card: last.id }).state, null, { type: 'tick' }, T0 + ROUND_MS).state);
    };
    expect(end([0, 0])).toEqual(['a']);
    expect(end([0, 1])).toEqual(['a', 'b']);
  });

  it('quem sai é pulado; sobrou um, ele vence', () => {
    let s = game(3);
    s.current = 1;
    s = baralho.remove(s, 'b', T0).state;
    expect(cur(s)).toBe('c');
    expect(baralho.winners(baralho.remove(s, 'c', T0).state)).toEqual(['a']);
  });

  it('cada tela só vê a própria mão (dos outros, a quantidade) e não vê o monte', () => {
    const s = game(3);
    const v = baralho.view(s, 'b', T0);
    expect(v.players[1].hand).toHaveLength(7);
    expect(v.players[0].hand).toEqual([]);
    expect(v.players[0].count).toBe(7);
    expect('pile' in v).toBe(false);
    expect('seed' in v).toBe(false);
    const ev = baralho.viewEvents([{ type: 'drew', player: 'a', count: 1, cards: [num('azul', 1)], reason: 'turn' }], 'b');
    expect(ev[0]).toMatchObject({ type: 'drew', player: 'a', count: 1, cards: undefined });
  });
});

describe('computador', () => {
  it('prefere número da cor da mesa e guarda os coringas; escolhe a cor que mais tem', () => {
    const s = setup(game(), num('azul', 4), [[act(null, 'coringa'), act('azul', 'mais2'), num('azul', 2), num('verde', 4)], filler()]);
    expect(bestCard(s, s.players[0].hand)?.n).toBe(2);
    const wildOnly = [act(null, 'mais4'), act(null, 'coringa'), num('vermelho', 1)];
    expect(bestCard(s, wildOnly)?.act).toBe('coringa');
    expect(favoriteColor([num('verde', 1), num('verde', 2), num('azul', 3)])).toBe('verde');
  });

  it('joga com 1 a 2 s de atraso', () => {
    const s = game(3);
    const plan = baralhoBotPlan(s, cur(s), () => 0.5, T0)!;
    expect(plan.delayMs).toBeGreaterThanOrEqual(1000);
    expect(plan.delayMs).toBeLessThanOrEqual(2000);
  });

  it('partidas inteiras só com o computador terminam, sem erro, em todas as dificuldades', () => {
    for (const difficulty of ['passos', 'contador', 'olho'] as const) {
      for (let seed = 1; seed <= 15; seed++) {
        let s = baralho.create(P.slice(0, 2 + (seed % 2)), { difficulty, rounds: 3 }, seed, T0).state;
        let now = T0;
        let r = seed;
        const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647);
        for (let guard = 0; guard < 6000 && !baralho.over(s); guard++) {
          const plans = s.players.filter((p) => !p.out).map((p) => ({ p, plan: baralhoBotPlan(s, p.id, rnd, now) })).filter((x) => x.plan);
          const deadline = baralho.nextDeadline(s);
          const soonest = plans.sort((x, y) => x.plan!.delayMs - y.plan!.delayMs)[0];
          if (soonest && (deadline === null || now + soonest.plan!.delayMs < deadline)) {
            now += soonest.plan!.delayMs;
            try {
              s = baralho.reduce(s, soonest.p.id, soonest.plan!.move, now).state;
            } catch (e) {
              if (!(e instanceof MiniRuleError)) throw e; // campainha esquecida (chegou tarde)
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
