import { describe, expect, it } from 'vitest';
import { createGame, reduce, scores, winners } from './engine';
import { nextRandom } from './rng';
import { botDecision } from './bot';
import { BOARD } from '../data/board';
import { CARDS } from '../data/cards';
import {
  DEFAULT_CONFIG,
  type Action,
  type CardDef,
  type DicePair,
  type GameConfig,
  type GameEvent,
  type GameState,
  type Rules,
  type SquareDef,
} from './types';

const two = [
  { id: 'a', name: '', characterId: 'leao' },
  { id: 'b', name: '', characterId: 'sapo' },
];

const place = (cost: number): SquareDef => ({ kind: 'place', name: 'Lugar', artigo: 'o', art: 'x', cost });
const start: SquareDef = { kind: 'start', name: 'Partida', artigo: 'a', art: 'start' };
const plain = (kind: SquareDef['kind'], extra: Partial<SquareDef> = {}): SquareDef => ({
  kind,
  name: kind,
  artigo: 'o',
  art: kind,
  ...extra,
});

function rulesWith(board: SquareDef[], cards: CardDef[] = []): Rules {
  return { board, cards };
}

function game(rules: Rules, config: Partial<GameConfig> = {}, players = two): GameState {
  return createGame(players, { ...DEFAULT_CONFIG, endMode: 'laps', ...config }, rules, 42);
}

function run(state: GameState, rules: Rules, ...actions: Action[]): { state: GameState; events: GameEvent[] } {
  let events: GameEvent[] = [];
  for (const a of actions) {
    const r = reduce(state, a, rules);
    state = r.state;
    events = events.concat(r.events);
  }
  return { state, events };
}

const roll = (a: number, b: number): Action => ({ type: 'roll', dice: [a, b] as DicePair });
const types = (events: GameEvent[]) => events.map((e) => e.type);

// 12 casas simples: partida + 11 lugares de 2 moedas.
const simpleBoard = [start, ...Array.from({ length: 11 }, () => place(2))];

describe('início', () => {
  it('cria jogadores na partida com as moedinhas iniciais e baralhos embaralhados', () => {
    const s = createGame(two, { ...DEFAULT_CONFIG, endMode: 'laps' }, { board: BOARD, cards: CARDS }, 1);
    expect(s.players.map((p) => [p.position, p.coins])).toEqual([
      [0, 5],
      [0, 5],
    ]);
    expect(s.piles.good.length).toBe(CARDS.filter((c) => c.deck === 'good').length);
    expect(s.piles.bad.length).toBe(CARDS.filter((c) => c.deck === 'bad').length);
    expect(s.phase).toEqual({ kind: 'roll' });
  });

  it('exige de 2 a 4 jogadores', () => {
    const rules = rulesWith(simpleBoard);
    expect(() => game(rules, {}, [two[0]])).toThrow();
    expect(() => game(rules, {}, [...two, ...two, two[0]])).toThrow();
  });
});

describe('dados e movimento', () => {
  it('anda a soma dos dois dados, casa por casa', () => {
    const rules = rulesWith(simpleBoard);
    const { state, events } = run(game(rules), rules, roll(2, 3));
    expect(state.players[0].position).toBe(5);
    const steps = events.filter((e) => e.type === 'step');
    expect(steps.map((e) => (e as { count: number }).count)).toEqual([1, 2, 3, 4, 5]);
  });

  it('recusa dado inválido', () => {
    const rules = rulesWith(simpleBoard);
    expect(() => run(game(rules), rules, roll(0, 3))).toThrow();
    expect(() => run(game(rules), rules, roll(7, 1))).toThrow();
  });

  it('dado físico e virtual: mesma sequência de dados gera exatamente o mesmo jogo', () => {
    const rules = { board: BOARD, cards: CARDS };
    const playBoth = () => {
      let s = createGame(two, { ...DEFAULT_CONFIG, endMode: 'laps' }, rules, 7);
      const dice: DicePair[] = [[3, 4], [6, 1], [2, 2], [5, 5], [1, 2], [4, 6]];
      for (const d of dice) {
        while (s.phase.kind !== 'roll' && s.phase.kind !== 'over') s = reduce(s, botDecision(s, rules)!, rules).state;
        if (s.phase.kind === 'over') break;
        s = reduce(s, { type: 'roll', dice: d }, rules).state;
      }
      return s;
    };
    expect(playBoth()).toEqual(playBoth());
  });
});

