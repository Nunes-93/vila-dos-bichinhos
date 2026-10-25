// Efeitos: moedinhas voando entre lugares e confete.

import { coin } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { center, h, remPx, svg, wait } from '../dom';

type Point = { x: number; y: number };
type Spot = Element | Point;

const toPoint = (s: Spot): Point => (s instanceof Element ? center(s) : s);

let layer: HTMLElement | null = null;
function fxLayer(): HTMLElement {
  if (!layer || !layer.isConnected) {
    layer = h('div', { class: 'fx-layer' });
    document.body.append(layer);
  }
  return layer;
}

/** Faz `n` moedinhas voarem de um ponto a outro, uma depois da outra. */
export async function flyCoins(from: Spot, to: Spot, n: number, opts: { sound?: 'coin' | 'lose' } = {}): Promise<void> {
  if (n <= 0) return;
  const a = toPoint(from);
  const b = toPoint(to);
  const size = remPx() * 5;
  const flights: Promise<void>[] = [];
  for (let i = 0; i < Math.min(n, 12); i++) {
    const el = h('div', { class: 'flying-coin', html: svg(coin) });
    el.style.width = el.style.height = `${size}px`;
    fxLayer().append(el);
    const lift = Math.min(160, Math.abs(b.x - a.x) * 0.3 + 60);
    const anim = el.animate(
      [
        { transform: `translate(${a.x - size / 2}px, ${a.y - size / 2}px) scale(.6)`, opacity: 0 },
        { transform: `translate(${a.x - size / 2}px, ${a.y - size / 2}px) scale(1.1)`, opacity: 1, offset: 0.12 },
        {
          transform: `translate(${(a.x + b.x) / 2 - size / 2}px, ${Math.min(a.y, b.y) - lift - size / 2}px) scale(1.2)`,
          offset: 0.55,
        },
        { transform: `translate(${b.x - size / 2}px, ${b.y - size / 2}px) scale(.8)`, opacity: 1 },
      ],
      { duration: 750, delay: i * 160, easing: 'ease-in-out', fill: 'forwards' },
    );
    flights.push(
      anim.finished.then(() => {
        el.remove();
        if (opts.sound === 'lose') sfx.coinLose();
        else sfx.coin();
      }),
    );
  }
  await Promise.all(flights);
}

const CONFETTI = ['#F25C54', '#FF9F1C', '#FFE066', '#6BCB77', '#4ECDC4', '#4D96FF', '#9B5DE5', '#FF8FB1'];

export function confetti(count = 70, durationMs = 2600): void {
  const w = window.innerWidth;
  const hgt = window.innerHeight;
  const r = remPx();
  for (let i = 0; i < count; i++) {
    const el = h('div', { class: 'confetti' });
    const size = r * (1 + Math.random() * 1.6);
    el.style.width = `${size}px`;
    el.style.height = `${size * (0.5 + Math.random())}px`;
    el.style.background = CONFETTI[i % CONFETTI.length];
    if (Math.random() < 0.4) el.style.borderRadius = '50%';
    fxLayer().append(el);
    const x0 = Math.random() * w;
    const drift = (Math.random() - 0.5) * w * 0.3;
    el.animate(
      [
        { transform: `translate(${x0}px, ${-40}px) rotate(0deg)` },
        { transform: `translate(${x0 + drift}px, ${hgt + 40}px) rotate(${720 * (Math.random() - 0.5)}deg)` },
      ],
      { duration: durationMs * (0.7 + Math.random() * 0.6), delay: Math.random() * 500, easing: 'cubic-bezier(.3,.6,.6,1)' },
    ).finished.then(() => el.remove());
  }
}

/** Pulsinho de destaque num elemento. */
export async function bump(el: Element, cls = 'bump', ms = 500): Promise<void> {
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
  await wait(ms);
  el.classList.remove(cls);
}

/**
 * Comemoração do personagem (cada bichinho tem a sua; ver styles.css "cel-<id>").
 * `ms = 0` deixa comemorando sem parar (fim de jogo).
 */
export function celebrate(container: Element | null | undefined, characterId: string, ms = 1900): void {
  if (!container) return;
  const el = container as HTMLElement;
  [...el.classList].filter((c) => c.startsWith('cel')).forEach((c) => el.classList.remove(c));
  void el.offsetWidth;
  el.classList.add('cel', `cel-${characterId}`);
  if (ms === 0) el.classList.add('cel-loop');
  else setTimeout(() => el.classList.remove('cel', `cel-${characterId}`), ms);
}

/** Aceno (é a vez dele). */
export function wave(container: Element | null | undefined): void {
  if (!container) return;
  const el = container as HTMLElement;
  el.classList.remove('waving');
  void el.offsetWidth;
  el.classList.add('waving');
  setTimeout(() => el.classList.remove('waving'), 2100);
}
