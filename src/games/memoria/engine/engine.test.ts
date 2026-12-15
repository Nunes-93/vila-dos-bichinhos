import { describe, expect, it } from 'vitest';
import type { Difficulty } from '../../ids';
import { MiniRuleError } from '../../types';
import { memoriaBotPlan } from './bot';
import { MISS_MS, PAIR_MS, boardShape, memoria, pairCount } from './engine';
import { PAIRS, type MCard, type MMove, type MState, type Motif } from './types';

const P = [
  { id: 'a', name: 'Ana', characterId: 'leao', colorId: 'amarelo' },
  { id: 'b', name: 'Bia', characterId: 'sapo', colorId: 'verde' },
  { id: 'c', name: 'Caio', characterId: 'raposa', colorId: 'laranja' },
];
const T0 = 1_000_000;

const run = (s: MState, pid: string | null, move: MMove, now = T0) => memoria.reduce(s, pid, move, now);
const make = (difficulty: Difficulty = 'passos', n = 3, seed = 7): MState =>
  memoria.create(P.slice(0, n), { difficulty, rounds: 1 }, seed, T0).state;
/** As duas cartas do par `i`. */
const pairOf = (s: MState, i: number): MCard[] => s.cards.filter((c) => c.pair === i);
const whoseTurn = (s: MState): string => s.players[s.current].id;
/** Vira as duas cartas pedidas na vez de quem está jogando. */
function flipTwo(s: MState, a: number, b: number, now = T0): MState {
  const pid = whoseTurn(s);
  const first = run(s, pid, { type: 'flip', card: a }, now).state;
  return run(first, pid, { type: 'flip', card: b }, now + 500).state;
}

describe('tabuleiro da Memória', () => {
  it('as duas cartas do par são iguais, e nenhuma figura aparece em dois pares', () => {
    for (const difficulty of ['passos', 'contador', 'olho'] as const) {
      const s = make(difficulty);
      const pairs = PAIRS[difficulty];
      expect(pairCount(difficulty)).toBe(pairs);
      expect(s.cards).toHaveLength(pairs * 2);
      const motifs = new Set<Motif>();
      for (let i = 0; i < pairs; i++) {
        const [x, y] = pairOf(s, i);
        expect(pairOf(s, i)).toHaveLength(2);
        // Iguaizinhas: mesma figura e mesma cor (nada de casar coisas diferentes).
        expect(x.face).toEqual(y.face);
        expect(motifs.has(x.face.motif)).toBe(false);
        motifs.add(x.face.motif);
      }
    }
  });

  it('o nível é o tamanho do tabuleiro: 12, 18 ou 24 cartas, em fileiras certinhas', () => {
    const sizes: Record<Difficulty, number> = { passos: 12, contador: 18, olho: 24 };
    for (const d of ['passos', 'contador', 'olho'] as const) {
      const s = make(d);
      expect(s.cards).toHaveLength(sizes[d]);
      expect(boardShape(PAIRS[d])).toEqual({ cols: sizes[d] > 18 ? 8 : 6, rows: sizes[d] / (sizes[d] > 18 ? 8 : 6) });
      expect(s.cols * s.rows).toBe(s.cards.length);
    }
  });

  it('a mesma semente dá o mesmo tabuleiro; sementes diferentes, tabuleiros diferentes', () => {
    expect(make('contador', 3, 42)).toEqual(make('contador', 3, 42));
    const key = (s: MState) => s.cards.map((c) => c.face.motif).join();
    expect(key(make('contador', 3, 42))).not.toBe(key(make('contador', 3, 43)));
  });

  it('são de 2 a 4 jogadores', () => {
    expect(() => memoria.create(P.slice(0, 1), { difficulty: 'passos', rounds: 1 }, 1, T0)).toThrow(MiniRuleError);
  });

  it('quem começa vem de fora (sorteado por quem abre a partida)', () => {
    expect(memoria.create(P, { difficulty: 'passos', rounds: 1, first: 2 }, 3, T0).state.current).toBe(2);
  });
});