describe('partida', () => {
  it('ganha 2 moedinhas ao passar pela partida e conta a volta', () => {
    const rules = rulesWith(simpleBoard);
    let s = game(rules);
    s.players[0].position = 10;
    s.players[0].travelled = 10;
    const r = run(s, rules, roll(2, 1)); // 10 -> 1, passando pela partida
    s = r.state;
    expect(s.players[0].position).toBe(1);
    expect(s.players[0].laps).toBe(1);
    expect(r.events).toContainEqual({ type: 'passStart', player: 0, amount: 2, lap: 1 });
  });

  it('voltar e passar de novo pela partida não paga bônus duas vezes', () => {
    const back: CardDef = { id: 'back', deck: 'bad', text: '', art: '', effect: { type: 'move', steps: -3 } };
    const board = [start, plain('badCard'), ...Array.from({ length: 10 }, () => place(2))];
    const rules = rulesWith(board, [back]);
    let s = game(rules);
    s.players[0].position = 11;
    s.players[0].travelled = 11;
    s.players[0].coins = 0; // não pode comprar: o turno não para
    s = run(s, rules, roll(1, 1), { type: 'skip' }).state; // 11 -> 1 (passa, +2), carta volta 3 -> 10
    expect(s.players[0].laps).toBe(1);
    expect(s.players[0].position).toBe(10);
    // jogada extra pela dupla: anda 2 e passa de novo pela partida
    const coinsBefore = s.players[0].coins;
    const r = run(s, rules, roll(1, 2));
    expect(r.events.some((e) => e.type === 'passStart')).toBe(false);
    expect(r.state.players[0].coins).toBe(coinsBefore);
  });

  it('não volta para antes da partida na primeira volta', () => {
    const back: CardDef = { id: 'back', deck: 'bad', text: '', art: '', effect: { type: 'move', steps: -3 } };
    const board = [start, place(2), plain('badCard'), ...Array.from({ length: 9 }, () => place(2))];
    const rules = rulesWith(board, [back]);
    const r = run(game(rules), rules, roll(1, 1));
    expect(r.state.players[0].position).toBe(0);
    expect(types(r.events)).toContain('blockedAtStart');
  });
});

describe('lugares', () => {
  it('oferece compra, compra e coloca a bandeirinha', () => {
    const rules = rulesWith(simpleBoard);
    let r = run(game(rules), rules, roll(1, 2));
    expect(r.state.phase).toEqual({ kind: 'buy', square: 3 });
    r = run(r.state, rules, { type: 'buy' });
    expect(r.state.owners[3]).toBe('a');
    expect(r.state.players[0].coins).toBe(3);
    expect(r.state.current).toBe(1);
  });

  it('pode dizer não', () => {
    const rules = rulesWith(simpleBoard);
    const r = run(game(rules), rules, roll(1, 2), { type: 'skip' });
    expect(r.state.owners[3]).toBeNull();
    expect(r.state.players[0].coins).toBe(5);
    expect(types(r.events)).toContain('declined');
  });

  it('sem moedinhas suficientes, não oferece e passa a vez', () => {
    const rules = rulesWith(simpleBoard);
    const s = game(rules);
    s.players[0].coins = 1;
    const r = run(s, rules, roll(1, 2));
    expect(types(r.events)).toContain('cantAfford');
    expect(r.state.current).toBe(1);
  });

  it('quem cai no lugar do amigo paga o preço do lugar + 2 (comprou por 2, paga 4)', () => {
    const rules = rulesWith(simpleBoard);
    const r = run(game(rules, { rentExtra: 2 }), rules, roll(1, 2), { type: 'buy' }, roll(1, 2));
    expect(r.state.players[1].coins).toBe(1);
    expect(r.state.players[0].coins).toBe(7);
    expect(r.events).toContainEqual({ type: 'rent', from: 1, to: 0, square: 3, paid: 4, fromBank: 0 });
  });

  it('o aluguel é preço + 2 em qualquer modo (lugar de 4 cobra 6)', () => {
    for (const endMode of ['laps', 'time', 'broke'] as const) {
      const rules = rulesWith([start, place(2), place(2), place(4), ...Array.from({ length: 8 }, () => place(2))]);
      const s = run(game(rules, { endMode, doublesRollAgain: false, rentExtra: 2 }), rules, roll(1, 2), { type: 'buy' }).state;
      s.players[1].coins = 10;
      const r = run(s, rules, roll(1, 2));
      expect(r.state.players.map((p) => p.coins)).toEqual([7, 4]);
    }
  });

  it('o padrão do aluguel é preço + 4 (lugar de 3 cobra 7)', () => {
    expect(DEFAULT_CONFIG.rentExtra).toBe(4);
    const board = [start, place(2), place(2), place(3), ...Array.from({ length: 8 }, () => place(2))];
    const rules = rulesWith(board);
    const s = run(game(rules, { doublesRollAgain: false }), rules, roll(1, 2), { type: 'buy' }).state;
    s.players[1].coins = 10;
    const r = run(s, rules, roll(1, 2));
    expect(r.events).toContainEqual({ type: 'rent', from: 1, to: 0, square: 3, paid: 7, fromBank: 0 });
  });

  it('o "+ N" do aluguel é configurável (comprou por 2 com + 10: paga 12)', () => {
    const rules = rulesWith(simpleBoard);
    const s = run(game(rules, { rentExtra: 10, doublesRollAgain: false }), rules, roll(1, 2), { type: 'buy' }).state;
    s.players[1].coins = 20;
    const r = run(s, rules, roll(1, 2));
    expect(r.events).toContainEqual({ type: 'rent', from: 1, to: 0, square: 3, paid: 12, fromBank: 0 });
    expect(r.state.players[1].coins).toBe(8);
  });

  it('em qualquer modo: sem moedinha e sem lugares para vender, sai do jogo', () => {
    const rules = rulesWith(simpleBoard);
    const players = [...two, { id: 'c', name: '', characterId: 'dino' }];
    const s = run(game(rules, { doublesRollAgain: false }, players), rules, roll(1, 2), { type: 'buy' }).state;
    s.players[1].coins = 0;
    const r = run(s, rules, roll(1, 2));
    expect(r.state.players[1].out).toBe(true);
    expect(r.state.players[1].coins).toBe(0);
    expect(r.state.current).toBe(2);
  });

  it('em qualquer modo: sem moedinha mas com lugares, precisa vender ou dar lugares', () => {
    const rules = rulesWith(simpleBoard);
    const s = run(game(rules, { doublesRollAgain: false, rentExtra: 2 }), rules, roll(1, 2), { type: 'buy' }).state;
    s.players[1].coins = 0;
    s.owners[5] = 'b';
    s.owners[6] = 'b';
    const r = run(s, rules, roll(1, 2));
    expect(r.state.phase).toEqual({ kind: 'debt', square: 3, creditor: 0, amount: 4 });
    const paid = run(r.state, rules, { type: 'sell', squares: [5, 6] });
    expect(paid.state.players.map((p) => p.coins)).toEqual([7, 0]);
    expect(paid.state.phase.kind).toBe('roll');
  });

  it('cair no próprio lugar não cobra nada', () => {
    const rules = rulesWith(simpleBoard);
    let s = run(game(rules), rules, roll(1, 2), { type: 'buy' }).state;
    s.current = 0;
    s.players[0].position = 1;
    s.players[0].travelled = 1;
    const r = run(s, rules, roll(1, 1));
    expect(types(r.events)).toContain('ownPlace');
    expect(r.state.players[0].coins).toBe(3);
  });
});

