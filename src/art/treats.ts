// Guloseimas e brinquedos da Vila (SVG 100×100 em código), usados por mais de um jogo:
// cartas da Memória, pedidos da Cozinha e o que mais precisar.

const O = '#4A3428';

export const apple = `<circle cx="50" cy="58" r="33" fill="#F25C54" stroke="${O}" stroke-width="5"/><path d="M50 26 q3 -12 13 -15" fill="none" stroke="${O}" stroke-width="5" stroke-linecap="round"/><ellipse cx="66" cy="16" rx="11" ry="6" fill="#6BCB77" stroke="${O}" stroke-width="4" transform="rotate(-20 66 16)"/><ellipse cx="38" cy="46" rx="7" ry="10" fill="#fff" opacity=".45"/>`;

export const cookie = `<circle cx="50" cy="50" r="40" fill="#E2B27A" stroke="${O}" stroke-width="5"/>${[
  [36, 36], [60, 32], [46, 56], [66, 60], [34, 64],
].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="#6B4226"/>`).join('')}`;

export const ball = `<circle cx="50" cy="50" r="40" fill="#FFD23F" stroke="${O}" stroke-width="5"/><path d="M50 26 l7 15 l16 2 l-12 11 l3 16 l-14 -8 l-14 8 l3 -16 l-12 -11 l16 -2z" fill="#fff" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>`;

export const strawberry = `<path d="M50 92 C22 72 16 44 28 32 C38 24 62 24 72 32 C84 44 78 72 50 92Z" fill="#F25C54" stroke="${O}" stroke-width="5" stroke-linejoin="round"/>${[
  [40, 46], [56, 44], [48, 58], [36, 62], [62, 60], [50, 74],
].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="3.4" fill="#FFE8A3"/>`).join('')}<path d="M32 30 L42 22 L50 30 L58 22 L68 30 L58 34 L50 30 L42 34 Z" fill="#6BCB77" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>`;

export const rocket = `<path d="M50 6 C66 20 70 44 66 66 L34 66 C30 44 34 20 50 6Z" fill="#fff" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><circle cx="50" cy="34" r="9" fill="#8FD8FF" stroke="${O}" stroke-width="4"/><path d="M34 52 L20 70 L34 68Z M66 52 L80 70 L66 68Z" fill="#F25C54" stroke="${O}" stroke-width="4" stroke-linejoin="round"/><path d="M40 66 L50 90 L60 66Z" fill="#FFB84D" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>`;
