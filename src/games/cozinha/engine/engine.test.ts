import { describe, expect, it } from 'vitest';
import { COOK_MS, PATIENCE_MS, ROUND_MS, cozinha } from './engine';
import { COUNTERS, ORDER_SIZE, itemKind, missing, type CEvent, type CState } from './types';
import type { MiniSetup } from '../../types';
import { MiniRuleError } from '../../types';

const PLAYERS: MiniSetup[] = [
  { id: 'a', name: 'Ísis', characterId: 'coelho', colorId: 'branco' },
  { id: 'b', name: 'Yan', characterId: 'leao', colorId: 'amarelo' },
];

const T0 = 1_000_000;
const game = (difficulty: 'passos' | 'contador' | 'olho' = 'passos', players = PLAYERS, seed = 7) =>
  cozinha.create(players, { difficulty, rounds: 1 }, seed, T0).state;

const p = (s: CState, id: string) => s.players.find((x) => x.id === id)!;
const kinds = (events: CEvent[]) => events.map((e) => e.type);

/** Põe na bandeja o que falta, item por item (fritando o que precisa fritar). */
function cookAll(s: CState, id: string, now = T0): { state: CState; now: number } {
  let state = s;
  let t = now;
  for (const item of missing(p(state, id))) {
    if (itemKind(item) === 'ready') {
      state = cozinha.reduce(state, id, { type: 'take', item }, t).state;
      continue;
    }
    state = cozinha.reduce(state, id, { type: 'cook', item }, t).state;
    t += COOK_MS[state.difficulty].ready + 200;
    state = cozinha.reduce(state, id, { type: 'stop' }, t).state;
  }
  return { state, now: t };
}

