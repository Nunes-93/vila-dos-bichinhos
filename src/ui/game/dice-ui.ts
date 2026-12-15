// Dados virtuais: um toque rola os dois e o par [dado1, dado2] vai para o motor.

import type { Die, DicePair } from '../../engine/types';
import { dieFace } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { h, svg, wait } from '../dom';

export interface DiceColors {
  color: string;
  dot: string;
}

function randomDie(): Die {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return ((buf[0] % 6) + 1) as Die;
}

/** Os dados parados mostram a última jogada (a mesma em todos os aparelhos). */
const RESTING: DicePair = [3, 4];

function dieEl(value: Die, c: DiceColors, cls = ''): HTMLElement {
  return h('div', { class: `die ${cls}`, html: svg(dieFace(value, c.color, c.dot)) });
}

export function diceResult(dice: DicePair, c: DiceColors, total = dice[0] + dice[1]): HTMLElement {
  return h(
    'div',
    { class: 'dice-result' },
    dieEl(dice[0], c, 'big'),
    dieEl(dice[1], c, 'big'),
    h('div', { class: 'dice-total' }, String(total)),
  );
}

/**
 * Dois dados grandes: um toque em qualquer um rola os dois. `autoMs`: o computador rola sozinho.
 * `rest`: como os dados ficam parados na mesa antes de rolar — a última jogada da partida, para
 * todo mundo ver exatamente a mesma coisa (antes cada aparelho sorteava a sua).
 */
export function virtualDice(c: DiceColors, onRolled: (dice: DicePair) => void, autoMs = 0, onStart?: () => void, rest: DicePair = RESTING): HTMLElement {
  let rolling = false;
  const d1 = dieEl(rest[0], c, 'big');
  const d2 = dieEl(rest[1], c, 'big');
  const zone = h('button', { class: 'dice-zone virtual', type: 'button', 'aria-label': 'Rolar os dados' }, d1, d2, h('div', { class: 'tap-hint' }));
  if (autoMs) {
    zone.classList.add('auto');
    setTimeout(() => zone.isConnected && zone.click(), autoMs);
  }
  zone.addEventListener('click', async (e) => {
    if (rolling || (autoMs && e.isTrusted)) return; // na vez do computador a criança não rola
    rolling = true;
    onStart?.();
    zone.classList.add('rolling');
    sfx.roll();
    const final: DicePair = [randomDie(), randomDie()];
    const t0 = performance.now();
    while (performance.now() - t0 < 900) {
      d1.innerHTML = svg(dieFace(randomDie(), c.color, c.dot));
      d2.innerHTML = svg(dieFace(randomDie(), c.color, c.dot));
      await wait(85);
    }
    d1.innerHTML = svg(dieFace(final[0], c.color, c.dot));
    d2.innerHTML = svg(dieFace(final[1], c.color, c.dot));
    zone.classList.remove('rolling');
    sfx.dieSettle();
    await wait(250);
    onRolled(final);
  });
  return zone;
}

/**
 * Em rede, na vez de outro jogador: os mesmos dados (na cor dele), sem toque. Quando a jogada
 * chega, `roll` faz a mesma animação de rolar e para no resultado — todos veem a mesma tela.
 */
export function remoteDice(c: DiceColors, rest: DicePair = RESTING): { el: HTMLElement; start: () => void; roll: (final: DicePair) => Promise<void> } {
  const d1 = dieEl(rest[0], c, 'big');
  const d2 = dieEl(rest[1], c, 'big');
  const el = h('div', { class: 'dice-zone virtual auto remote' }, d1, d2);
  let startedAt = 0;
  const tumble = async () => {
    while (startedAt) {
      d1.innerHTML = svg(dieFace(randomDie(), c.color, c.dot));
      d2.innerHTML = svg(dieFace(randomDie(), c.color, c.dot));
      await wait(85);
    }
  };
  const start = () => {
    if (startedAt) return;
    startedAt = performance.now();
    el.classList.add('rolling');
    sfx.roll();
    void tumble();
  };
  // Chegou o resultado: rola pelo menos o mesmo tempo do aparelho de quem jogou e para nele.
  const roll = async (final: DicePair) => {
    start();
    await wait(Math.max(0, 900 - (performance.now() - startedAt)));
    startedAt = 0;
    await wait(0);
    d1.innerHTML = svg(dieFace(final[0], c.color, c.dot));
    d2.innerHTML = svg(dieFace(final[1], c.color, c.dot));
    el.classList.remove('rolling');
    sfx.dieSettle();
    await wait(250);
  };
  return { el, start, roll };
}
