import { describe, expect, it } from 'vitest';
import { COOK_FACTOR, COOK_MS, DELIVER_MS, PATIENCE_MS, ROUND_MS, cozinha, newOrder } from './engine';
import { COUNTERS, GROUP, GROUPS, ORDER_SIZE, itemKind, missing, type CEvent, type CState } from './types';
import type { MiniSetup } from '../../types';
import { MiniRuleError } from '../../types';

const PLAYERS: MiniSetup[] = [
  { id: 'a', name: 'Ísis', characterId: 'coelho', colorId: 'branco' },
  { id: 'b', name: 'Yan', characterId: 'leao', colorId: 'amarelo' },
];

const T0 = 1_000_000;
type Level = 'passos' | 'contador' | 'olho';
const game = (difficulty: Level = 'passos', players = PLAYERS, seed = 7) => cozinha.create(players, { difficulty, rounds: 1 }, seed, T0).state;

const p = (s: CState, id: string) => s.players.find((x) => x.id === id)!;
const kinds = (events: CEvent[]) => events.map((e) => e.type);
const falta = (s: CState, id: string) => missing(p(s, id));

/** Uma partida (semente qualquer) em que o pedido de `a` serve para o que o teste precisa. */
function gameWith(ok: (s: CState) => boolean, difficulty: Level = 'olho'): CState {
  for (let seed = 1; seed < 300; seed++) {
    const s = game(difficulty, PLAYERS, seed);
    if (ok(s)) return s;
  }
  throw new Error('nenhuma semente serviu');
}

/** Põe na bandeja o que falta, item por item (esquentando o que precisa). */
function cookAll(s: CState, id: string, now = T0): { state: CState; now: number } {
  let state = s;
  let t = now;
  for (let i = 0; i < 8; i++) {
    const item = falta(state, id)[0];
    if (!item) break;
    if (itemKind(item) === 'ready') {
      state = cozinha.reduce(state, id, { type: 'take', item }, t).state;
      continue;
    }
    state = cozinha.reduce(state, id, { type: 'cook', item }, t).state;
    t += COOK_MS[state.difficulty].ready * (COOK_FACTOR[item] ?? 1) + 150;
    state = cozinha.reduce(state, id, { type: 'stop' }, t).state;
  }
  return { state, now: t };
}