describe('cartas', () => {
  const cardBoard = (kind: 'goodCard' | 'badCard') => [start, place(2), plain(kind), ...Array.from({ length: 9 }, () => place(2))];

  it('carta ruim de perder moedinha fica mais leve sem moedinha (escapa)', () => {
    const lose: CardDef = { id: 'l', deck: 'bad', text: '', art: '', effect: { type: 'coins', amount: -2 } };
    const rules = rulesWith(cardBoard('badCard'), [lose]);
    const s = game(rules, { doublesRollAgain: false });
    s.players[0].coins = 1;
    let r = run(s, rules, roll(1, 1));
    expect(r.state.players[0].coins).toBe(0);
    r = run({ ...r.state, current: 0, players: r.state.players.map((p, i) => (i === 0 ? { ...p, position: 0, travelled: 0 } : p)) }, rules, roll(1, 1));
    expect(r.state.players[0].coins).toBe(0);
    expect(types(r.events)).toContain('escaped');
  });

  it('carta de andar resolve a casa onde cai', () => {
    const fwd: CardDef = { id: 'f', deck: 'good', text: '', art: '', effect: { type: 'move', steps: 2 } };
    const rules = rulesWith(cardBoard('goodCard'), [fwd]);
    const r = run(game(rules), rules, roll(1, 1));
    expect(r.state.players[0].position).toBe(4);
    expect(r.state.phase).toEqual({ kind: 'buy', square: 4 });
  });

  it('foguete leva até a partida e paga o bônus', () => {
    const rocket: CardDef = { id: 'r', deck: 'good', text: '', art: '', effect: { type: 'goToStart' } };
    const rules = rulesWith(cardBoard('goodCard'), [rocket]);
    const r = run(game(rules, { doublesRollAgain: false }), rules, roll(1, 1));
    expect(r.state.players[0].position).toBe(0);
    expect(r.state.players[0].coins).toBe(7);
    expect(r.events).toContainEqual({ type: 'rocket', player: 0, to: 0 });
  });

  it('cada amigo dá 1 moedinha (cofrinho cobre quem não tem)', () => {
    const bday: CardDef = { id: 'b', deck: 'good', text: '', art: '', effect: { type: 'fromEach', amount: 1 } };
    const rules = rulesWith(cardBoard('goodCard'), [bday]);
    const players = [...two, { id: 'c', name: '', characterId: 'dino' }];
    const s = game(rules, { doublesRollAgain: false }, players);
    s.players[2].coins = 0;
    const r = run(s, rules, roll(1, 1));
    expect(r.state.players.map((p) => p.coins)).toEqual([7, 4, 0]);
  });

  it('todo mundo ganha / dar para o próximo', () => {
    const party: CardDef = { id: 'p', deck: 'good', text: '', art: '', effect: { type: 'everyoneGains', amount: 1 } };
    const share: CardDef = { id: 's', deck: 'bad', text: '', art: '', effect: { type: 'giveNext', amount: 1 } };
    const board = [start, place(2), plain('goodCard'), plain('badCard'), ...Array.from({ length: 8 }, () => place(2))];
    const rules = rulesWith(board, [party, share]);
    let r = run(game(rules, { doublesRollAgain: false }), rules, roll(1, 1));
    expect(r.state.players.map((p) => p.coins)).toEqual([6, 6]);
    r = run(r.state, rules, roll(1, 2));
    expect(r.state.players.map((p) => p.coins)).toEqual([7, 5]);
  });

  it('reembaralha quando o monte acaba', () => {
    const c: CardDef = { id: 'c', deck: 'good', text: '', art: '', effect: { type: 'coins', amount: 1 } };
    const rules = rulesWith(cardBoard('goodCard'), [c]);
    let s = game(rules, { doublesRollAgain: false });
    s = run(s, rules, roll(1, 1)).state;
    expect(s.piles.good).toHaveLength(0);
    s.current = 0;
    s.players[0].position = 0;
    s.players[0].travelled = 0;
    const r = run(s, rules, roll(1, 1));
    expect(types(r.events)).toContain('card');
  });

  it('cadeia de reações é limitada (não trava em loop)', () => {
    const fwd: CardDef = { id: 'f', deck: 'good', text: '', art: '', effect: { type: 'move', steps: 1 } };
    const board = [start, place(2), ...Array.from({ length: 10 }, () => plain('goodCard'))];
    const rules = rulesWith(board, [fwd]);
    const r = run(game(rules, { doublesRollAgain: false }), rules, roll(1, 1));
    expect(r.events.filter((e) => e.type === 'card').length).toBe(3);
    expect(r.state.current).toBe(1);
  });
});

