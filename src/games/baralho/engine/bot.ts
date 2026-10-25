// Bicho Baralho: o que o computador faz por um bichinho-robô (ou por quem caiu da rede).
// Joga com 1 a 2 s de atraso ("olhando" as cartas), prefere a carta que dá estrela, e erra de
// propósito ~10% da "Atenção!" e da campainha, para não ser imbatível.

import type { BotPlan } from '../../types';
import { canPlay, isStar } from './engine';
import { BCOLORS, type BMove, type BState, type Card } from './types';

export const BOT_MISS = 0.1;

const between = (rnd: () => number, a: number, b: number) => Math.round(a + rnd() * (b - a));

/** Melhor carta: estrela (mais 1/menos 1), depois mesma cor, depois mesma quantidade; "Atenção!" por último. */
export function bestCard(s: BState, hand: Card[]): Card | null {
  const ok = hand.filter((c) => canPlay(s, c));
  if (!ok.length) return null;
  const t = s.discard[s.discard.length - 1];
  const score = (c: Card) => (isStar(t, c) ? 4 : c.n === 0 ? 0 : c.color === s.color ? 3 : 2);
  return ok.reduce((best, c) => (score(c) > score(best) || (score(c) === score(best) && c.n > best.n) ? c : best));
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
    case 'attention': {
      if (ph.answers[pid] !== undefined) return null;
      const wrong = ph.q.options.filter((o) => o !== ph.q.answer);
      const choice = rnd() < BOT_MISS && wrong.length ? wrong[Math.floor(rnd() * wrong.length)] : ph.q.answer!;
      const wait = Math.max(0, ph.showUntil - now);
      return { key, delayMs: wait + between(rnd, 900, 3000), move: { type: 'answer', choice } };
    }
    case 'chooseColor': {
      if (ph.by !== pid) return null;
      const tally = BCOLORS.map((c) => me.hand.filter((x) => x.color === c).length);
      return { key, delayMs: between(rnd, 900, 1600), move: { type: 'color', color: BCOLORS[tally.indexOf(Math.max(...tally))] } };
    }
    default:
      return null;
  }
}