describe('Cozinha da Vila: começo', () => {
  it('cada um tem a sua cozinha, com o seu freguês e o seu pedido', () => {
    const s = game();
    expect(s.players.map((x) => x.served)).toEqual([0, 0]);
    for (const x of s.players) {
      expect(x.client).not.toBeNull();
      expect(x.client!.order.length).toBe(ORDER_SIZE.passos);
      expect(new Set(x.client!.order).size).toBe(x.client!.order.length); // sem repetir
      for (const item of x.client!.order) expect(s.counter).toContain(item);
      expect(x.tray).toEqual([]);
    }
    expect(s.phase).toEqual({ kind: 'open', until: T0 + ROUND_MS.passos });
  });

  it('o balcão e o tamanho do pedido mudam com o nível', () => {
    for (const d of ['passos', 'contador', 'olho'] as const) {
      const s = game(d);
      expect(s.counter).toEqual(COUNTERS[d]);
      expect(s.players[0].client!.order.length).toBe(ORDER_SIZE[d]);
    }
  });

  it('a mesma semente dá a mesma cozinha', () => {
    const a = game('contador', PLAYERS, 99);
    const b = game('contador', PLAYERS, 99);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('precisa de 2 a 4 cozinheiros', () => {
    expect(() => game('passos', PLAYERS.slice(0, 1))).toThrow(MiniRuleError);
  });
});

describe('Cozinha da Vila: preparar', () => {
  it('pegar uma coisa pronta do pedido põe na bandeja', () => {
    let s = game('olho');
    const item = missing(p(s, 'a')).find((i) => itemKind(i) === 'ready')!;
    const r = cozinha.reduce(s, 'a', { type: 'take', item }, T0);
    s = r.state;
    expect(kinds(r.events)).toEqual(['took']);
    expect(p(s, 'a').tray).toEqual([item]);
    expect(missing(p(s, 'a'))).not.toContain(item);
  });

  it('tocar numa coisa que o freguês não pediu é só um "ops" (não perde nada)', () => {
    const s = game('olho');
    const naoPedido = s.counter.find((i) => itemKind(i) === 'ready' && !p(s, 'a').client!.order.includes(i))!;
    const r = cozinha.reduce(s, 'a', { type: 'take', item: naoPedido }, T0);
    expect(kinds(r.events)).toEqual(['oops']);
    expect(p(r.state, 'a').tray).toEqual([]);
    expect(p(r.state, 'a').served).toBe(0);
  });

  it('o que vai para a chapa só entra na bandeja depois de ficar bom', () => {
    let s = game('olho');
    const item = missing(p(s, 'a')).find((i) => itemKind(i) === 'fry')!;
    let r = cozinha.reduce(s, 'a', { type: 'cook', item }, T0);
    s = r.state;
    expect(kinds(r.events)).toEqual(['cooking']);
    expect(p(s, 'a').cook).toMatchObject({ item, kind: 'fry', ready: T0 + COOK_MS.olho.ready, burn: T0 + COOK_MS.olho.burn });
    r = cozinha.reduce(s, 'a', { type: 'stop' }, T0 + COOK_MS.olho.ready + 300);
    expect(kinds(r.events)).toEqual(['cooked']);
    expect(p(r.state, 'a').tray).toEqual([item]);
    expect(p(r.state, 'a').cook).toBeNull();
  });

  it('tirar cedo demais deixa cru: dá para fazer de novo', () => {
    let s = game('olho');
    const item = missing(p(s, 'a')).find((i) => itemKind(i) === 'fry')!;
    s = cozinha.reduce(s, 'a', { type: 'cook', item }, T0).state;
    const r = cozinha.reduce(s, 'a', { type: 'stop' }, T0 + 100);
    expect(kinds(r.events)).toEqual(['raw']);
    expect(p(r.state, 'a').tray).toEqual([]);
    // e dá para pôr na chapa outra vez
    const again = cozinha.reduce(r.state, 'a', { type: 'cook', item }, T0 + 200);
    expect(kinds(again.events)).toEqual(['cooking']);
  });

  it('esquecer na chapa queima sozinho (sem perder ponto)', () => {
    let s = game('olho');
    const item = missing(p(s, 'a')).find((i) => itemKind(i) === 'fry')!;
    s = cozinha.reduce(s, 'a', { type: 'cook', item }, T0).state;
    expect(cozinha.nextDeadline(s)).toBe(T0 + COOK_MS.olho.burn);
    const r = cozinha.reduce(s, null, { type: 'tick' }, T0 + COOK_MS.olho.burn);
    expect(kinds(r.events)).toEqual(['burnt']);
    expect(p(r.state, 'a').cook).toBeNull();
    expect(p(r.state, 'a').tray).toEqual([]);
    expect(p(r.state, 'a').served).toBe(0);
  });

  it('não dá para pôr duas coisas na chapa ao mesmo tempo', () => {
    let s = game('olho');
    const fry = missing(p(s, 'a')).filter((i) => itemKind(i) === 'fry');
    s = cozinha.reduce(s, 'a', { type: 'cook', item: fry[0] }, T0).state;
    expect(() => cozinha.reduce(s, 'a', { type: 'cook', item: fry[0] }, T0 + 50)).toThrow(MiniRuleError);
  });

  it('uma cozinha não mexe na outra', () => {
    const s = game('contador');
    const item = missing(p(s, 'a')).find((i) => itemKind(i) === 'ready')!;
    const r = cozinha.reduce(s, 'a', { type: 'take', item }, T0);
    expect(p(r.state, 'b').tray).toEqual([]);
    expect(p(r.state, 'b').client!.order).toEqual(p(s, 'b').client!.order);
  });
});

describe('Cozinha da Vila: entregar', () => {
  it('o sino só vale com o pedido completo, e aí chega outro freguês', () => {
    const s = game('contador');
    expect(() => cozinha.reduce(s, 'a', { type: 'serve' }, T0)).toThrow(MiniRuleError);
    const { state, now } = cookAll(s, 'a');
    const pedido = p(state, 'a').client!.order;
    expect(missing(p(state, 'a'))).toEqual([]);
    const r = cozinha.reduce(state, 'a', { type: 'serve' }, now);
    expect(kinds(r.events)).toEqual(['served', 'client']);
    expect(p(r.state, 'a').served).toBe(1);
    expect(p(r.state, 'a').tray).toEqual([]);
    expect(p(r.state, 'a').client!.order.length).toBe(pedido.length);
    expect(p(r.state, 'b').served).toBe(0);
  });

  it('o freguês cansa de esperar e vai embora, e outro chega na hora', () => {
    const s = game('olho');
    const antes = p(s, 'a').client!.order;
    const r = cozinha.reduce(s, null, { type: 'tick' }, T0 + PATIENCE_MS.olho);
    const evs = r.events.filter((e) => 'player' in e && e.player === 'a').map((e) => e.type);
    expect(evs).toEqual(['gaveUp', 'client']);
    expect(p(r.state, 'a').client).not.toBeNull();
    expect(p(r.state, 'a').served).toBe(0);
    expect(p(r.state, 'a').client!.until).toBe(T0 + PATIENCE_MS.olho * 2);
    expect(antes.length).toBe(p(r.state, 'a').client!.order.length);
  });
});

describe('Cozinha da Vila: fim', () => {
  it('no fim do tempo vence quem atendeu mais', () => {
    let s = game('passos');
    const r1 = cookAll(s, 'a');
    s = cozinha.reduce(r1.state, 'a', { type: 'serve' }, r1.now).state;
    const r = cozinha.reduce(s, null, { type: 'tick' }, T0 + ROUND_MS.passos);
    expect(kinds(r.events).at(-1)).toBe('gameOver');
    expect(cozinha.over(r.state)).toBe(true);
    expect(cozinha.winners(r.state)).toEqual(['a']);
    expect(cozinha.scores(r.state)).toEqual({ a: 1, b: 0 });
  });

  it('empate: os dois vencem', () => {
    const s = game('passos');
    const r = cozinha.reduce(s, null, { type: 'tick' }, T0 + ROUND_MS.passos);
    expect(cozinha.winners(r.state)).toEqual(['a', 'b']);
  });

  it('com a cozinha fechada ninguém cozinha mais', () => {
    const s = cozinha.reduce(game('passos'), null, { type: 'tick' }, T0 + ROUND_MS.passos).state;
    const item = s.counter[0];
    expect(() => cozinha.reduce(s, 'a', { type: 'take', item }, T0 + ROUND_MS.passos)).toThrow(MiniRuleError);
  });

  it('quem sai fecha a cozinha dele; sobrando um, a partida acaba', () => {
    const três = [...PLAYERS, { id: 'c', name: 'Bia', characterId: 'gato', colorId: 'cinza' }];
    let s = game('passos', três);
    let r = cozinha.remove(s, 'c', T0);
    s = r.state;
    expect(kinds(r.events)).toEqual(['left']);
    expect(p(s, 'c').out).toBe(true);
    expect(p(s, 'c').client).toBeNull();
    expect(cozinha.over(s)).toBe(false);
    r = cozinha.remove(s, 'b', T0 + 10);
    expect(kinds(r.events)).toEqual(['left', 'gameOver']);
    expect(cozinha.winners(r.state)).toEqual(['a']);
  });
});

describe('Cozinha da Vila: tela e computador', () => {
  it('a tela mostra o tempo que falta, sem o relógio do anfitrião nem a semente', () => {
    let s = game('contador');
    const item = missing(p(s, 'a')).find((i) => itemKind(i) === 'fry')!;
    s = cozinha.reduce(s, 'a', { type: 'cook', item }, T0).state;
    const v = cozinha.view(s, 'a', T0 + 500);
    expect(v.me).toBe('a');
    expect('seed' in v).toBe(false);
    expect(v.phase.msLeft).toBe(ROUND_MS.contador - 500);
    expect(v.players[0].cook).toEqual({ item, kind: 'fry', elapsed: 500, readyIn: COOK_MS.contador.ready - 500, burnIn: COOK_MS.contador.burn - 500 });
    expect(v.players[0].client!.waitLeft).toBe(PATIENCE_MS.contador - 500);
    // Todo mundo vê a cozinha de todo mundo (o pedido do amigo não é segredo).
    expect(v.players[1].client!.order.length).toBe(ORDER_SIZE.contador);
  });

  it('o computador prepara, tira da chapa e toca o sino sozinho', () => {
    let s = game('contador');
    s = cozinha.setBot(s, 'b', true);
    let now = T0;
    let guard = 0;
    while (p(s, 'b').served < 1 && guard++ < 60) {
      const plan = cozinha.bot(s, 'b', () => 0.5, now);
      if (!plan) break;
      now += plan.delayMs;
      s = cozinha.reduce(s, 'b', plan.move, now).state;
    }
    expect(p(s, 'b').served).toBeGreaterThanOrEqual(1);
    expect(p(s, 'a').served).toBe(0);
  });

  it('uma rodada inteira de computador contra computador acaba e os dois atendem', () => {
    let s = game('passos');
    for (const id of ['a', 'b']) s = cozinha.setBot(s, id, true);
    let now = T0;
    let random = 1;
    const rnd = () => ((random = (random * 1103515245 + 12345) % 2147483648) / 2147483648);
    let guard = 0;
    while (!cozinha.over(s) && guard++ < 5000) {
      // O próximo a agir: o computador com o prazo mais curto, ou o prazo do motor.
      const plans = ['a', 'b'].map((id) => ({ id, plan: cozinha.bot(s, id, rnd, now) })).filter((x) => x.plan);
      const deadline = cozinha.nextDeadline(s) ?? Infinity;
      const soonest = plans.reduce((best, x) => (x.plan!.delayMs < best.plan!.delayMs ? x : best), plans[0]);
      if (soonest && now + soonest.plan!.delayMs <= deadline) {
        now += soonest.plan!.delayMs;
        s = cozinha.reduce(s, soonest.id, soonest.plan!.move, now).state;
      } else {
        now = deadline;
        s = cozinha.reduce(s, null, { type: 'tick' }, now).state;
      }
    }
    expect(cozinha.over(s)).toBe(true);
    expect(now).toBeLessThanOrEqual(T0 + ROUND_MS.passos);
    expect(p(s, 'a').served).toBeGreaterThan(0);
    expect(p(s, 'b').served).toBeGreaterThan(0);
  });
});
