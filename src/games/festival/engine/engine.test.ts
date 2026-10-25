import { describe, expect, it } from 'vitest';
import { MiniRuleError } from '../../types';
import { festivalBotPlan } from './bot';
import { DRAWS, DRAW_MS, EQUAL, INTRO_MS, REVEAL_MS, festival, points } from './engine';
import { COMPETE, COOPERATE, type FMove, type FState, type Game, type Kind } from './types';

const P = [
  { id: 'a', name: 'Ana', characterId: 'leao', colorId: 'amarelo' },
  { id: 'b', name: 'Bia', characterId: 'sapo', colorId: 'verde' },
  { id: 'c', name: 'Caio', characterId: 'raposa', colorId: 'laranja' },
];
const T0 = 1_000_000;
const run = (s: FState, pid: string | null, move: FMove, now = T0) => festival.reduce(s, pid, move, now);

/** Começa direto num minijogo (pula a apresentação). */
function playing<K extends Kind>(kind: K, n = 3, difficulty: 'passos' | 'contador' | 'olho' = 'contador', seed = 3): { s: FState; g: Extract<Game, { kind: K }> } {
  const s0 = festival.create(P.slice(0, n), { difficulty, rounds: 8 }, seed, T0).state;
  s0.phase = { kind: 'intro', game: kind, until: T0 };
  const s = run(s0, null, { type: 'tick' }, T0).state;
  if (s.phase.kind !== 'play' || s.phase.game.kind !== kind) throw new Error('não começou');
  return { s, g: s.phase.game as Extract<Game, { kind: K }> };
}
const gameOf = (s: FState) => (s.phase.kind === 'play' || s.phase.kind === 'reveal' ? s.phase.game : null);

describe('rodadas do Festival', () => {
  it('8 rodadas: os 4 de competir uma vez cada, 4 de cooperar, nunca o mesmo duas vezes seguidas', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = festival.create(P, { difficulty: 'passos', rounds: 8 }, seed, T0).state;
      expect(s.order).toHaveLength(8);
      expect(COMPETE.every((k) => s.order.filter((x) => x === k).length === 1)).toBe(true);
      expect(s.order.filter((k) => COOPERATE.includes(k))).toHaveLength(4);
      s.order.forEach((k, i) => i && expect(k).not.toBe(s.order[i - 1]));
    }
  });

  it('apresentação -> minijogo -> resultado -> próxima rodada, pelos prazos', () => {
    let s = festival.create(P, { difficulty: 'contador', rounds: 8 }, 5, T0).state;
    expect(s.phase).toMatchObject({ kind: 'intro', game: s.order[0], until: T0 + INTRO_MS });
    s = run(s, null, { type: 'tick' }, T0 + 100).state;
    expect(s.phase.kind).toBe('intro'); // ainda não deu o tempo
    s = run(s, null, { type: 'tick' }, T0 + INTRO_MS).state;
    expect(s.phase.kind).toBe('play');
    const until = (s.phase as { until: number }).until;
    s = run(s, null, { type: 'tick' }, until).state;
    if (s.phase.kind === 'play') s = run(s, null, { type: 'tick' }, (s.phase as { until: number }).until).state; // bingo: próxima quantidade
    while (s.phase.kind === 'play') s = run(s, null, { type: 'tick' }, festival.nextDeadline(s)!).state;
    expect(s.phase.kind).toBe('reveal');
    s = run(s, null, { type: 'tick' }, festival.nextDeadline(s)!).state;
    expect(s.round).toBe(2);
    expect(s.phase).toMatchObject({ kind: 'intro', game: s.order[1] });
    expect(REVEAL_MS).toBeGreaterThan(0);
  });

  it('a mesma semente dá o mesmo festival', () => {
    expect(festival.create(P, { difficulty: 'olho', rounds: 8 }, 9, T0)).toEqual(festival.create(P, { difficulty: 'olho', rounds: 8 }, 9, T0));
  });
});