/** Monta o pedido inteiro e espera o freguês levar a bandeja. */
function serveOne(s: CState, id: string, now = T0): { state: CState; now: number } {
  const r = cookAll(s, id, now);
  const t = r.now + DELIVER_MS;
  return { state: cozinha.reduce(r.state, null, { type: 'tick' }, t).state, now: t };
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

  it('o pedido é sempre um combo que faz sentido (nunca duas bebidas nem coisas soltas)', () => {
    for (const d of ['passos', 'contador', 'olho'] as const) {
      const s = game(d);
      for (let i = 0; i < 60; i++) {
        const order = newOrder(s);
        expect(order.length).toBe(ORDER_SIZE[d]);
        expect(new Set(order).size).toBe(order.length);
        // no máximo uma coisa de cada tipo: prato, acompanhamento, bebida, sobremesa
        for (const g of GROUPS) expect(order.filter((it) => GROUP[it] === g).length).toBeLessThanOrEqual(1);
        // a ordem na bandeja é sempre a mesma (prato, acompanhamento, bebida, sobremesa)
        const pos = order.map((it) => GROUPS.indexOf(GROUP[it]));
        expect([...pos].sort((x, y) => x - y)).toEqual(pos);
      }
    }
  });

  it('nos pedidos grandes vem sempre um prato principal', () => {
    const s = game('olho');
    for (let i = 0; i < 40; i++) expect(newOrder(s).some((it) => GROUP[it] === 'lanche')).toBe(true);
  });

  it('a fila de pedidos é a mesma para todo mundo', () => {
    const s = game('olho');
    // o primeiro freguês de cada cozinha pede a mesma coisa (e é o mesmo bichinho)
    expect(p(s, 'a').client!.order).toEqual(p(s, 'b').client!.order);
    expect(p(s, 'a').client!.characterId).toBe(p(s, 'b').client!.characterId);
    // "a" atende o dela e "b" deixa o freguês ir embora: os dois caem no MESMO segundo pedido
    const r1 = serveOne(s, 'a');
    const r2 = cozinha.reduce(r1.state, null, { type: 'tick' }, T0 + PATIENCE_MS.olho);
    expect(p(r2.state, 'a').served).toBe(1);
    expect(p(r2.state, 'b').served).toBe(0);
    expect(p(r2.state, 'a').seen).toBe(2);
    expect(p(r2.state, 'b').seen).toBe(2);
    expect(p(r2.state, 'a').client!.order).toEqual(p(r2.state, 'b').client!.order);
    expect(r2.state.queue[1].order).toEqual(p(r2.state, 'a').client!.order);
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
  it('coisa pronta do pedido vai direto para a bandeja', () => {
    let s = gameWith((x) => falta(x, 'a').some((i) => itemKind(i) === 'ready'));
    const item = falta(s, 'a').find((i) => itemKind(i) === 'ready')!;
    const r = cozinha.reduce(s, 'a', { type: 'take', item }, T0);
    s = r.state;
    expect(kinds(r.events)[0]).toBe('took');
    expect(p(s, 'a').tray).toContain(item);
    expect(falta(s, 'a')).not.toContain(item);
  });

  it('tocar numa coisa que o freguês não pediu é só um "ops" (não perde nada)', () => {
    const s = gameWith((x) => x.counter.some((i) => itemKind(i) === 'ready' && !p(x, 'a').client!.order.includes(i)));
    const naoPedido = s.counter.find((i) => itemKind(i) === 'ready' && !p(s, 'a').client!.order.includes(i))!;
    const r = cozinha.reduce(s, 'a', { type: 'take', item: naoPedido }, T0);
    expect(kinds(r.events)).toEqual(['oops']);
    expect(p(r.state, 'a').tray).toEqual([]);
    expect(p(r.state, 'a').served).toBe(0);
  });

  it('o que vai para a chapa só sai dela depois de ficar bom', () => {
    let s = gameWith((x) => falta(x, 'a').some((i) => itemKind(i) === 'fry' && !COOK_FACTOR[i]));
    const item = falta(s, 'a').find((i) => itemKind(i) === 'fry' && !COOK_FACTOR[i])!;
    let r = cozinha.reduce(s, 'a', { type: 'cook', item }, T0);
    s = r.state;
    expect(kinds(r.events)).toEqual(['cooking']);
    expect(p(s, 'a').cook).toMatchObject({ item, kind: 'fry', ready: T0 + COOK_MS.olho.ready, burn: T0 + COOK_MS.olho.burn });
    r = cozinha.reduce(s, 'a', { type: 'stop' }, T0 + COOK_MS.olho.ready + 300);
    expect(kinds(r.events)[0]).toBe('cooked');
    expect(p(r.state, 'a').tray).toContain(item);
    expect(p(r.state, 'a').cook).toBeNull();
  });

  it('cada coisa tem o seu tempo na chapa (nuggets são rapidinhos)', () => {
    const s = gameWith((x) => falta(x, 'a').includes('nuggets'));
    const r = cozinha.reduce(s, 'a', { type: 'cook', item: 'nuggets' }, T0);
    expect(p(r.state, 'a').cook!.ready).toBe(T0 + COOK_MS.olho.ready * COOK_FACTOR.nuggets!);
    expect(p(r.state, 'a').cook!.burn).toBe(T0 + COOK_MS.olho.burn * COOK_FACTOR.nuggets!);
  });

  it('tirar cedo demais deixa cru: dá para fazer de novo', () => {
    let s = gameWith((x) => falta(x, 'a').some((i) => itemKind(i) === 'fry'));
    const item = falta(s, 'a').find((i) => itemKind(i) === 'fry')!;
    s = cozinha.reduce(s, 'a', { type: 'cook', item }, T0).state;
    const r = cozinha.reduce(s, 'a', { type: 'stop' }, T0 + 100);
    expect(kinds(r.events)).toEqual(['raw']);
    expect(p(r.state, 'a').tray).toEqual([]);
    // e dá para pôr na chapa outra vez
    const again = cozinha.reduce(r.state, 'a', { type: 'cook', item }, T0 + 200);
    expect(kinds(again.events)).toEqual(['cooking']);
  });

  it('esquecer na chapa queima sozinho (sem perder ponto)', () => {
    let s = gameWith((x) => falta(x, 'a').some((i) => itemKind(i) === 'fry' && !COOK_FACTOR[i]));
    const item = falta(s, 'a').find((i) => itemKind(i) === 'fry' && !COOK_FACTOR[i])!;
    s = cozinha.reduce(s, 'a', { type: 'cook', item }, T0).state;
    expect(cozinha.nextDeadline(s)).toBe(T0 + COOK_MS.olho.burn);
    const r = cozinha.reduce(s, null, { type: 'tick' }, T0 + COOK_MS.olho.burn);
    expect(kinds(r.events)).toEqual(['burnt']);
    expect(p(r.state, 'a').cook).toBeNull();
    expect(p(r.state, 'a').tray).toEqual([]);
    expect(p(r.state, 'a').served).toBe(0);
  });

  it('não dá para pôr duas coisas na chapa ao mesmo tempo', () => {
    let s = gameWith((x) => falta(x, 'a').some((i) => itemKind(i) === 'fry'));
    const fry = falta(s, 'a').filter((i) => itemKind(i) === 'fry');
    s = cozinha.reduce(s, 'a', { type: 'cook', item: fry[0] }, T0).state;
    expect(() => cozinha.reduce(s, 'a', { type: 'cook', item: fry[0] }, T0 + 50)).toThrow(MiniRuleError);
  });

  it('uma cozinha não mexe na outra', () => {
    const s = gameWith((x) => falta(x, 'a').some((i) => itemKind(i) === 'ready'), 'contador');
    const item = falta(s, 'a').find((i) => itemKind(i) === 'ready')!;
    const r = cozinha.reduce(s, 'a', { type: 'take', item }, T0);
    expect(p(r.state, 'b').tray).toEqual([]);
    expect(p(r.state, 'b').client!.order).toEqual(p(s, 'b').client!.order);
  });
});

describe('Cozinha da Vila: entregar', () => {
  it('a bandeja completa fecha o pedido sozinha: ✓, o freguês leva e chega outro', () => {
    const s = game('contador');
    const { state, now } = cookAll(s, 'a');
    // a última coisa já fecha: aparece o ✓ e o freguês está levando (ninguém toca em mais nada)
    expect(falta(state, 'a')).toEqual([]);
    expect(p(state, 'a').deliver).toBe(now + DELIVER_MS);
    expect(p(state, 'a').served).toBe(0);
    // enquanto ele leva, o balcão fica quieto
    const quieto = cozinha.reduce(state, 'a', { type: 'cook', item: state.counter[0] }, now + 10);
    expect(quieto.events).toEqual([]);
    expect(p(quieto.state, 'a').cook).toBeNull();
    const r = cozinha.reduce(state, null, { type: 'tick' }, now + DELIVER_MS);
    expect(r.events.filter((e) => 'player' in e && e.player === 'a').map((e) => e.type)).toEqual(['served', 'client']);
    expect(p(r.state, 'a').served).toBe(1);
    expect(p(r.state, 'a').tray).toEqual([]);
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
    s = serveOne(s, 'a').state;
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
    expect(() => cozinha.reduce(s, 'a', { type: 'cook', item }, T0 + ROUND_MS.passos)).toThrow(MiniRuleError);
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
    r = cozinha.remove(s, 'b', T0);
    expect(kinds(r.events)).toEqual(['left', 'gameOver']);
    expect(cozinha.winners(r.state)).toEqual(['a']);
  });
});

describe('Cozinha da Vila: o que cada aparelho vê', () => {
  it('a view não leva a semente nem a fila de pedidos', () => {
    const s = game('contador');
    const v = cozinha.view(s, 'a', T0 + 1000) as unknown as Record<string, unknown>;
    expect(v.seed).toBeUndefined();
    expect(v.queue).toBeUndefined();
    expect(v.me).toBe('a');
    expect((v.phase as { msLeft: number }).msLeft).toBe(ROUND_MS.contador - 1000);
  });

  it('os tempos vêm em "falta tanto"', () => {
    const s0 = gameWith((x) => falta(x, 'a').some((i) => itemKind(i) === 'fry' && !COOK_FACTOR[i]));
    const item = falta(s0, 'a').find((i) => itemKind(i) === 'fry' && !COOK_FACTOR[i])!;
    const s = cozinha.reduce(s0, 'a', { type: 'cook', item }, T0).state;
    const v = cozinha.view(s, 'a', T0 + 400);
    const me = v.players.find((x) => x.id === 'a')!;
    expect(me.cook).toEqual({ item, kind: 'fry', elapsed: 400, readyIn: COOK_MS.olho.ready - 400, burnIn: COOK_MS.olho.burn - 400 });
    expect(me.client!.waitLeft).toBe(PATIENCE_MS.olho - 400);
    expect(me.deliverIn).toBeNull();
  });
});

describe('Cozinha da Vila: o computador', () => {
  it('o computador prepara o combo e atende sozinho', () => {
    let s = game('contador');
    let now = T0;
    let seed = 1234;
    const random = () => {
      seed = (seed * 1103515245 + 12345) >>> 0;
      return seed / 0x100000000;
    };
    let plan = cozinha.bot(s, 'b', random, now);
    let at = plan ? now + plan.delayMs : Infinity;
    for (let i = 0; i < 600 && p(s, 'b').served < 2 && !cozinha.over(s); i++) {
      const deadline = cozinha.nextDeadline(s) ?? Infinity;
      now = Math.min(at, deadline);
      if (now === at && plan) {
        try {
          s = cozinha.reduce(s, 'b', plan.move, now).state;
        } catch {
          /* jogada que não vale mais */
        }
      } else {
        s = cozinha.reduce(s, null, { type: 'tick' }, now).state;
      }
      plan = cozinha.bot(s, 'b', random, now);
      at = plan ? now + plan.delayMs : Infinity;
    }
    expect(p(s, 'b').served).toBeGreaterThanOrEqual(2);
    expect(p(s, 'a').served).toBe(0);
  });
});
