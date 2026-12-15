import { describe, expect, it } from 'vitest';
import { pickStarter } from './starter';

describe('sorteio de quem começa', () => {
  const ids = ['p1', 'p2', 'p3'];

  it('sorteia entre todos na primeira partida', () => {
    expect(pickStarter(ids, [], () => 0)).toEqual({ index: 0, past: ['p1'] });
    expect(pickStarter(ids, [], () => 0.5)).toEqual({ index: 1, past: ['p2'] });
    expect(pickStarter(ids, [], () => 0.99)).toEqual({ index: 2, past: ['p3'] });
  });

  it('não sorteia de novo quem já começou, até todos terem começado', () => {
    let past: string[] = [];
    const seen: string[] = [];
    for (let game = 0; game < 3; game++) {
      const r = pickStarter(ids, past, () => 0);
      past = r.past;
      seen.push(ids[r.index]);
    }
    expect(seen.sort()).toEqual(ids); // os três começaram, um por partida
  });

  it('depois de todos começarem, a roda recomeça sem repetir o último', () => {
    const r = pickStarter(ids, ['p2', 'p3', 'p1'], () => 0.99);
    expect(ids[r.index]).not.toBe('p1');
    expect(r.past).toEqual([ids[r.index]]);
  });

  it('ninguém começa duas vezes seguidas, em partida nenhuma', () => {
    for (let seed = 1; seed <= 50; seed++) {
      let r = seed;
      const random = () => ((r = (r * 48271) % 2147483647) / 2147483647);
      for (const n of [2, 3, 4]) {
        const list = Array.from({ length: n }, (_, i) => `p${i + 1}`);
        let past: string[] = [];
        let before = '';
        for (let game = 0; game < 12; game++) {
          const pick = pickStarter(list, past, random);
          const who = list[pick.index];
          expect(who).not.toBe(before);
          before = who;
          past = pick.past;
        }
      }
    }
  });

  it('quem saiu da sala sai da lista', () => {
    const r = pickStarter(['p1', 'p2'], ['p3', 'p4'], () => 0);
    expect(r.past).toEqual(['p1']);
  });
});
