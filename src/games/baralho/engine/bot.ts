// Bicho Baralho: o que o computador faz por um bichinho-robô (ou por quem caiu da rede).
// Joga com 1 a 2 s de atraso ("olhando" as cartas): prefere a carta de número da cor da mesa,
// guarda os coringas para o fim, escolhe a cor que mais tem e esquece a campainha ~10% das vezes.

import type { BotPlan } from '../../types';
import { canPlay } from './engine';
import { BCOLORS, type BColor, type BMove, type BState, type Card } from './types';

export const BOT_MISS = 0.1;

const between = (rnd: () => number, a: number, b: number) => Math.round(a + rnd() * (b - a));

/** Melhor carta: número da mesma cor > ação da mesma cor > mesmo número/símbolo > coringa > +4. */
export function bestCard(s: BState, hand: Card[]): Card | null {
  const ok = hand.filter((c) => canPlay(s, c, hand));
  if (!ok.length) return null;
  const score = (c: Card) => (c.act === 'mais4' ? 0 : c.act === 'coringa' ? 1 : c.color === s.color ? (c.act ? 4 : 5) : 3);
  return ok.reduce((best, c) => (score(c) > score(best) || (score(c) === score(best) && c.n > best.n) ? c : best));
}

/** Cor que mais aparece na mão (para escolher depois do coringa). */
export function favoriteColor(hand: Card[]): BColor {
  const tally = BCOLORS.map((c) => hand.filter((x) => x.color === c).length);
  return BCOLORS[tally.indexOf(Math.max(...tally))];
}

export function baralhoBotPlan(s: BState, pid: string, rnd: () => number, now: number): (BotPlan<BMove> & { key: string }) | null {
  const me = s.players.find((p) => p.id === pid);
  if (!me || me.out) return null;
  const ph = s.phase;
  const key = `${s.step}:${ph.kind}`;
  const mine = s.players[s.current]?.id === pid;
  switch (ph.kind) {
    case 'play': {
      if (!mine) return null;
      const card = bestCard(s, me.hand);
      return { key, delayMs: between(rnd, 1000, 2000), move: card ? { type: 'play', card: card.id } : { type: 'draw' } };
    }
    case 'drawn':
      return mine ? { key, delayMs: between(rnd, 800, 1500), move: { type: 'play', card: ph.card } } : null;
    case 'bell': {
      if (!mine) return null;
      // Às vezes esquece: toca depois do prazo (a jogada chega tarde e não vale).
      const late = rnd() < BOT_MISS;
      return { key, delayMs: late ? ph.until - now + 800 : between(rnd, 700, 2000), move: { type: 'bell' } };
    }
    case 'chooseColor':
      return ph.by === pid ? { key, delayMs: between(rnd, 900, 1600), move: { type: 'color', color: favoriteColor(me.hand) } } : null;
    default:
      return null;
  }
}
