// Cozinha da Vila: o que o computador faz na cozinha dele (e na de quem caiu da rede).
// Ele cozinha num ritmo de criança — pensa entre um item e outro, às vezes tira a comida
// crua da chapa e de vez em quando esquece e deixa queimar. É para dar para ganhar dele.

import type { BotPlan } from '../../types';
import { itemKind, missing, type CMove, type CState } from './types';

/** Quanto ele demora entre uma coisa e outra (ms), por nível. Devagar de propósito: nos
 *  primeiros passos ele atende uns 7 fregueses por rodada, que é o que uma criança de 4 anos
 *  faz com calma. Quem já pegou o jeito ganha dele. */
export const PACE: Record<string, [number, number]> = {
  passos: [3000, 4800],
  contador: [2000, 3400],
  olho: [1400, 2400],
};

/** De vez em quando ele tira a comida crua da chapa... */
export const BOT_RAW = 0.12;
/** ...ou esquece e deixa queimar. */
export const BOT_BURN = 0.08;

const between = (random: () => number, a: number, b: number) => Math.round(a + random() * (b - a));

export function cozinhaBotPlan(s: CState, pid: string, random: () => number, now: number): (BotPlan<CMove> & { key: string }) | null {
  const me = s.players.find((p) => p.id === pid);
  if (!me || me.out || s.phase.kind !== 'open' || !me.client) return null;
  // O pedido fechou: o freguês leva sozinho, não há nada a fazer.
  if (me.deliver) return null;
  const key = `${me.served}:${me.tray.length}:${me.cook ? me.cook.item : '-'}`;
  const [slow, fast] = PACE[s.difficulty] ?? PACE.passos;

  // Está com a mão na chapa (ou na torneira): decide quando tirar.
  if (me.cook) {
    const luck = random();
    const window = Math.max(1, me.cook.burn - me.cook.ready);
    const wait =
      luck < BOT_RAW
        ? (me.cook.ready - now) * 0.6
        : luck > 1 - BOT_BURN
          ? me.cook.burn - now + 250
          : me.cook.ready - now + window * (0.15 + random() * 0.45);
    return { key, delayMs: Math.max(80, Math.round(wait)), move: { type: 'stop' } };
  }

  const left = missing(me);
  if (!left.length) return null;
  const delayMs = between(random, slow, fast);
  const item = left[Math.min(left.length - 1, Math.floor(random() * left.length))];
  return { key, delayMs, move: itemKind(item) === 'ready' ? { type: 'take', item } : { type: 'cook', item } };
}
