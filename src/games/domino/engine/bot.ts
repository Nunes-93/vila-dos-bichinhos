// Dominó da Vila: o que o computador faz por um bichinho-robô (ou por quem caiu da rede).
// Joga com 1 a 2 s de atraso ("procurando" a peça), solta primeiro as peças mais pesadas e,
// quando a peça cabe nas duas pontas, deixa aberto o número que ele mais tem na mão.

import type { BotPlan } from '../../types';
import { encaixa, pontos, temJogada } from './engine';
import type { DMove, DState, Peca, Ponta } from './types';

const between = (rnd: () => number, a: number, b: number) => Math.round(a + rnd() * (b - a));

/** Com quantas peças da mão este número ainda casa (sem contar a peça que vai sair). */
const combina = (hand: Peca[], saiu: Peca, n: number): number => hand.filter((p) => p.id !== saiu.id && (p.a === n || p.b === n)).length;

/** O número que fica aberto depois de encostar esta peça nesta ponta. */
function sobra(s: Pick<DState, 'mesa' | 'esq' | 'dir'>, peca: Peca, ponta: Ponta): number {
  if (!s.mesa.length) return ponta === 'esq' ? peca.a : peca.b;
  const n = ponta === 'esq' ? s.esq : s.dir;
  return peca.a === n ? peca.b : peca.a;
}

/** A jogada escolhida: a peça mais pesada que serve, na ponta que deixa mais jogo para depois. */
export function bestPlay(s: DState, hand: Peca[]): { peca: Peca; ponta: Ponta } | null {
  let best: { peca: Peca; ponta: Ponta; score: number } | null = null;
  for (const peca of hand) {
    for (const ponta of ['esq', 'dir'] as Ponta[]) {
      if (!encaixa(s, peca, ponta)) continue;
      // Peso da peça primeiro (solta logo as pesadas), depois quanto jogo sobra na mão.
      const score = pontos([peca]) * 10 + combina(hand, peca, sobra(s, peca, ponta));
      if (!best || score > best.score) best = { peca, ponta, score };
    }
  }
  return best && { peca: best.peca, ponta: best.ponta };
}

export function dominoBotPlan(s: DState, pid: string, rnd: () => number, now: number): (BotPlan<DMove> & { key: string }) | null {
  void now;
  const me = s.players.find((p) => p.id === pid);
  if (!me || me.out || s.phase.kind !== 'play' || s.players[s.current]?.id !== pid) return null;
  const key = `${s.step}:play`;
  if (temJogada(s, me)) {
    const escolha = bestPlay(s, me.hand)!;
    return { key, delayMs: between(rnd, 1000, 2000), move: { type: 'play', peca: escolha.peca.id, ponta: escolha.ponta } };
  }
  // Sem peça que sirva: compra enquanto houver monte; monte vazio, passa a vez.
  return { key, delayMs: between(rnd, 600, 1200), move: s.monte.length ? { type: 'draw' } : { type: 'pass' } };
}