describe('casas especiais', () => {
  it('trampolim pula 2 casas', () => {
    const board = [start, place(2), plain('jump', { steps: 2 }), ...Array.from({ length: 9 }, () => place(2))];
    const rules = rulesWith(board);
    const r = run(game(rules), rules, roll(1, 1));
    expect(r.state.players[0].position).toBe(4);
  });

  it('presente: escolhe um amigo que ganha 1 moedinha', () => {
    const board = [start, place(2), plain('gift'), ...Array.from({ length: 9 }, () => place(2))];
    const rules = rulesWith(board);
    let r = run(game(rules, { doublesRollAgain: false }), rules, roll(1, 1));
    expect(r.state.phase).toEqual({ kind: 'gift' });
    expect(() => run(r.state, rules, { type: 'gift', to: 0 })).toThrow();
    r = run(r.state, rules, { type: 'gift', to: 1 });
    expect(r.state.players[1].coins).toBe(6);
    expect(r.state.current).toBe(1);
  });

  it('dança: ganha 1 moedinha', () => {
    const board = [start, place(2), plain('dance'), ...Array.from({ length: 9 }, () => place(2))];
    const rules = rulesWith(board);
    const r = run(game(rules, { doublesRollAgain: false }), rules, roll(1, 1));
    expect(r.state.players[0].coins).toBe(6);
  });
});

describe('dupla', () => {
  it('dados iguais: joga de novo, e de novo, enquanto sair dupla', () => {
    const rules = rulesWith(simpleBoard);
    let r = run(game(rules), rules, roll(3, 3), { type: 'skip' });
    expect(types(r.events)).toContain('rollAgain');
    expect(r.state.current).toBe(0);
    r = run(r.state, rules, roll(2, 2), { type: 'skip' });
    expect(types(r.events)).toContain('rollAgain');
    expect(r.state.current).toBe(0);
    r = run(r.state, rules, roll(1, 1)); // cai na partida
    expect(r.state.current).toBe(0);
    r = run(r.state, rules, roll(1, 2), { type: 'skip' }); // sem dupla: passa a vez
    expect(types(r.events)).not.toContain('rollAgain');
    expect(r.state.current).toBe(1);
  });

  it('regra desligada: dupla não dá jogada extra', () => {
    const rules = rulesWith(simpleBoard);
    const r = run(game(rules, { doublesRollAgain: false }), rules, roll(3, 3), { type: 'skip' });
    expect(r.state.current).toBe(1);
  });
});

