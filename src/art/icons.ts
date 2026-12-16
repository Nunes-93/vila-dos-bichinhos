// Ícones da interface e o dado. Conteúdo interno de <svg viewBox="0 0 100 100">.

import type { Die } from '../engine/types';

const O = '#4A3428'; // contorno padrão

export const coin = `<circle cx="50" cy="50" r="40" fill="#FFD23F" stroke="${O}" stroke-width="6"/><circle cx="50" cy="50" r="26" fill="none" stroke="#E0A800" stroke-width="6"/><path d="M32 36 q6 -12 20 -14" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/>`;

/** Moeda vista de lado (para as torres do placar final). */
export const coinSide = `<ellipse cx="50" cy="56" rx="44" ry="20" fill="#E0A800" stroke="${O}" stroke-width="5"/><ellipse cx="50" cy="44" rx="44" ry="20" fill="#FFD23F" stroke="${O}" stroke-width="5"/><ellipse cx="50" cy="44" rx="26" ry="10" fill="none" stroke="#E0A800" stroke-width="4"/>`;

export function flag(color: string): string {
  return `<path d="M30 92 V10" stroke="${O}" stroke-width="7" stroke-linecap="round"/><path d="M33 12 C50 4 62 22 84 14 V50 C62 58 50 40 33 48 Z" fill="${color}" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><circle cx="30" cy="9" r="6" fill="#FFD23F" stroke="${O}" stroke-width="3"/>`;
}

export const check = `<circle cx="50" cy="50" r="44" fill="#4CC163" stroke="${O}" stroke-width="5"/><path d="M28 52 L44 68 L74 34" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`;

export const cross = `<circle cx="50" cy="50" r="44" fill="#F25C54" stroke="${O}" stroke-width="5"/><path d="M33 33 L67 67 M67 33 L33 67" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/>`;


export const play = `<circle cx="50" cy="50" r="44" fill="#4CC163" stroke="${O}" stroke-width="5"/><path d="M40 28 L72 50 L40 72 Z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>`;

export const home = `<circle cx="50" cy="50" r="44" fill="#4D96FF" stroke="${O}" stroke-width="5"/><path d="M26 52 L50 30 L74 52 M34 46 V72 H66 V46" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;

export const gear = `<g fill="#9AA9C7" stroke="${O}" stroke-width="4" stroke-linejoin="round"><path d="M43 8 h14 l3 12 l10 5 l11 -6 l10 10 l-6 11 l5 10 l12 3 v14 l-12 3 l-5 10 l6 11 l-10 10 l-11 -6 l-10 5 l-3 12 h-14 l-3 -12 l-10 -5 l-11 6 l-10 -10 l6 -11 l-5 -10 l-12 -3 v-14 l12 -3 l5 -10 l-6 -11 l10 -10 l11 6 l10 -5 z"/></g><circle cx="50" cy="50" r="15" fill="#fff" stroke="${O}" stroke-width="4"/>`;

export const speaker = `<circle cx="50" cy="50" r="44" fill="#9B5DE5" stroke="${O}" stroke-width="5"/><path d="M26 42 H38 L54 28 V72 L38 58 H26 Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M62 38 q8 12 0 24 M70 30 q14 20 0 40" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`;

export const star = `<path d="M50 6 L62 36 L94 38 L69 58 L78 90 L50 72 L22 90 L31 58 L6 38 L38 36 Z" fill="#FFD23F" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><path d="M40 40 L46 30" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>`;

export const crown = `<path d="M12 74 L8 28 L32 48 L50 16 L68 48 L92 28 L88 74 Z" fill="#FFD23F" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><rect x="12" y="72" width="76" height="14" rx="4" fill="#F4B400" stroke="${O}" stroke-width="5"/><circle cx="50" cy="56" r="7" fill="#F25C54" stroke="${O}" stroke-width="3"/><circle cx="28" cy="62" r="5" fill="#4D96FF" stroke="${O}" stroke-width="3"/><circle cx="72" cy="62" r="5" fill="#6BCB77" stroke="${O}" stroke-width="3"/>`;

export const plus = `<circle cx="50" cy="50" r="44" fill="#4CC163" stroke="${O}" stroke-width="5"/><path d="M50 28 V72 M28 50 H72" stroke="#fff" stroke-width="12" stroke-linecap="round"/>`;

export const minus = `<circle cx="50" cy="50" r="44" fill="#F25C54" stroke="${O}" stroke-width="5"/><path d="M28 50 H72" stroke="#fff" stroke-width="12" stroke-linecap="round"/>`;

export const clock = `<circle cx="50" cy="52" r="40" fill="#fff" stroke="${O}" stroke-width="6"/><path d="M50 52 V28 M50 52 L66 62" stroke="${O}" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="52" r="5" fill="${O}"/><path d="M30 10 l-12 10 M70 10 l12 10" stroke="${O}" stroke-width="6" stroke-linecap="round"/>`;

export const lap = `<path d="M50 14 a36 36 0 1 1 -34 24" fill="none" stroke="#4CC163" stroke-width="12" stroke-linecap="round"/><path d="M6 30 L18 46 L32 30" fill="none" stroke="#4CC163" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Mão segurando dados = dado físico. */

