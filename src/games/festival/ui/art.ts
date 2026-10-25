// Desenhos do Festival dos Números (SVG 100×100 em código).

import { pipsSvg } from '../../pips';
import type { Kind } from '../engine/types';

const O = '#4A3428';

export const apple = `<circle cx="50" cy="58" r="33" fill="#F25C54" stroke="${O}" stroke-width="5"/><path d="M50 26 q3 -12 13 -15" fill="none" stroke="${O}" stroke-width="5" stroke-linecap="round"/><ellipse cx="66" cy="16" rx="11" ry="6" fill="#6BCB77" stroke="${O}" stroke-width="4" transform="rotate(-20 66 16)"/><ellipse cx="38" cy="46" rx="7" ry="10" fill="#fff" opacity=".45"/>`;

export const bird = `<path d="M20 55 Q34 28 50 50 Q66 28 80 55" fill="none" stroke="${O}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="50" cy="58" rx="12" ry="10" fill="#4D96FF" stroke="${O}" stroke-width="5"/><path d="M60 57 l9 3 l-9 3z" fill="#FFB84D" stroke="${O}" stroke-width="2"/><circle cx="54" cy="55" r="2.5" fill="${O}"/>`;

export const cookie = `<circle cx="50" cy="50" r="40" fill="#E2B27A" stroke="${O}" stroke-width="5"/>${[
  [36, 36], [60, 32], [46, 56], [66, 60], [34, 64],
].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="#6B4226"/>`).join('')}`;

export const ball = `<circle cx="50" cy="50" r="40" fill="#FFD23F" stroke="${O}" stroke-width="5"/><path d="M50 26 l7 15 l16 2 l-12 11 l3 16 l-14 -8 l-14 8 l3 -16 l-12 -11 l16 -2z" fill="#fff" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>`;

export const strawberry = `<path d="M50 92 C22 72 16 44 28 32 C38 24 62 24 72 32 C84 44 78 72 50 92Z" fill="#F25C54" stroke="${O}" stroke-width="5" stroke-linejoin="round"/>${[
  [40, 46], [56, 44], [48, 58], [36, 62], [62, 60], [50, 74],
].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="3.4" fill="#FFE8A3"/>`).join('')}<path d="M32 30 L42 22 L50 30 L58 22 L68 30 L58 34 L50 30 L42 34 Z" fill="#6BCB77" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>`;

export const rocket = `<path d="M50 6 C66 20 70 44 66 66 L34 66 C30 44 34 20 50 6Z" fill="#fff" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><circle cx="50" cy="34" r="9" fill="#8FD8FF" stroke="${O}" stroke-width="4"/><path d="M34 52 L20 70 L34 68Z M66 52 L80 70 L66 68Z" fill="#F25C54" stroke="${O}" stroke-width="4" stroke-linejoin="round"/><path d="M40 66 L50 90 L60 66Z" fill="#FFB84D" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>`;

/** Vagão (cor de quem é o dono) com o número ou as bolinhas. */
export function wagon(color: string, label: string): string {
  return `<rect x="10" y="26" width="80" height="48" rx="8" fill="${color}" stroke="${O}" stroke-width="5"/><circle cx="30" cy="80" r="10" fill="#4A3428"/><circle cx="70" cy="80" r="10" fill="#4A3428"/><circle cx="30" cy="80" r="4" fill="#ccc"/><circle cx="70" cy="80" r="4" fill="#ccc"/>${label}`;
}

export const locomotive = `<rect x="8" y="34" width="62" height="40" rx="8" fill="#4D96FF" stroke="${O}" stroke-width="5"/><rect x="44" y="16" width="26" height="22" rx="4" fill="#4D96FF" stroke="${O}" stroke-width="5"/><rect x="14" y="20" width="12" height="16" fill="#4A3428"/><path d="M70 50 L92 62 L70 74Z" fill="#FFD23F" stroke="${O}" stroke-width="4"/><circle cx="26" cy="80" r="10" fill="#4A3428"/><circle cx="58" cy="80" r="10" fill="#4A3428"/>`;

export const basket = `<path d="M8 40 H92 L82 90 H18Z" fill="#E2B27A" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><path d="M20 40 Q50 0 80 40" fill="none" stroke="${O}" stroke-width="6"/><path d="M22 56 H78 M26 72 H74" stroke="#B9874E" stroke-width="4"/>`;

export const team = `<circle cx="32" cy="38" r="14" fill="#FFD23F" stroke="${O}" stroke-width="5"/><circle cx="68" cy="38" r="14" fill="#8FD8FF" stroke="${O}" stroke-width="5"/><path d="M10 86 Q32 50 50 70 Q68 50 90 86" fill="#FFF6DA" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><path d="M40 64 Q50 56 60 64" fill="none" stroke="#F25C54" stroke-width="6" stroke-linecap="round"/>`;

/** Mãozinha com `n` dedos levantados (1 a 5): só os levantados aparecem, bem separados. */
export function hand(n: number): string {
  const k = Math.max(1, Math.min(5, n));
  const fingers = Array.from({ length: k }, (_, i) => {
    const x = 50 + (i - (k - 1) / 2) * 15;
    return `<rect x="${x - 6}" y="10" width="12" height="44" rx="6" fill="#FFD9B0" stroke="${O}" stroke-width="4"/>`;
  }).join('');
  return `${fingers}<rect x="${50 - Math.max(18, k * 8)}" y="46" width="${Math.max(36, k * 16)}" height="44" rx="16" fill="#FFD9B0" stroke="${O}" stroke-width="4"/>`;
}

/** Bolinhas tipo dado (para contar sem o número). */
export function dots(n: number, color = '#4CC163'): string {
  if (n <= 9) return pipsSvg(n, `<circle cx="50" cy="50" r="38" fill="${color}" stroke="${O}" stroke-width="8"/>`, 6, 6, 88);
  // Mais de 9 (Cesta): duas fileiras de 5.
  return Array.from({ length: n }, (_, i) => `<circle cx="${12 + (i % 5) * 19}" cy="${i < 5 ? 34 : 66}" r="7.5" fill="${color}" stroke="${O}" stroke-width="3"/>`).join('');
}

export const KIND_ART: Record<Kind, string> = {
  feira: apple,
  aguia: bird,
  mais: cookie,
  bingo: ball,
  trem: locomotive,
  foguete: rocket,
  cesta: strawberry,
};

export const KIND_NAME: Record<Kind, string> = {
  feira: 'Feira',
  aguia: 'Olho de Águia',
  mais: 'Quem tem mais?',
  bingo: 'Bingo',
  trem: 'Trem',
  foguete: 'Foguete 10-9-8',
  cesta: 'Cesta Gigante',
};