describe('fim de jogo', () => {
  it('por voltas: quem completa chega na partida e espera; termina quando todos chegam', () => {
    const rules = rulesWith(simpleBoard);
    const s = game(rules, { laps: 1, doublesRollAgain: false });
    s.players.forEach((p) => (p.coins = 0));
    s.players[0].position = 10;
    s.players[0].travelled = 10;
    s.players[1].position = 11;
    s.players[1].travelled = 11;
    let r = run(s, rules, roll(2, 3)); // jogador 0 passaria da partida, mas para nela
    expect(r.state.players[0].finished).toBe(true);
    expect(r.state.players[0].position).toBe(0);
    expect(r.events).toContainEqual({ type: 'finished', player: 0, remaining: 1 });
    expect(r.state.phase.kind).toBe('roll');
    expect(r.state.current).toBe(1);
    r = run(r.state, rules, roll(1, 2)); // jogador 1 também chega
    expect(r.state.players[1].finished).toBe(true);
    expect(r.state.phase.kind).toBe('over');
    expect(types(r.events)).toContain('gameOver');
  });

  it('quem já chegou não joga mais: a vez pula para quem falta', () => {
    const rules = rulesWith(simpleBoard);
    const players = [...two, { id: 'c', name: '', characterId: 'dino' }];
    const s = game(rules, { laps: 1, doublesRollAgain: false }, players);
    s.players.forEach((p) => (p.coins = 0));
    s.players[1].finished = true;
    const r = run(s, rules, roll(1, 2));
    expect(r.state.current).toBe(2);
    const r2 = run(r.state, rules, roll(1, 2));
    expect(r2.state.current).toBe(0);
  });

  it('dupla não dá jogada extra para quem acabou de chegar', () => {
    const rules = rulesWith(simpleBoard);
    const s = game(rules, { laps: 1 });
    s.players[0].position = 10;
    s.players[0].travelled = 10;
    const r = run(s, rules, roll(1, 1));
    expect(r.state.players[0].finished).toBe(true);
    expect(types(r.events)).not.toContain('rollAgain');
    expect(r.state.current).toBe(1);
  });

  it('por tempo: tempo acabou fecha a rodada atual', () => {
    const rules = rulesWith(simpleBoard);
    let s = game(rules, { endMode: 'time', doublesRollAgain: false });
    s.players.forEach((p) => (p.coins = 0));
    let r = run(s, rules, roll(1, 2), { type: 'timeUp' });
    expect(r.state.finalRound).toBe(true);
    r = run(r.state, rules, roll(1, 2));
    expect(r.state.phase.kind).toBe('over');
  });

  it('pontos = moedinhas + valor dos lugares; empate tem dois vencedores', () => {
    const rules = rulesWith(simpleBoard);
    const s = game(rules);
    s.owners[1] = 'a';
    s.players[0].coins = 3;
    s.players[1].coins = 5;
    expect(scores(s, rules)).toEqual([5, 5]);
    expect(winners(s, rules)).toEqual([0, 1]);
  });
});

describe('melhor venda para pagar uma dívida', () => {
  it('vende o mais barato que basta, não o mais caro', async () => {
    const { bestSale, validSale } = await import('./sale');
    const places = [{ square: 1, cost: 4 }, { square: 2, cost: 2 }, { square: 3, cost: 3 }];
    expect(bestSale(places, 2)).toEqual([2]); // falta 2: o de 2, não o de 4
    expect(bestSale(places, 3)).toEqual([3]); // falta 3: o de 3
    expect(bestSale(places, 5).sort()).toEqual([2, 3]); // 2 + 3 = 5 (melhor que 4 + 2 = 6)
    expect(bestSale(places, 6).sort()).toEqual([1, 2]);
    expect(validSale([2], 2)).toBe(true);
    expect(validSale([2, 2], 2)).toBe(false); // sobra um lugar
    expect(validSale([2, 4], 3)).toBe(true); // escolheu o de 2, ainda faltava: pôde pegar o de 4
    expect(validSale([2], 3)).toBe(false); // não paga
  });
});