/** Bolinhas de cada face do dado (centros no viewBox 100). */
const PIPS: Record<Die, [number, number][]> = {
  1: [[50, 50]],
  2: [[29, 29], [71, 71]],
  3: [[29, 29], [50, 50], [71, 71]],
  4: [[29, 29], [71, 29], [29, 71], [71, 71]],
  5: [[29, 29], [71, 29], [50, 50], [29, 71], [71, 71]],
  6: [[29, 27], [71, 27], [29, 50], [71, 50], [29, 73], [71, 73]],
};

export function dieFace(value: Die, color = '#FFFFFF', dot = O): string {
  const pips = PIPS[value].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${dot}"/>`).join('');
  return `<rect x="6" y="6" width="88" height="88" rx="20" fill="${color}" stroke="${O}" stroke-width="5"/><path d="M18 26 q2 -8 10 -9" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>${pips}`;
}

/** Linha de bolinhas (como no dado) para números de 1 a 6 em efeitos de cartas. */
export function dots(n: number, color = O): string {
  return dieFace(Math.max(1, Math.min(6, n)) as Die, '#FFFFFF', color);
}

/** Pegadas: "anda casas". */
export const steps = `<g fill="#7A4E2D" stroke="${O}" stroke-width="3"><ellipse cx="34" cy="64" rx="11" ry="16"/><circle cx="26" cy="42" r="4"/><circle cx="34" cy="40" r="4"/><circle cx="42" cy="42" r="4"/><ellipse cx="66" cy="44" rx="11" ry="16"/><circle cx="58" cy="22" r="4"/><circle cx="66" cy="20" r="4"/><circle cx="74" cy="22" r="4"/></g>`;

// As duas setas sao da mesma cor do resto dos tracos. Uma laranja e a outra verde pareciam
// dizer coisas diferentes, e no carrossel ficavam duas manchas de cor soltas no ceu.
export const arrowRight = `<path d="M10 50 H74 M56 28 L80 50 L56 72" fill="none" stroke="${O}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>`;
export const arrowLeft = `<path d="M90 50 H26 M44 28 L20 50 L44 72" fill="none" stroke="${O}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Em breve: ampulheta. */
export const hourglass = `<path d="M28 12 H72 M28 88 H72" stroke="${O}" stroke-width="7" stroke-linecap="round"/><path d="M33 14 C33 38 50 42 50 50 C50 58 33 62 33 86 H67 C67 62 50 58 50 50 C50 42 67 38 67 14 Z" fill="#FFF6DA" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><path d="M40 78 C44 68 56 68 60 78 Z M42 26 H58 C56 34 44 34 42 26 Z" fill="#F6C343"/>`;
/** Sair do jogo: porta aberta com uma seta para fora. */
export const exitDoor = `<circle cx="50" cy="50" r="44" fill="#fff" stroke="${O}" stroke-width="5"/><rect x="24" y="24" width="32" height="52" rx="4" fill="#FFB86B" stroke="${O}" stroke-width="5"/><circle cx="48" cy="51" r="3.5" fill="${O}"/><path d="M52 50 H80 M70 40 L80 50 L70 60" fill="none" stroke="${O}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
export const lock = `<path d="M32 44 V32 a18 18 0 0 1 36 0 V44" fill="none" stroke="${O}" stroke-width="8"/><rect x="22" y="42" width="56" height="44" rx="10" fill="#FFD23F" stroke="${O}" stroke-width="5"/><circle cx="50" cy="60" r="6" fill="${O}"/><path d="M50 62 V74" stroke="${O}" stroke-width="6" stroke-linecap="round"/>`;

export const bell = `<path d="M50 12 c-18 0 -26 14 -26 30 v16 l-10 14 h72 l-10 -14 v-16 c0 -16 -8 -30 -26 -30 z" fill="#FFD23F" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><circle cx="50" cy="80" r="8" fill="#F4B400" stroke="${O}" stroke-width="4"/><path d="M8 30 q-4 12 2 22 M92 30 q4 12 -2 22" fill="none" stroke="${O}" stroke-width="4" stroke-linecap="round"/>`;