describe('virar as cartas', () => {
  it('achou o par: fica com ele, ganha um ponto e joga de novo', () => {
    const s = make();
    const pid = whoseTurn(s);
    const [x, y] = pairOf(s, 3);
    const r1 = run(s, pid, { type: 'flip', card: x.id }, T0);
    expect(r1.events).toContainEqual({ type: 'flipped', player: pid, card: x });
    expect(r1.state.phase.kind).toBe('look'); // ainda falta a segunda
    const r2 = run(r1.state, pid, { type: 'flip', card: y.id }, T0 + 500);
    expect(r2.events).toContainEqual({ type: 'pair', player: pid, cards: [x.id, y.id], motif: x.face.motif });
    expect(r2.state.phase).toMatchObject({ kind: 'pair', by: pid, motif: x.face.motif, until: T0 + 500 + PAIR_MS });
    expect(r2.state.players.find((p) => p.id === pid)!.pairs).toBe(1);
    expect(pairOf(r2.state, 3).every((c) => c.found === pid)).toBe(true);
    // Antes do prazo não muda nada; depois, joga de novo (continua a mesma vez).
    expect(run(r2.state, null, { type: 'tick' }, T0 + 600).state.phase.kind).toBe('pair');
    const after = run(r2.state, null, { type: 'tick' }, T0 + 500 + PAIR_MS).state;
    expect(after.phase.kind).toBe('look');
    expect(whoseTurn(after)).toBe(pid);
    expect(after.up).toEqual([]);
  });

  it('não era par: as duas voltam para baixo e a vez passa', () => {
    const s = make();
    const pid = whoseTurn(s);
    const x = pairOf(s, 0)[0];
    const y = pairOf(s, 1)[0];
    const r = flipTwo(s, x.id, y.id);
    expect(r.phase).toMatchObject({ kind: 'miss', by: pid, cards: [x.id, y.id], until: T0 + 500 + MISS_MS });
    // Enquanto estão à mostra, todo mundo vê as duas (é a hora de decorar).
    const open = memoria.view(r, 'c', T0 + 600).cards.filter((c) => c.face);
    expect(open.map((c) => c.id).sort()).toEqual([x.id, y.id].sort());
    const back = memoria.reduce(r, null, { type: 'tick' }, T0 + 500 + MISS_MS);
    expect(back.events).toContainEqual({ type: 'hid', cards: [x.id, y.id] });
    expect(back.state.up).toEqual([]);
    expect(memoria.view(back.state, 'c', T0).cards.every((c) => !c.face)).toBe(true);
    expect(whoseTurn(back.state)).not.toBe(pid);
    expect(back.state.players.every((p) => p.pairs === 0)).toBe(true);
  });

  it('fora da vez, carta repetida e carta que já é de alguém não valem', () => {
    const s = make();
    const pid = whoseTurn(s);
    const other = s.players.find((p) => p.id !== pid)!.id;
    const [x, y] = pairOf(s, 2);
    expect(() => run(s, other, { type: 'flip', card: x.id })).toThrow(MiniRuleError);
    expect(() => run(s, pid, { type: 'flip', card: 999 })).toThrow(MiniRuleError);
    const r1 = run(s, pid, { type: 'flip', card: x.id }).state;
    expect(() => run(r1, pid, { type: 'flip', card: x.id })).toThrow(MiniRuleError);
    const r2 = run(r1, pid, { type: 'flip', card: y.id }, T0 + 500).state;
    // Durante a festa do par ninguém vira nada.
    expect(() => run(r2, pid, { type: 'flip', card: pairOf(r2, 4)[0].id }, T0 + 600)).toThrow(MiniRuleError);
    const look = run(r2, null, { type: 'tick' }, T0 + 500 + PAIR_MS).state;
    expect(() => run(look, pid, { type: 'flip', card: x.id }, T0 + 9000)).toThrow(MiniRuleError);
  });
});

describe('o que cada aparelho vê', () => {
  it('carta virada para baixo vai sem a frente, e a memória do computador nunca sai do anfitrião', () => {
    const s = make('olho', 3, 11);
    const v = memoria.view(s, 'a', T0);
    expect(v.cards).toHaveLength(s.cards.length);
    expect(v.cards.every((c) => c.face === null)).toBe(true);
    expect(v.left).toBe(PAIRS.olho);
    expect(JSON.stringify(v)).not.toContain('memory');
    expect(JSON.stringify(v)).not.toContain('seed');
    const open = flipTwo(s, pairOf(s, 1)[0].id, pairOf(s, 1)[1].id);
    // Par achado: fica à mostra para todo mundo, com o nome de quem achou.
    for (const who of ['a', 'b', 'c', null]) {
      const vw = memoria.view(open, who, T0 + 600);
      expect(vw.cards.filter((c) => c.face).map((c) => c.found)).toEqual([whoseTurn(s), whoseTurn(s)]);
      expect(vw.left).toBe(PAIRS.olho - 1);
    }
  });

  it('só o computador guarda o que apareceu (a criança não tem memória no estado)', () => {
    const s = memoria.create([{ ...P[0] }, { ...P[1], bot: true }], { difficulty: 'contador', rounds: 1 }, 5, T0).state;
    const r = run(s, whoseTurn(s), { type: 'flip', card: s.cards[0].id }).state;
    expect(Object.keys(r.memory).every((id) => id === 'b')).toBe(true);
  });
});