describe('modo "sem moedinhas"', () => {
  // A compra a casa 3 (preço 2); B fica devendo ao cair nela.
  const setupDebt = (bCoins: number, bOwns: number[] = []) => {
    const rules = rulesWith(simpleBoard);
    const s = run(game(rules, { endMode: 'broke', doublesRollAgain: false, rentExtra: 0 }), rules, roll(1, 2), { type: 'buy' }).state;
    s.players[1].coins = bCoins;
    bOwns.forEach((i) => (s.owners[i] = 'b'));
    return { rules, s };
  };

  it('com moedinhas, paga e o jogo segue', () => {
    const { rules, s } = setupDebt(5);
    const r = run(s, rules, roll(1, 2));
    expect(r.state.phase.kind).toBe('roll');
    expect(r.state.players.map((p) => p.coins)).toEqual([5, 3]);
  });

  it('sem moedas mas com lugares: fica devendo e pode vender um lugar para pagar', () => {
    const { rules, s } = setupDebt(1, [5]);
    let r = run(s, rules, roll(1, 2));
    expect(r.state.phase).toEqual({ kind: 'debt', square: 3, creditor: 0, amount: 2 });
    r = run(r.state, rules, { type: 'sell', squares: [5] }); // vende por 2: fica com 3, paga 2
    expect(r.state.owners[5]).toBeNull();
    expect(r.state.players.map((p) => p.coins)).toEqual([5, 1]);
    expect(r.state.phase.kind).toBe('roll');
    expect(r.state.current).toBe(0);
  });

  it('não dá para pagar de jeito nenhum (moedas + lugares < dívida): sai na hora e os lugares voltam ao jogo', () => {
    const board = [start, place(2), place(2), place(4), ...Array.from({ length: 8 }, () => place(2))];
    const rules = rulesWith(board);
    const players = [...two, { id: 'c', name: '', characterId: 'dino' }];
    const s = run(game(rules, { endMode: 'broke', doublesRollAgain: false }, players), rules, roll(1, 2), { type: 'buy' }).state; // A compra o de 4
    s.players[1].coins = 0;
    s.owners[1] = 'b'; // vale 2, deve 4
    const r = run(s, rules, roll(1, 2));
    expect(r.state.players[1].out).toBe(true);
    expect(r.state.owners[1]).toBeNull();
    expect(r.events).toContainEqual({ type: 'bankrupt', player: 1, creditor: 0, coins: 0, remaining: 2, freed: [1] });
    expect(r.state.phase.kind).toBe('roll');
    expect(r.state.current).toBe(2);
  });

  it('vende vários lugares de uma vez quando um só não basta, paga e fica com a sobra', () => {
    const board = [start, place(2), place(2), place(4), ...Array.from({ length: 8 }, () => place(2))];
    const rules = rulesWith(board);
    const s = run(game(rules, { endMode: 'broke', doublesRollAgain: false, rentExtra: 0 }), rules, roll(1, 2), { type: 'buy' }).state; // A compra o lugar de 4
    s.players[1].coins = 1;
    s.owners[1] = 'b';
    s.owners[2] = 'b';
    const r = run(s, rules, roll(1, 2), { type: 'sell', squares: [1, 2] }); // falta 3: precisa dos dois
    expect(r.state.owners.slice(1, 3)).toEqual([null, null]);
    expect(r.state.players[1].coins).toBe(1); // 1 + 4 - 4
    expect(r.state.phase.kind).toBe('roll');
  });

  it('não deixa vender mais que o necessário (nem tudo) e não existe mais "dar ao dono"', () => {
    const { rules, s } = setupDebt(0, [5, 7]); // deve 2: um lugar de 2 já paga
    const r = run(s, rules, roll(1, 2));
    expect(r.state.phase.kind).toBe('debt');
    expect(() => run(r.state, rules, { type: 'sell', squares: [5, 7] })).toThrow();
    expect(run(r.state, rules, { type: 'sell', squares: [5] }).state.owners[7]).toBe('b');
  });

  it('vender menos que a dívida não vale', () => {
    const board = [start, place(2), place(2), place(4), ...Array.from({ length: 8 }, () => place(2))];
    const rules = rulesWith(board);
    const s = run(game(rules, { endMode: 'broke', doublesRollAgain: false, rentExtra: 0 }), rules, roll(1, 2), { type: 'buy' }).state;
    s.players[1].coins = 0;
    s.owners[1] = 'b';
    s.owners[2] = 'b';
    const r = run(s, rules, roll(1, 2)); // deve 4
    expect(() => run(r.state, rules, { type: 'sell', squares: [1] })).toThrow();
  });

  it('não aceita lugar que não é do jogador nem lista vazia', () => {
    const { rules, s } = setupDebt(0, [5]);
    const r = run(s, rules, roll(1, 2));
    expect(() => run(r.state, rules, { type: 'sell', squares: [3] })).toThrow();
    expect(() => run(r.state, rules, { type: 'sell', squares: [] })).toThrow();
  });

  it('sem moedas e sem lugares: sai do jogo; com 2 jogadores, o outro vence', () => {
    const { rules, s } = setupDebt(1);
    const r = run(s, rules, roll(1, 2));
    expect(r.state.players[1].out).toBe(true);
    expect(r.state.players[0].coins).toBe(4);
    expect(r.state.phase.kind).toBe('over');
    const over = r.events.find((e) => e.type === 'gameOver');
    expect(over && over.type === 'gameOver' && over.winners).toEqual([0]);
  });

  it('com 3 jogadores, quem sai é pulado e o jogo continua até sobrar um', () => {
    const rules = rulesWith(simpleBoard);
    const players = [...two, { id: 'c', name: '', characterId: 'dino' }];
    let s = run(game(rules, { endMode: 'broke', doublesRollAgain: false, rentExtra: 2 }, players), rules, roll(1, 2), { type: 'buy' }).state;
    s.players[1].coins = 0;
    let r = run(s, rules, roll(1, 2)); // B sai
    expect(r.state.players[1].out).toBe(true);
    expect(r.state.current).toBe(2);
    expect(r.state.phase.kind).toBe('roll');
    r = run(r.state, rules, roll(1, 2)); // C paga 2 ao A
    expect(r.state.current).toBe(0); // pula o B
  });

  it('não tem limite de voltas', () => {
    const rules = rulesWith(simpleBoard);
    const s = game(rules, { endMode: 'broke', laps: 1, doublesRollAgain: false });
    s.players[0].position = 10;
    s.players[0].travelled = 10;
    const r = run(s, rules, roll(1, 2), { type: 'skip' });
    expect(r.state.players[0].finished).toBeFalsy();
    expect(r.state.phase.kind).toBe('roll');
  });

  it('simulação: partidas "até sobrar um" rodam sem erro nem moeda negativa', async () => {
    // Obs.: com dinheiro normal (decisão do usuário) muitas partidas não terminam sozinhas;
    // aqui só garantimos que as regras de dívida, venda, entrega e saída nunca quebram.
    const { botDecision } = await import('./bot');
    const rules = { board: BOARD, cards: CARDS };
    let seed = 99;
    const rnd = () => {
      let v: number;
      [v, seed] = nextRandom(seed);
      return v;
    };
    let ended = 0;
    for (let g = 0; g < 90; g++) {
      const n = 2 + (g % 3);
      const players = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: '', characterId: 'leao' }));
      let s = createGame(players, { ...DEFAULT_CONFIG, endMode: 'broke' }, rules, g);
      let rolls = 0;
      while (s.phase.kind !== 'over' && rolls < 300) {
        let action: Action;
        if (s.phase.kind === 'roll') {
          action = { type: 'roll', dice: [1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)] as DicePair };
          rolls++;
        } else action = botDecision(s, rules)!;
        s = reduce(s, action, rules).state;
        for (const p of s.players) expect(p.coins).toBeGreaterThanOrEqual(0);
      }
      if (s.phase.kind === 'over') {
        ended++;
        expect(s.players.filter((p) => !p.out)).toHaveLength(1);
      }
    }
    expect(ended).toBeGreaterThan(0);
  }, 60000);
});