describe('minijogos de competir', () => {
  it('Feira: entregou certo ganha estrela, o primeiro ganha a dourada; errado mostra o certo', () => {
    const { s, g } = playing('feira');
    const t = g.target;
    let r = run(s, 'b', { type: 'deliver', count: t }, T0 + 1000);
    expect(r.events).toContainEqual({ type: 'right', player: 'b', gold: true });
    r = run(r.state, 'a', { type: 'deliver', count: t }, T0 + 2000);
    expect(r.events).toContainEqual({ type: 'right', player: 'a', gold: false });
    expect(() => run(r.state, 'a', { type: 'deliver', count: t }, T0 + 2100)).toThrow(MiniRuleError);
    const last = run(r.state, 'c', { type: 'deliver', count: t + 1 }, T0 + 3000);
    expect(last.events).toContainEqual({ type: 'miss', player: 'c', right: t });
    expect(last.state.phase).toMatchObject({ kind: 'reveal', stars: ['b', 'a'], gold: 'b' }); // todos entregaram
    expect(last.state.players.map(points)).toEqual([1, 2, 0]);
  });

  it('Olho de Águia: só responde depois que os passarinhos passam; a tela não vê o que os outros responderam', () => {
    const { s, g } = playing('aguia');
    expect(() => run(s, 'a', { type: 'answer', choice: g.count }, T0 + 10)).toThrow(MiniRuleError);
    expect(g.options).toContain(g.count);
    expect(g.options).toHaveLength(3);
    const r = run(s, 'a', { type: 'answer', choice: g.count }, g.showUntil + 500);
    expect(r.events).toContainEqual({ type: 'right', player: 'a', gold: true });
    const v = festival.view(r.state, 'b', g.showUntil + 600);
    if (v.phase.kind !== 'play' || v.phase.game.kind !== 'aguia') throw new Error();
    expect(v.phase.game.answers.a.choice).toBe('?');
  });

  it('Quem tem mais? Toca no prato com mais biscoitos; dois maiores iguais: "iguais"', () => {
    let sawEqual = false;
    for (let seed = 1; seed <= 40; seed++) {
      const { s, g } = playing('mais', 3, 'contador', seed);
      const best = Math.max(...Object.values(g.plates));
      const top = Object.keys(g.plates).filter((id) => g.plates[id] === best);
      expect(g.answer).toBe(top.length > 1 ? EQUAL : top[0]);
      if (g.answer === EQUAL) sawEqual = true;
      const r = run(s, 'c', { type: 'answer', choice: g.answer }, T0 + 1000);
      expect(r.events).toContainEqual({ type: 'right', player: 'c', gold: true });
      const v = festival.view(s, 'a', T0);
      if (v.phase.kind !== 'play' || v.phase.game.kind !== 'mais') throw new Error();
      expect(v.phase.game.answer).toBe('?');
    }
    expect(sawEqual).toBe(true);
  });

  it('Bingo: marca o número da quantidade que apareceu; só da própria cartela; uma vez por quantidade', () => {
    const { s, g } = playing('bingo');
    const n = g.draws[0];
    const has = Object.keys(g.cards).filter((id) => g.cards[id].includes(n));
    const hasNot = Object.keys(g.cards).find((id) => !g.cards[id].includes(n));
    expect(has.length).toBeGreaterThan(0);
    if (hasNot) expect(() => run(s, hasNot, { type: 'mark', n }, T0 + 500)).toThrow(MiniRuleError);
    const r = run(s, has[0], { type: 'mark', n }, T0 + 500);
    expect(r.events).toContainEqual({ type: 'right', player: has[0], gold: true });
    expect(() => run(r.state, has[0], { type: 'mark', n }, T0 + 600)).toThrow(MiniRuleError);
    // Errou o número: mostra o certo.
    const other = g.cards[has[0]].find((x) => x !== n)!;
    const s2 = playing('bingo').s;
    const miss = run(s2, has[0], { type: 'mark', n: other }, T0 + 500);
    expect(miss.events).toContainEqual({ type: 'miss', player: has[0], right: n });
    // Próxima quantidade a cada 6 s; depois da última, o resultado.
    let t = r.state;
    for (let k = 1; k < DRAWS; k++) {
      t = run(t, null, { type: 'tick' }, T0 + k * DRAW_MS).state;
      expect((gameOf(t) as Extract<Game, { kind: 'bingo' }>).draw).toBe(k);
    }
    t = run(t, null, { type: 'tick' }, festival.nextDeadline(t)!).state;
    expect(t.phase.kind).toBe('reveal');
    const v = festival.view(s, 'a', T0);
    if (v.phase.kind !== 'play' || v.phase.game.kind !== 'bingo') throw new Error();
    expect(Object.keys(v.phase.game.cards)).toEqual(['a']); // só a própria cartela
  });
});