describe('fim, saídas e computador', () => {
  /** Deixa só o último par no tabuleiro, com os pontos já marcados. */
  function almostOver(pairs: Record<string, number>, seed = 3): MState {
    const s = make('passos', 3, seed);
    const last = PAIRS.passos - 1;
    for (const c of s.cards) if (c.pair !== last) c.found = 'a';
    for (const p of s.players) p.pairs = pairs[p.id] ?? 0;
    return s;
  }

  it('esvaziou o tabuleiro: vence quem tem mais pares', () => {
    const s = almostOver({ a: 2, b: 1, c: 0 });
    const [x, y] = pairOf(s, PAIRS.passos - 1);
    const r = flipTwo(s, x.id, y.id);
    expect(r.phase.kind).toBe('pair'); // a festa do último par vem antes do pódio
    const over = run(r, null, { type: 'tick' }, T0 + 500 + PAIR_MS);
    expect(over.state.phase.kind).toBe('over');
    expect(over.events).toContainEqual({ type: 'gameOver', winners: ['a'] });
    expect(memoria.scores(over.state).a).toBe(3);
  });

  it('empate em pares: todos esses vencem', () => {
    const s = almostOver({ a: 3, b: 2, c: 0 });
    s.current = 1; // a Bia acha o último par e empata com a Ana
    const [x, y] = pairOf(s, PAIRS.passos - 1);
    const over = run(flipTwo(s, x.id, y.id), null, { type: 'tick' }, T0 + 500 + PAIR_MS).state;
    expect(memoria.winners(over).sort()).toEqual(['a', 'b']);
  });

  it('quem sai no meio da jogada devolve a carta e a vez passa; sobrou um, acaba', () => {
    const s = make();
    const pid = whoseTurn(s);
    const one = run(s, pid, { type: 'flip', card: s.cards[0].id }).state;
    const left = memoria.remove(one, pid, T0 + 100);
    expect(left.events).toContainEqual({ type: 'left', player: pid });
    expect(left.state.up).toEqual([]);
    expect(left.state.players.find((p) => p.id === pid)!.out).toBe(true);
    expect(whoseTurn(left.state)).not.toBe(pid);
    const others = left.state.players.filter((p) => !p.out).map((p) => p.id);
    const alone = memoria.remove(left.state, others[0], T0 + 200).state;
    expect(alone.phase.kind).toBe('over');
    expect(memoria.winners(alone)).toEqual([others[1]]);
  });

  it('o computador vira o par de que lembra, e explora o que ainda não viu', () => {
    const s = make('contador', 2, 9);
    s.players[1].bot = true;
    s.current = 1;
    const [x, y] = pairOf(s, 5);
    s.memory.b = { [x.id]: x.face.motif, [y.id]: y.face.motif };
    const steady = () => 0.5; // nem erra de propósito, nem sorteia nada estranho
    const first = memoriaBotPlan(s, 'b', steady)!;
    expect([x.id, y.id]).toContain((first.move as { card: number }).card);
    const after = run(s, 'b', first.move).state;
    const second = memoriaBotPlan(after, 'b', steady)!;
    expect((second.move as { card: number }).card).toBe((first.move as { card: number }).card === x.id ? y.id : x.id);
    expect(second.key).not.toBe(first.key); // decisão nova (o anfitrião marca outro tempo)
    expect(second.delayMs).toBeGreaterThanOrEqual(900);
    // Sem memória nenhuma, vira uma carta que ninguém sabe o que é.
    const blank = { ...s, memory: {} };
    const plan = memoriaBotPlan(blank, 'b', steady)!;
    expect(blank.cards.some((c) => c.id === (plan.move as { card: number }).card)).toBe(true);
    // Fora da vez (ou tendo saído) o computador não faz nada.
    expect(memoriaBotPlan(s, 'a', steady)).toBeNull();
    expect(memoriaBotPlan({ ...s, players: s.players.map((p) => (p.id === 'b' ? { ...p, out: true } : p)) }, 'b', steady)).toBeNull();
  });

  it('partidas inteiras só com o computador terminam, em todos os tamanhos', () => {
    for (const difficulty of ['passos', 'contador', 'olho'] as const) {
      for (let seed = 1; seed <= 12; seed++) {
        let s = memoria.create(P.slice(0, 2 + (seed % 2)).map((p) => ({ ...p, bot: true })), { difficulty, rounds: 1 }, seed, T0).state;
        let now = T0;
        let r = seed;
        const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647);
        for (let guard = 0; guard < 6000 && !memoria.over(s); guard++) {
          const deadline = memoria.nextDeadline(s);
          const plans = s.players.filter((p) => !p.out).map((p) => ({ id: p.id, plan: memoriaBotPlan(s, p.id, rnd) })).filter((x) => x.plan);
          const soonest = plans.sort((x, y) => x.plan!.delayMs - y.plan!.delayMs)[0];
          if (soonest && (deadline === null || now + soonest.plan!.delayMs < deadline)) {
            now += soonest.plan!.delayMs;
            s = memoria.reduce(s, soonest.id, soonest.plan!.move, now).state;
          } else if (deadline !== null) {
            now = Math.max(now, deadline);
            s = memoria.reduce(s, null, { type: 'tick' }, now).state;
          } else throw new Error(`travou em ${s.phase.kind}`);
        }
        expect(memoria.over(s)).toBe(true);
        expect(s.cards.every((c) => c.found)).toBe(true);
        expect(Object.values(memoria.scores(s)).reduce((t, n) => t + n, 0)).toBe(PAIRS[difficulty]);
        expect(memoria.winners(s).length).toBeGreaterThan(0);
      }
    }
  }, 60000);
});