describe('simulação com o tabuleiro e cartas reais', () => {
  it('centenas de partidas aleatórias terminam sem moeda negativa nem erro', () => {
    const rules = { board: BOARD, cards: CARDS };
    const turnsPerPlayer: Record<number, number[]> = { 2: [], 3: [], 4: [] };
    let seed = 123;
    const rnd = () => {
      let v: number;
      [v, seed] = nextRandom(seed);
      return v;
    };
    for (let g = 0; g < 600; g++) {
      const n = 2 + (g % 3);
      const players = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: '', characterId: 'leao' }));
      let s = createGame(players, { ...DEFAULT_CONFIG, endMode: 'laps' }, rules, g);
      let rolls = 0;
      while (s.phase.kind !== 'over') {
        let action: Action;
        if (s.phase.kind === 'roll') {
          action = { type: 'roll', dice: [1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)] as DicePair };
          rolls++;
        } else if (s.phase.kind === 'buy') action = rnd() < 0.8 ? { type: 'buy' } : { type: 'skip' };
        else action = botDecision(s, rules)!; // dívida ou presente (pula quem saiu)
        s = reduce(s, action, rules).state;
        for (const p of s.players) expect(p.coins).toBeGreaterThanOrEqual(0);
        expect(rolls).toBeLessThan(500);
      }
      turnsPerPlayer[n].push(rolls / n);
    }
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    // Duração: ~11-12 jogadas por jogador com 3 voltas e 28 casas (termina quando todos chegam).
    for (const n of [2, 3, 4]) {
      const a = avg(turnsPerPlayer[n]);
      expect(a).toBeGreaterThan(8);
      expect(a).toBeLessThan(16);
    }
    console.log(
      'jogadas por jogador (média):',
      Object.fromEntries(Object.entries(turnsPerPlayer).map(([k, v]) => [k, avg(v).toFixed(1)])),
    );
  }, 60000);
});

