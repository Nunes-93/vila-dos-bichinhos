// Memória da Vila: o que o computador faz por um bichinho-robô (ou por quem caiu da rede).
// Ele vira as cartas com 0,9 a 1,8 s de "pensando", lembra só parte do que apareceu (MEMORY_P,
// em engine.ts) e ainda erra de propósito ~10% das vezes em que sabe o par — para a criança ganhar.

import type { BotPlan } from '../../types';
import type { MCard, MMove, MState, Motif } from './types';

export const BOT_MISS = 0.1;

const between = (random: () => number, a: number, b: number) => Math.round(a + random() * (b - a));
const pick = <T>(items: T[], random: () => number): T | undefined => items[Math.floor(random() * items.length)];

/** Cartas que ainda estão viradas para baixo (dá para virar). */
function hiddenCards(s: MState): MCard[] {
  return s.cards.filter((c) => !c.found && !s.up.includes(c.id));
}

/** Uma carta que ele NÃO lembra (vira para descobrir); se lembra de todas, qualquer uma. */
function explore(hidden: MCard[], mem: Record<number, Motif>, random: () => number): MCard | undefined {
  const unknown = hidden.filter((c) => mem[c.id] === undefined);
  return pick(unknown.length ? unknown : hidden, random);
}

export function memoriaBotPlan(s: MState, pid: string, random: () => number): (BotPlan<MMove> & { key: string }) | null {
  const me = s.players.find((p) => p.id === pid);
  if (!me || me.out || s.phase.kind !== 'look') return null;
  if (s.players[s.current]?.id !== pid) return null;
  const hidden = hiddenCards(s);
  if (!hidden.length) return null;
  const mem = s.memory[pid] ?? {};
  const key = `${s.step}:${s.up.length}`;
  const plan = (card: MCard | undefined): (BotPlan<MMove> & { key: string }) | null =>
    card ? { key, delayMs: between(random, 900, 1800), move: { type: 'flip', card: card.id } } : null;
  const slip = random() < BOT_MISS;

  if (!s.up.length) {
    // Primeira carta: se lembra de duas iguais, começa por uma delas.
    const known = hidden.filter((c) => mem[c.id] !== undefined);
    const sure = known.find((c) => known.some((o) => o.id !== c.id && mem[o.id] === mem[c.id]));
    return plan(sure && !slip ? sure : explore(hidden, mem, random));
  }
  // Segunda carta: procura na memória uma igual à que acabou de virar.
  const first = s.cards.find((c) => c.id === s.up[0]);
  const match = first ? hidden.find((c) => mem[c.id] === first.face.motif) : undefined;
  return plan(match && !slip ? match : explore(hidden, mem, random));
}
