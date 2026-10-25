// Festival dos Números: o que o computador faz por um bichinho-robô (ou por quem caiu da rede).
// Responde com atraso (pensa antes), erra de propósito ~10% nas provas de competir, e nas de
// cooperar faz a parte dele — na Cesta, só a parte justa dele, para a criança também pôr.

import type { BotPlan } from '../../types';
import type { FMove, FState } from './types';

export const BOT_MISS = 0.1;

const between = (rnd: () => number, a: number, b: number) => Math.round(a + rnd() * (b - a));

export function festivalBotPlan(s: FState, pid: string, rnd: () => number, now: number): (BotPlan<FMove> & { key: string }) | null {
  const me = s.players.find((p) => p.id === pid);
  const ph = s.phase;
  if (!me || me.out || ph.kind !== 'play') return null;
  const g = ph.game;
  const key = `${s.step}:${g.kind}`;
  const miss = () => rnd() < BOT_MISS;
  switch (g.kind) {
    case 'feira': {
      if (g.answers[pid]) return null;
      const count = miss() ? Math.max(1, g.target + (rnd() < 0.5 ? -1 : 1)) : g.target;
      return { key, delayMs: between(rnd, 3000, 7000), move: { type: 'deliver', count } };
    }
    case 'aguia': {
      if (g.answers[pid]) return null;
      const wrong = g.options.filter((o) => o !== g.count);
      const choice = miss() && wrong.length ? wrong[Math.floor(rnd() * wrong.length)] : g.count;
      return { key, delayMs: Math.max(0, g.showUntil - now) + between(rnd, 1000, 3000), move: { type: 'answer', choice } };
    }
    case 'mais': {
      if (g.answers[pid]) return null;
      const options = [...Object.keys(g.plates), '='];
      const wrong = options.filter((o) => o !== g.answer);
      const choice = miss() ? wrong[Math.floor(rnd() * wrong.length)] : g.answer;
      return { key, delayMs: between(rnd, 2000, 5000), move: { type: 'answer', choice } };
    }
    case 'bingo': {
      const n = g.draws[g.draw];
      if (g.marked[pid] !== undefined || !g.cards[pid]?.includes(n)) return null;
      if (miss()) return null; // às vezes não vê
      return { key: `${key}:${g.draw}`, delayMs: between(rnd, 1200, 3500), move: { type: 'mark', n } };
    }
    case 'trem':
      return g.owner[g.next] === pid ? { key, delayMs: between(rnd, 900, 1800), move: { type: 'wagon', n: g.next } } : null;
    case 'foguete':
      return g.owner[g.current] === pid ? { key, delayMs: between(rnd, 700, 1500), move: { type: 'count', n: g.current } } : null;
    case 'cesta': {
      const total = Object.values(g.put).reduce((a, b) => a + b, 0);
      const mine = g.put[pid] ?? 0;
      const fair = Math.ceil(g.target / Object.keys(g.put).length);
      if (total > g.target && mine > 0) return { key, delayMs: between(rnd, 900, 1600), move: { type: 'put', delta: -1 } };
      if (total < g.target && mine < Math.min(fair, g.stock[pid] ?? 0)) return { key, delayMs: between(rnd, 1100, 2200), move: { type: 'put', delta: 1 } };
      return null;
    }
  }
}