export const note = `<circle cx="50" cy="50" r="44" fill="#4ECDC4" stroke="${O}" stroke-width="5"/><path d="M42 68 V30 L70 24 V60" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><ellipse cx="36" cy="68" rx="9" ry="7" fill="#fff"/><ellipse cx="64" cy="61" rx="9" ry="7" fill="#fff"/>`;

/** Balão de fala = narração. */
export const talk = `<circle cx="50" cy="50" r="44" fill="#FF9F1C" stroke="${O}" stroke-width="5"/><path d="M24 30 H76 V60 H48 L34 74 V60 H24 Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><circle cx="38" cy="45" r="4" fill="#FF9F1C"/><circle cx="50" cy="45" r="4" fill="#FF9F1C"/><circle cx="62" cy="45" r="4" fill="#FF9F1C"/>`;

/** Moeda apagada com risco = "sem moedinhas". */
export const noCoins = `<circle cx="50" cy="50" r="38" fill="#EDE3D3" stroke="${O}" stroke-width="5" stroke-dasharray="10 7"/><circle cx="50" cy="50" r="22" fill="none" stroke="#CBB9A6" stroke-width="5"/><path d="M20 80 L80 20" stroke="#F25C54" stroke-width="10" stroke-linecap="round"/>`;

/** Robozinho = jogador do computador. */
export const robot = `<path d="M50 6 V18" stroke="${O}" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="7" r="6" fill="#F25C54" stroke="${O}" stroke-width="3"/><rect x="16" y="18" width="68" height="56" rx="16" fill="#9AA9C7" stroke="${O}" stroke-width="5"/><rect x="8" y="36" width="10" height="20" rx="4" fill="#7D8BA8" stroke="${O}" stroke-width="4"/><rect x="82" y="36" width="10" height="20" rx="4" fill="#7D8BA8" stroke="${O}" stroke-width="4"/><circle cx="36" cy="42" r="9" fill="#fff" stroke="${O}" stroke-width="4"/><circle cx="64" cy="42" r="9" fill="#fff" stroke="${O}" stroke-width="4"/><circle cx="37" cy="43" r="4" fill="${O}"/><circle cx="65" cy="43" r="4" fill="${O}"/><path d="M36 60 H64" stroke="${O}" stroke-width="5" stroke-linecap="round"/><path d="M30 80 H70 L66 94 H34 Z" fill="#7D8BA8" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>`;

/** Wi-Fi = jogar em rede. */
export const wifi = `<circle cx="50" cy="50" r="44" fill="#4D96FF" stroke="${O}" stroke-width="5"/><path d="M24 44 a38 38 0 0 1 52 0 M33 54 a24 24 0 0 1 34 0 M42 64 a11 11 0 0 1 16 0" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="73" r="5" fill="#fff"/>`;

/** Dois quadradinhos = copiar. */
export const copyIcon = `<rect x="30" y="14" width="50" height="58" rx="9" fill="#fff" stroke="${O}" stroke-width="6"/><rect x="18" y="28" width="50" height="58" rx="9" fill="#DEEAFB" stroke="${O}" stroke-width="6"/>`;

/** Quadradinho com setinha = compartilhar. */
/**
 * Compartilhar: os tres pontinhos ligados, como no Android. O desenho de antes era a caixinha
 * com a seta para cima do iPhone, que aqui era lida como "enviar arquivo", nao como "mandar
 * para alguem". As linhas entram por dentro das bolinhas, que sao desenhadas por cima.
 */
export const shareIcon = `<path d="M34 46 L66 29 M34 54 L66 71" fill="none" stroke="${O}" stroke-width="7" stroke-linecap="round"/><circle cx="28" cy="50" r="12" fill="#fff" stroke="${O}" stroke-width="7"/><circle cx="72" cy="25" r="12" fill="#fff" stroke="${O}" stroke-width="7"/><circle cx="72" cy="75" r="12" fill="#fff" stroke="${O}" stroke-width="7"/>`;

/** Setinha para baixo numa bandeja = baixar a versão nova. Branco: vai no botão verde. */
export const downloadIcon = `<path d="M30 60 H22 a6 6 0 0 0 -6 6 V80 a6 6 0 0 0 6 6 H78 a6 6 0 0 0 6 -6 V66 a6 6 0 0 0 -6 -6 H70" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M50 12 V62 M34 46 L50 62 L66 46" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