describe('minijogos de cooperar', () => {
  it('Trem: cada um põe o seu vagão na vez do número; fora da ordem mostra qual é o próximo; completo, todos ganham estrela', () => {
    const { s, g } = playing('trem');
    const ownerOf = (n: number) => g.owner[n];
    expect(Object.keys(g.owner)).toHaveLength(g.total);
    expect(() => run(s, ownerOf(1) === 'a' ? 'b' : 'a', { type: 'wagon', n: 1 })).toThrow(MiniRuleError); // não é seu
    const two = run(s, ownerOf(2), { type: 'wagon', n: 2 });
    expect(two.events).toContainEqual({ type: 'miss', player: ownerOf(2), right: 1 });
    let t = s;
    for (let n = 1; n <= g.total; n++) t = run(t, ownerOf(n), { type: 'wagon', n }).state;
    expect(t.phase).toMatchObject({ kind: 'reveal', success: true });
    expect(t.players.map((p) => p.stars)).toEqual([1, 1, 1]);
  });

  it('Foguete: contagem regressiva em revezamento até 0', () => {
    const { s, g } = playing('foguete', 2, 'passos');
    expect(g.from).toBe(5);
    let t = s;
    const owners = new Set<string>();
    for (let n = g.from; n >= 1; n--) {
      owners.add(g.owner[n]);
      expect(() => run(t, g.owner[n] === 'a' ? 'b' : 'a', { type: 'count', n })).toThrow(MiniRuleError);
      t = run(t, g.owner[n], { type: 'count', n }).state;
    }
    expect(owners.size).toBe(2); // revezando
    expect(t.phase).toMatchObject({ kind: 'reveal', success: true });
  });

  it('Cesta Gigante: cada um põe e tira da sua parte; fecha exato, o time ganha; o tempo acaba, ninguém perde nada', () => {
    const { s, g } = playing('cesta', 2);
    expect(g.stock.a + g.stock.b).toBeGreaterThan(g.target);
    expect(() => run(s, 'a', { type: 'put', delta: -1 })).toThrow(MiniRuleError);
    let t = s;
    let total = 0;
    while (total < g.target) {
      const who = (gameOf(t) as Extract<Game, { kind: 'cesta' }>).put.a < g.stock.a ? 'a' : 'b';
      t = run(t, who, { type: 'put', delta: 1 }).state;
      total++;
    }
    expect(t.phase).toMatchObject({ kind: 'reveal', success: true });
    const lost = run(s, null, { type: 'tick' }, (s.phase as { until: number }).until).state;
    expect(lost.phase).toMatchObject({ kind: 'reveal', success: false });
    expect(lost.players.map(points)).toEqual([0, 0]);
  });
});

describe('fim, saídas e computador', () => {
  it('vence quem tem mais pontos; empate, todos esses', () => {
    let s = festival.create(P, { difficulty: 'passos', rounds: 8 }, 1, T0).state;
    s.round = 8;
    s.players[0].stars = 3;
    s.players[1].stars = 2;
    s.players[1].golds = 1;
    s.phase = { kind: 'reveal', game: { kind: 'feira', target: 3, answers: {} }, stars: [], gold: null, until: T0 };
    s = run(s, null, { type: 'tick' }, T0).state;
    expect(festival.winners(s)).toEqual(['a', 'b']);
  });

  it('quem sai passa as partes para os outros; sobrou um, acaba', () => {
    const { s, g } = playing('trem');
    const r = festival.remove(s, 'a', T0).state;
    const g2 = gameOf(r) as Extract<Game, { kind: 'trem' }>;
    expect(Object.values(g2.owner)).not.toContain('a');
    expect(Object.keys(g2.owner)).toHaveLength(g.total);
    const alone = festival.remove(r, 'b', T0).state;
    expect(alone.phase.kind).toBe('over');
    expect(festival.winners(alone)).toEqual(['c']);
  });

  it('festivais inteiros só com o computador terminam, em todas as dificuldades', () => {
    for (const difficulty of ['passos', 'contador', 'olho'] as const) {
      for (let seed = 1; seed <= 10; seed++) {
        let s = festival.create(P.slice(0, 2 + (seed % 2)), { difficulty, rounds: 8 }, seed, T0).state;
        let now = T0;
        let r = seed;
        const rnd = () => ((r = (r * 48271) % 2147483647) / 2147483647);
        const played: Kind[] = [];
        for (let guard = 0; guard < 4000 && !festival.over(s); guard++) {
          if (s.phase.kind === 'play' && played.at(-1) !== s.phase.game.kind) played.push(s.phase.game.kind);
          const plans = s.players.filter((p) => !p.out).map((p) => festivalBotPlan(s, p.id, rnd, now)).map((plan, i) => ({ plan, id: s.players[i].id })).filter((x) => x.plan);
          const deadline = festival.nextDeadline(s);
          const soonest = plans.sort((x, y) => x.plan!.delayMs - y.plan!.delayMs)[0];
          if (soonest && (deadline === null || now + soonest.plan!.delayMs < deadline)) {
            now += soonest.plan!.delayMs;
            try {
              s = festival.reduce(s, soonest.id, soonest.plan!.move, now).state;
            } catch (e) {
              if (!(e instanceof MiniRuleError)) throw e;
            }
          } else if (deadline !== null) {
            now = Math.max(now, deadline);
            s = festival.reduce(s, null, { type: 'tick' }, now).state;
          } else throw new Error(`travou em ${s.phase.kind}`);
        }
        expect(festival.over(s)).toBe(true);
        expect(s.round).toBe(8);
        expect(festival.winners(s).length).toBeGreaterThan(0);
      }
    }
  }, 60000);
});