describe('computador', () => {
  const vsBot = [
    { id: 'a', name: '', characterId: 'leao' },
    { id: 'b', name: '', characterId: 'porquinho', bot: true },
  ];

  it('compra sempre que tem moedinha para pagar o lugar', async () => {
    const { botDecision } = await import('./bot');
    const rules = rulesWith(simpleBoard);
    for (const endMode of ['laps', 'time', 'broke'] as const) {
      let s = game(rules, { endMode }, vsBot);
      s = run(s, rules, roll(1, 2), { type: 'skip' }).state; // vez do computador
      s = run(s, rules, roll(2, 2)).state; // cai num lugar livre de 2
      expect(s.phase.kind).toBe('buy');
      expect(botDecision(s, rules)).toEqual({ type: 'buy' });
      s.players[1].coins = 2; // fica sem nada, mas dá para pagar: compra
      expect(botDecision(s, rules)).toEqual({ type: 'buy' });
      s.players[1].coins = 1; // não dá
      expect(botDecision(s, rules)).toEqual({ type: 'skip' });
    }
  });

  it('no presente escolhe a criança; na hora de rolar deixa para a animação', async () => {
    const { botDecision } = await import('./bot');
    const board = [start, place(2), plain('gift'), ...Array.from({ length: 9 }, () => place(2))];
    const rules = rulesWith(board);
    const s = game(rules, { doublesRollAgain: false }, vsBot);
    expect(botDecision(s, rules)).toBeNull();
    s.current = 1;
    const r = run(s, rules, roll(1, 1));
    expect(botDecision(r.state, rules)).toEqual({ type: 'gift', to: 0 });
  });

  it('partidas inteiras só com o computador decidindo terminam', async () => {
    const { botDecision } = await import('./bot');
    const rules = { board: BOARD, cards: CARDS };
    for (let g = 0; g < 200; g++) {
      let s = createGame(vsBot.map((p) => ({ ...p, bot: true })), { ...DEFAULT_CONFIG, endMode: 'laps' }, rules, g);
      let rolls = 0;
      while (s.phase.kind !== 'over' && rolls < 400) {
        const a = botDecision(s, rules) ?? ({ type: 'roll', dice: [1 + (g + rolls) % 6, 1 + (rolls * 7) % 6] as DicePair } as Action);
        if (a.type === 'roll') rolls++;
        s = reduce(s, a, rules).state;
      }
      expect(s.phase.kind).toBe('over');
    }
  });
});

describe('sair da partida (rede)', () => {
  it('quem sai perde tudo, os lugares voltam e a vez passa', async () => {
    const { removePlayer } = await import('./engine');
    const rules = rulesWith(simpleBoard);
    const players = [...two, { id: 'c', name: '', characterId: 'dino' }];
    let s = run(game(rules, { doublesRollAgain: false }, players), rules, roll(1, 2), { type: 'buy' }).state; // A compra a 3
    expect(s.current).toBe(1);
    const r = removePlayer(s, 0, rules); // A sai (não é a vez dele)
    expect(r.state.players[0].out).toBe(true);
    expect(r.state.players[0].coins).toBe(0);
    expect(r.state.owners[3]).toBeNull();
    expect(r.events[0]).toEqual({ type: 'left', player: 0, remaining: 2, freed: [3] });
    expect(r.state.current).toBe(1);
    s = removePlayer(r.state, 1, rules).state; // B sai na vez dele: sobra C, que vence
    expect(s.phase.kind).toBe('over');
  });

  it('se sai na própria vez, a vez vai para o próximo que ainda joga', async () => {
    const { removePlayer } = await import('./engine');
    const rules = rulesWith(simpleBoard);
    const players = [...two, { id: 'c', name: '', characterId: 'dino' }];
    const r = removePlayer(game(rules, {}, players), 0, rules);
    expect(r.state.current).toBe(1);
    expect(r.state.phase.kind).toBe('roll');
    expect(types(r.events)).toContain('turnStart');
  });
});

describe('quem saiu não participa mais', () => {
  it('festa, aniversário, dar ao próximo e presente pulam quem saiu', async () => {
    const { removePlayer } = await import('./engine');
    const party: CardDef = { id: 'p', deck: 'good', text: '', art: '', effect: { type: 'everyoneGains', amount: 1 } };
    const share: CardDef = { id: 's', deck: 'bad', text: '', art: '', effect: { type: 'giveNext', amount: 1 } };
    const board = [start, place(2), plain('goodCard'), plain('badCard'), ...Array.from({ length: 8 }, () => place(2))];
    const rules = rulesWith(board, [party, share]);
    const players = [...two, { id: 'c', name: '', characterId: 'dino' }];
    let s = removePlayer(game(rules, { doublesRollAgain: false }, players), 1, rules).state; // B sai
    s = run(s, rules, roll(1, 1)).state; // A: festa
    expect(s.players.map((p) => p.coins)).toEqual([6, 0, 6]);
    expect(s.current).toBe(2);
    s.current = 0;
    s.players[0].position = 1;
    s.players[0].travelled = 1;
    s = run(s, rules, roll(1, 1)).state; // A: dá ao próximo -> pula B, vai para C
    expect(s.players.map((p) => p.coins)).toEqual([5, 0, 7]);
  });
});

describe('tabuleiro', () => {
  it('preços fixos e misturados: cinco de 3, seis de 4, cinco de 5, nunca dois iguais em seguida', () => {
    const costs = BOARD.filter((sq) => sq.kind === 'place').map((sq) => sq.cost);
    expect([3, 4, 5].map((v) => costs.filter((c) => c === v).length)).toEqual([5, 6, 5]);
    costs.slice(1).forEach((c, i) => expect(c).not.toBe(costs[i]));
  });
});
