// Ilustrações das cartas (SVG desenhado à mão, viewBox 0 0 100 100, fundo transparente).
// Cada valor é o conteúdo interno de um <svg>. As chaves batem com o campo "art"
// de src/data/cards.ts. Estilo: chapado, contorno marrom #4A3428, carinhas fofas.

const O = '#4A3428';
const RED = '#F25C54';
const ORANGE = '#FF9F1C';
const YELLOW = '#FFE066';
const GREEN = '#6BCB77';
const TEAL = '#4ECDC4';
const BLUE = '#4D96FF';
const PURPLE = '#9B5DE5';
const PINK = '#FF8FB1';
const BROWN = '#A9744F';
const DARK_BROWN = '#7A4E2D';
const CREAM = '#FFF3D6';
const WHITE = '#fff';
const GOLD = '#FFD23F';
const GREY = '#9AA9C7';
const TAN = '#F4B860';

/** Arredonda para 1 casa (deixa o SVG curto). */
const n = (v: number) => Math.round(v * 10) / 10;

/** Atributos de contorno padrão. */
const st = (w = 3, c = O) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const S = st();

const COIN = `<circle cx="50" cy="50" r="20" fill="#FFD23F" stroke="#4A3428" stroke-width="3"/><circle cx="50" cy="50" r="13" fill="none" stroke="#E0A800" stroke-width="3"/><path d="M41 43 q3 -6 10 -7" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>`;

/** Moeda padrão centrada em (x,y); s=1 => raio 20. */
const coin = (x: number, y: number, s = 1, rot = 0) =>
  `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''} scale(${s}) translate(-50 -50)">${COIN}</g>`;

/** Carinha: olhinhos de bolinha + sorriso. */
const face = (x: number, y: number, s = 1, cheek = PINK) =>
  `<g transform="translate(${x} ${y}) scale(${s})">` +
  (cheek ? `<ellipse cx="-9" cy="4" rx="3.2" ry="2.2" fill="${cheek}" opacity=".85"/><ellipse cx="9" cy="4" rx="3.2" ry="2.2" fill="${cheek}" opacity=".85"/>` : '') +
  `<circle cx="-5" cy="0" r="2.4" fill="${O}"/><circle cx="5" cy="0" r="2.4" fill="${O}"/>` +
  `<circle cx="-4.2" cy="-.9" r=".8" fill="#fff"/><circle cx="5.8" cy="-.9" r=".8" fill="#fff"/>` +
  `<path d="M-3.5 3.6 q3.5 3.6 7 0" fill="none" ${st(2.2)}/></g>`;

/** Brilho de 4 pontas. */
const sparkle = (x: number, y: number, r = 5, fill = YELLOW) => {
  const k = r * 0.22;
  return `<path d="M${n(x)} ${n(y - r)} Q${n(x + k)} ${n(y - k)} ${n(x + r)} ${n(y)} Q${n(x + k)} ${n(y + k)} ${n(x)} ${n(y + r)} Q${n(x - k)} ${n(y + k)} ${n(x - r)} ${n(y)} Q${n(x - k)} ${n(y - k)} ${n(x)} ${n(y - r)} Z" fill="${fill}" ${st(2)}/>`;
};

/** Estrela de 5 pontas. */
const star = (x: number, y: number, R: number, fill = YELLOW, w = 2.5, rot = 0) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? R : R * 0.48;
    const a = ((-90 + rot + i * 36) * Math.PI) / 180;
    pts.push(`${n(x + r * Math.cos(a))},${n(y + r * Math.sin(a))}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}" ${st(w)}/>`;
};

/** Coração centrado em (x,y); s=1 => ~19 de largura. */
const heart = (x: number, y: number, s = 1, fill = RED, rot = 0) =>
  `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" d="M0 7 C-10 0 -9.5 -8 -4.5 -8 C-2 -8 0 -6 0 -4 C0 -6 2 -8 4.5 -8 C9.5 -8 10 0 0 7 Z" fill="${fill}" ${st(3 / s)}/>`;

/** Nuvem fofa; s=1 => ~50 de largura. */
const cloud = (x: number, y: number, s = 1, fill = WHITE) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M-17 9 Q-25 9 -25 1 Q-25 -7 -16 -7 Q-15 -17 -5 -16 Q1 -23 9 -16 Q18 -18 18 -8 Q26 -7 25 1 Q25 9 17 9 Z" fill="${fill}" ${st(3 / s)}/>`;

/** Gotinha (ponta para cima antes de girar). */
const drop = (x: number, y: number, s = 1, rot = 0, fill = BLUE) =>
  `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" d="M0 -8 C2.5 -4 6 -1 6 3 A6 6 0 0 1 -6 3 C-6 -1 -2.5 -4 0 -8 Z" fill="${fill}" ${st(2 / s)}/>`;

/** Linha grossa colorida com contorno (tubo). */
const tube = (d: string, color: string, w = 4) =>
  `<path d="${d}" fill="none" ${st(w + 5)}/><path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;

/** Linhas de movimento (traços soltos). */
const lines = (ds: string[], w = 3, c = O) => ds.map((d) => `<path d="${d}" fill="none" ${st(w, c)}/>`).join('');

/** Florzinha (margarida). */
const daisy = (x: number, y: number, s = 1, petal = WHITE) => {
  let p = '';
  for (let i = 0; i < 5; i++) {
    const a = ((-90 + i * 72) * Math.PI) / 180;
    p += `<circle cx="${n(x + 4 * s * Math.cos(a))}" cy="${n(y + 4 * s * Math.sin(a))}" r="${n(3.2 * s)}" fill="${petal}" ${st(1.6)}/>`;
  }
  return p + `<circle cx="${x}" cy="${y}" r="${n(2.6 * s)}" fill="${YELLOW}" ${st(1.6)}/>`;
};

// ---------------------------------------------------------------- cartas boas

const moedaChao = (() => {
  const blade = (x: number, y: number, h: number, lean: number) =>
    `<path d="M${x - 2.5} ${y} Q${x - 1} ${y - h * 0.6} ${x + lean} ${y - h} Q${x + 2} ${y - h * 0.5} ${x + 2.5} ${y} Z" fill="${GREEN}" ${st(2.2)}/>`;
  return (
    `<path d="M4 84 Q4 74 16 73 Q32 68 50 70 Q68 68 84 73 Q96 74 96 84 Q96 92 88 92 L12 92 Q4 92 4 84 Z" fill="${GREEN}" ${S}/>` +
    blade(16, 78, 9, -3) +
    blade(84, 78, 9, 3) +
    `<ellipse cx="50" cy="79" rx="20" ry="4" fill="${O}" opacity=".18"/>` +
    coin(50, 52, 1.2) +
    blade(30, 85, 9, -3) +
    blade(70, 85, 9, 3) +
    blade(50, 89, 6, 1) +
    sparkle(67, 36, 6, WHITE) +
    sparkle(18, 40, 6) +
    sparkle(84, 38, 7) +
    sparkle(26, 18, 4.5) +
    sparkle(76, 14, 4.5) +
    sparkle(50, 10, 3.5) +
    daisy(12, 84, 1) +
    daisy(88, 85, 1, PINK)
  );
})();

const presenteVovo =
  heart(16, 26, 1.1, RED, -15) +
  heart(84, 22, 1.25, PINK, 12) +
  heart(68, 8, 0.7, RED, 10) +
  heart(30, 9, 0.6, PINK, -8) +
  `<ellipse cx="39" cy="31" rx="11" ry="7" transform="rotate(-25 39 31)" fill="${PURPLE}" ${S}/>` +
  `<ellipse cx="61" cy="31" rx="11" ry="7" transform="rotate(25 61 31)" fill="${PURPLE}" ${S}/>` +
  `<rect x="20" y="50" width="60" height="38" rx="4" fill="${RED}" ${S}/>` +
  `<circle cx="30" cy="62" r="3" fill="${WHITE}" opacity=".8"/><circle cx="70" cy="76" r="3" fill="${WHITE}" opacity=".8"/><circle cx="30" cy="80" r="2.5" fill="${WHITE}" opacity=".8"/><circle cx="70" cy="60" r="2.5" fill="${WHITE}" opacity=".8"/>` +
  `<rect x="44" y="50" width="12" height="38" fill="${YELLOW}" ${S}/>` +
  `<rect x="15" y="38" width="70" height="15" rx="4" fill="${RED}" ${S}/>` +
  `<rect x="44" y="38" width="12" height="15" fill="${YELLOW}" ${S}/>` +
  `<path d="M47 37 L40 46 M53 37 L60 46" fill="none" ${st(3, PURPLE)}/>` +
  `<circle cx="50" cy="35" r="6" fill="${PURPLE}" ${S}/>`;

const limonada =
  // jarra
  tube('M19 40 Q5 42 7 56 Q9 68 19 68', WHITE, 4) +
  `<path d="M20 26 L48 26 Q53 25 56 21 Q58 28 52 33 L52 82 Q52 88 46 88 L24 88 Q18 88 18 82 L18 33 Q18 28 20 26 Z" fill="${WHITE}" ${S}/>` +
  `<path d="M22 42 Q30 39 35 42 Q41 45 48 42 L48 80 Q48 84 44 84 L26 84 Q22 84 22 80 Z" fill="${YELLOW}"/>` +
  `<rect x="25" y="46" width="9" height="9" rx="2" transform="rotate(-12 29 50)" fill="${WHITE}" ${st(2)}/>` +
  `<rect x="34" y="58" width="9" height="9" rx="2" transform="rotate(14 38 62)" fill="${WHITE}" ${st(2)}/>` +
  `<circle cx="30" cy="74" r="2.4" fill="${WHITE}" ${st(1.6)}/><circle cx="40" cy="78" r="1.8" fill="${WHITE}" ${st(1.4)}/><circle cx="27" cy="64" r="1.6" fill="${WHITE}" ${st(1.4)}/>` +
  `<path d="M20 26 L48 26 Q53 25 56 21 Q58 28 52 33 L52 82 Q52 88 46 88 L24 88 Q18 88 18 82 L18 33 Q18 28 20 26 Z" fill="none" ${S}/>` +
  // copo
  `<path d="M58 46 L90 46 L86 88 L62 88 Z" fill="${WHITE}" ${S}/>` +
  tube('M80 72 L80 34 Q80 28 86 27 L94 26', RED, 4) +
  `<path d="M60 56 Q67 53 74 56 Q81 59 88 56 L85 85 L63 85 Z" fill="${YELLOW}"/>` +
  `<rect x="63" y="58" width="8" height="8" rx="2" transform="rotate(15 67 62)" fill="${WHITE}" ${st(2)}/>` +
  face(74, 72, 0.9) +
  `<path d="M58 46 L90 46 L86 88 L62 88 Z" fill="none" ${S}/>` +
  `<circle cx="62" cy="45" r="10" fill="${GREEN}" ${S}/><circle cx="62" cy="45" r="6.5" fill="#C8EFA0"/><path d="M62 38.5 V51.5 M55.5 45 H68.5 M57.4 40.4 L66.6 49.6 M66.6 40.4 L57.4 49.6" ${st(1.4, WHITE)}/>` +
  sparkle(10, 22, 5, WHITE) +
  sparkle(94, 12, 4, WHITE);

const arcoIris = (() => {
  const cx = 50;
  const cy = 64;
  const cols = [RED, ORANGE, YELLOW, GREEN, BLUE];
  let s = '';
  cols.forEach((c, i) => {
    const R = 42 - i * 6;
    const r = R - 6;
    s += `<path d="M${cx - R} ${cy} A${R} ${R} 0 0 1 ${cx + R} ${cy} L${cx + r} ${cy} A${r} ${r} 0 0 0 ${cx - r} ${cy} Z" fill="${c}" ${st(2.5)}/>`;
  });
  return (
    s +
    coin(70, 84, 0.42) +
    coin(92, 84, 0.42) +
    coin(81, 80, 0.42) +
    cloud(19, 66, 0.72) +
    face(19, 66, 0.6, PINK) +
    cloud(81, 64, 0.72) +
    face(81, 64, 0.6, PINK) +
    coin(76, 86, 0.42) +
    coin(87, 87, 0.42) +
    sparkle(64, 76, 4) +
    sparkle(96, 72, 3.5) +
    sparkle(50, 10, 5) +
    sparkle(12, 30, 4)
  );
})();

const tesouro =
  `<path d="M18 52 L22 24 Q50 12 78 24 L82 52 Z" fill="${BROWN}" ${S}/>` +
  `<path d="M25 50 L28 29 Q50 20 72 29 L75 50 Z" fill="${DARK_BROWN}" ${S}/>` +
  `<path d="M20 54 Q28 36 50 34 Q72 36 80 54 Z" fill="${GOLD}" ${S}/>` +
  coin(32, 48, 0.45) +
  coin(68, 48, 0.45) +
  coin(42, 41, 0.45) +
  coin(58, 41, 0.45) +
  coin(50, 33, 0.45) +
  coin(50, 50, 0.45) +
  `<rect x="16" y="52" width="68" height="36" rx="5" fill="${BROWN}" ${S}/>` +
  `<rect x="14" y="50" width="72" height="9" rx="3" fill="${DARK_BROWN}" ${S}/>` +
  `<rect x="24" y="59" width="8" height="29" fill="${GOLD}" ${S}/>` +
  `<rect x="68" y="59" width="8" height="29" fill="${GOLD}" ${S}/>` +
  `<rect x="42" y="58" width="16" height="16" rx="3" fill="${GOLD}" ${S}/>` +
  `<circle cx="50" cy="64" r="2.4" fill="${O}"/><path d="M50 65 L50 70" ${st(2.6)}/>` +
  coin(10, 86, 0.38, -20) +
  coin(91, 84, 0.38, 15) +
  sparkle(14, 30, 6) +
  sparkle(86, 32, 5) +
  sparkle(50, 8, 5) +
  sparkle(30, 18, 3) ;

const toyCar = (x: number, y: number, s: number, rot: number) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">` +
  `<path d="M-14 3 L-14 -4 Q-13 -6 -9 -6 L-5 -13 Q-4 -14 -2 -14 L6 -14 Q8 -14 9 -12 L12 -6 Q15 -6 15 -3 L15 3 Z" fill="${YELLOW}" ${st(2.5 / s)}/>` +
  `<path d="M-3 -11.5 L6 -11.5 L8.5 -6.5 L-4.5 -6.5 Z" fill="${TEAL}" ${st(2 / s)}/>` +
  `<circle cx="-7" cy="3" r="4.2" fill="${O}"/><circle cx="8" cy="3" r="4.2" fill="${O}"/>` +
  `<circle cx="-7" cy="3" r="1.6" fill="${GREY}"/><circle cx="8" cy="3" r="1.6" fill="${GREY}"/></g>`;

const caixaBrinquedos =
  // ursinho
  `<circle cx="18" cy="29" r="5.5" fill="${BROWN}" ${S}/><circle cx="38" cy="29" r="5.5" fill="${BROWN}" ${S}/>` +
  `<circle cx="18" cy="29" r="2.5" fill="${CREAM}"/><circle cx="38" cy="29" r="2.5" fill="${CREAM}"/>` +
  `<circle cx="28" cy="41" r="13" fill="${BROWN}" ${S}/>` +
  `<ellipse cx="28" cy="46" rx="6" ry="4.5" fill="${CREAM}" ${st(2)}/>` +
  `<ellipse cx="28" cy="44.2" rx="2" ry="1.4" fill="${O}"/>` +
  `<circle cx="23" cy="38" r="2" fill="${O}"/><circle cx="33" cy="38" r="2" fill="${O}"/>` +
  `<path d="M26 47.5 q2 1.6 4 0" fill="none" ${st(1.6)}/>` +
  // bola
  `<circle cx="75" cy="44" r="12" fill="${RED}" ${S}/>` +
  `<path d="M63.5 41 Q75 47 86.5 41" fill="none" ${st(5, WHITE)}/><path d="M63.5 41 Q75 47 86.5 41" fill="none" ${st(1)}/>` +
  `<circle cx="75" cy="44" r="12" fill="none" ${S}/>` +
  `<path d="M69 37 q2 -3 6 -3.5" fill="none" ${st(2.5, WHITE)} opacity=".8"/>` +
  // carrinho
  toyCar(51, 44, 1.1, -18) +
  // caixa
  `<rect x="12" y="52" width="76" height="9" rx="3" fill="${TEAL}" ${S}/>` +
  `<rect x="14" y="58" width="72" height="30" rx="5" fill="${BLUE}" ${S}/>` +
  `<rect x="12" y="52" width="76" height="9" rx="3" fill="${TEAL}" ${S}/>` +
  star(24, 74, 5, YELLOW, 2) +
  star(76, 74, 5, YELLOW, 2) +
  face(50, 72, 1.05) +
  sparkle(10, 14, 5) +
  sparkle(90, 18, 5) +
  sparkle(54, 10, 4);

const florMoeda = (() => {
  let petals = '';
  for (let i = 0; i < 8; i++) {
    const a = i * 45;
    const r = (a * Math.PI) / 180;
    const x = n(50 + 16 * Math.sin(r));
    const y = n(32 - 16 * Math.cos(r));
    petals += `<ellipse cx="${x}" cy="${y}" rx="7" ry="10" transform="rotate(${a} ${x} ${y})" fill="${i % 2 ? RED : PINK}" ${S}/>`;
  }
  return (
    tube('M50 70 Q47 56 50 40', GREEN, 4) +
    `<path d="M48.5 60 Q36 50 28 56 Q36 66 48.5 60 Z" fill="${GREEN}" ${S}/>` +
    `<path d="M51 54 Q63 44 72 50 Q64 60 51 54 Z" fill="${GREEN}" ${S}/>` +
    petals +
    coin(50, 32, 0.62) +
    `<rect x="28" y="66" width="44" height="9" rx="3" fill="${RED}" ${S}/>` +
    `<path d="M32 74 L68 74 L63 92 Q62.5 93 61 93 L39 93 Q37.5 93 37 92 Z" fill="${ORANGE}" ${S}/>` +
    `<rect x="28" y="66" width="44" height="9" rx="3" fill="${RED}" ${S}/>` +
    face(50, 82, 0.9) +
    sparkle(14, 20, 6) +
    sparkle(86, 22, 5) +
    sparkle(84, 6, 3.5) +
    sparkle(16, 62, 3.5)
  );
})();

const trofeu =
  tube('M30 28 Q14 28 16 41 Q18 52 33 49', GOLD, 4) +
  tube('M70 28 Q86 28 84 41 Q82 52 67 49', GOLD, 4) +
  `<path d="M26 20 L74 20 L72 38 Q69 60 50 61 Q31 60 28 38 Z" fill="${GOLD}" ${S}/>` +
  `<path d="M33 27 Q33 46 41 54" fill="none" ${st(3.5, WHITE)} opacity=".75"/>` +
  `<path d="M45 60 L55 60 L57 71 L43 71 Z" fill="${GOLD}" ${S}/>` +
  `<rect x="34" y="70" width="32" height="7" rx="2" fill="${GOLD}" ${S}/>` +
  `<rect x="26" y="77" width="48" height="13" rx="3" fill="${BROWN}" ${S}/>` +
  `<rect x="40" y="80.5" width="20" height="6" rx="2" fill="${GOLD}" ${st(2)}/>` +
  star(50, 38, 11, ORANGE, 2.5) +
  sparkle(12, 14, 6) +
  sparkle(88, 12, 5) +
  sparkle(90, 66, 4) +
  sparkle(10, 64, 4) +
  `<rect x="18" y="56" width="5" height="3" rx="1" transform="rotate(30 20 57)" fill="${BLUE}"/>` +
  `<rect x="80" y="44" width="5" height="3" rx="1" transform="rotate(-30 82 45)" fill="${RED}"/>` +
  `<circle cx="78" cy="88" r="2" fill="${PURPLE}"/><circle cx="20" cy="88" r="2" fill="${GREEN}"/>`;

const dente =
  `<g transform="translate(40 55) scale(1.15)">` +
  `<path d="M-20 -12 Q-20 -27 -8 -26 Q-3 -25 0 -22 Q3 -25 8 -26 Q20 -27 20 -12 Q20 2 16 12 Q13 28 8 28 Q4 28 3 18 Q2 12 0 12 Q-2 12 -3 18 Q-4 28 -8 28 Q-13 28 -16 12 Q-20 2 -20 -12 Z" fill="${WHITE}" ${st(2.6)}/>` +
  `<path d="M10 -21 Q16 -19 16 -12" fill="none" ${st(2.2, GREY)}/>` +
  `</g>` +
  face(40, 50, 1.05) +
  tube('M62 88 L80 42', PURPLE, 4) +
  star(82, 34, 12, YELLOW, 2.5, 10) +
  sparkle(64, 18, 5) +
  sparkle(94, 54, 4) +
  sparkle(14, 18, 5, WHITE) +
  sparkle(72, 58, 3.5) +
  `<circle cx="56" cy="26" r="1.8" fill="${YELLOW}" ${st(1.4)}/><circle cx="50" cy="16" r="1.4" fill="${YELLOW}" ${st(1.2)}/>`;

const cofrinho =
  // perninhas
  `<rect x="24" y="74" width="10" height="14" rx="3" fill="${PINK}" ${S}/>` +
  `<rect x="38" y="76" width="10" height="13" rx="3" fill="${PINK}" ${S}/>` +
  `<rect x="54" y="76" width="10" height="13" rx="3" fill="${PINK}" ${S}/>` +
  `<rect x="66" y="74" width="10" height="14" rx="3" fill="${PINK}" ${S}/>` +
  // rabinho
  `<path d="M17 60 q-7 -1 -7 -8 q0 -5 5 -4 q4 2 -1 6" fill="none" ${S}/>` +
  // corpo
  `<ellipse cx="48" cy="62" rx="32" ry="22" fill="${PINK}" ${S}/>` +
  // moeda entrando
  lines(['M42 12 v-5', 'M48 9 v-6', 'M54 12 v-5']) +
  coin(48, 30, 0.6) +
  `<rect x="35" y="42" width="26" height="8" fill="${PINK}"/>` +
  `<rect x="38" y="40" width="20" height="4.5" rx="2.2" fill="${O}"/>` +
  // orelha, focinho, carinha
  `<path d="M60 44 L64 30 L73 45 Z" fill="${PINK}" ${S}/><path d="M63 42 L65 35 L69 42 Z" fill="${RED}" opacity=".6"/>` +
  `<ellipse cx="81" cy="62" rx="7" ry="9" fill="${PINK}" ${S}/>` +
  `<ellipse cx="79" cy="59" rx="1.4" ry="2.2" fill="${O}"/><ellipse cx="83.5" cy="59" rx="1.4" ry="2.2" fill="${O}"/>` +
  `<circle cx="68" cy="54" r="2.6" fill="${O}"/><circle cx="68.8" cy="53.1" r=".8" fill="#fff"/>` +
  `<ellipse cx="67" cy="62" rx="3.5" ry="2.3" fill="${RED}" opacity=".5"/>` +
  `<path d="M71 68 q4 3 7 0" fill="none" ${st(2.2)}/>` +
  coin(16, 86, 0.36) +
  sparkle(76, 22, 5) +
  sparkle(20, 30, 4);

const musica = (() => {
  const note = (x: number, y: number, c: string) =>
    `<path d="M${x + 4.5} ${y - 1} L${x + 4.5} ${y - 18} Q${x + 12} ${y - 15} ${x + 11} ${y - 8}" fill="none" ${st(3)}/>` +
    `<ellipse cx="${x}" cy="${y}" rx="5.5" ry="4.3" transform="rotate(-20 ${x} ${y})" fill="${c}" ${st(2.5)}/>`;
  const pair = (x: number, y: number, c: string) =>
    `<path d="M${x + 4.5} ${y - 1} L${x + 4.5} ${y - 17} L${x + 18.5} ${y - 21} L${x + 18.5} ${y - 5}" fill="none" ${st(3)}/>` +
    `<path d="M${x + 4.5} ${y - 17} L${x + 18.5} ${y - 21}" fill="none" ${st(5)}/>` +
    `<ellipse cx="${x}" cy="${y}" rx="5.5" ry="4.3" transform="rotate(-20 ${x} ${y})" fill="${c}" ${st(2.5)}/>` +
    `<ellipse cx="${x + 14}" cy="${y - 4}" rx="5.5" ry="4.3" transform="rotate(-20 ${x + 14} ${y - 4})" fill="${c}" ${st(2.5)}/>`;
  return (
    // galho
    tube('M4 84 Q40 78 72 88', DARK_BROWN, 5) +
    `<path d="M60 84 Q66 74 76 76 Q70 86 60 84 Z" fill="${GREEN}" ${st(2.5)}/>` +
    `<path d="M14 82 Q8 72 14 66 Q20 74 14 82 Z" fill="${GREEN}" ${st(2.5)}/>` +
    // passarinho
    `<path d="M18 64 L5 56 L8 70 Z" fill="${ORANGE}" ${S}/>` +
    `<path d="M30 80 l-2 5 M30 80 l2 5 M40 80 l-2 5 M40 80 l2 5" fill="none" ${st(2.5, ORANGE)}/>` +
    `<circle cx="35" cy="60" r="21" fill="${YELLOW}" ${S}/>` +
    `<ellipse cx="38" cy="68" rx="12" ry="9" fill="${CREAM}"/>` +
    `<path d="M32 38 q-3 -8 3 -10 M37 39 q1 -8 7 -7" fill="none" ${st(3)}/>` +
    `<ellipse cx="27" cy="63" rx="10" ry="7" transform="rotate(-25 27 63)" fill="${ORANGE}" ${S}/>` +
    `<circle cx="35" cy="60" r="21" fill="none" ${S}/>` +
    `<path d="M42 50 q3 -3.5 6 0" fill="none" ${st(2.6)}/>` +
    `<ellipse cx="46" cy="57" rx="3.2" ry="2.2" fill="${PINK}"/>` +
    `<path d="M53 49 L66 45 L55 54 Z" fill="${ORANGE}" ${S}/>` +
    `<path d="M54 57 L64 61 L53 61 Z" fill="${ORANGE}" ${S}/>` +
    // notas
    note(70, 42, PURPLE) +
    pair(74, 24, RED) +
    note(56, 22, BLUE) +
    sparkle(92, 44, 4) +
    sparkle(52, 6, 3.5)
  );
})();

const bicicleta = (() => {
  const wheel = (cx: number, cy: number) => {
    let sp = '';
    for (const a of [0, 45, 90, 135]) {
      const r = (a * Math.PI) / 180;
      const dx = 11 * Math.cos(r);
      const dy = 11 * Math.sin(r);
      sp += `<line x1="${n(cx - dx)}" y1="${n(cy - dy)}" x2="${n(cx + dx)}" y2="${n(cy + dy)}" stroke="${GREY}" stroke-width="2"/>`;
    }
    return (
      `<circle cx="${cx}" cy="${cy}" r="15" fill="none" ${st(6)}/>` +
      sp +
      `<circle cx="${cx}" cy="${cy}" r="11" fill="none" stroke="${GREY}" stroke-width="2"/>` +
      `<circle cx="${cx}" cy="${cy}" r="3" fill="${YELLOW}" ${st(2)}/>`
    );
  };
  return (
    lines(['M3 48 H15', 'M1 58 H11', 'M4 68 H13']) +
    cloud(10, 82, 0.28, CREAM) +
    wheel(32, 66) +
    wheel(76, 66) +
    tube('M32 66 L46 42 L52 66 Z M46 42 L70 42 L52 66', RED, 4) +
    tube('M70 42 L76 66', RED, 4) +
    tube('M46 42 L44 35', GREY, 3) +
    tube('M70 42 L68 30', GREY, 3) +
    `<path d="M34 33 Q42 30 50 33 Q50 37 44 37 L38 37 Q34 37 34 33 Z" fill="${DARK_BROWN}" ${S}/>` +
    tube('M62 29 Q68 26 76 30', GREY, 3) +
    `<rect x="72" y="27" width="10" height="6" rx="3" transform="rotate(20 77 30)" fill="${TEAL}" ${st(2.5)}/>` +
    `<circle cx="52" cy="66" r="5" fill="${YELLOW}" ${st(2.5)}/>` +
    tube('M52 66 L57 74', GREY, 3) +
    `<rect x="53" y="73" width="9" height="4" rx="1.5" fill="${O}"/>` +
    sparkle(90, 50, 4) +
    sparkle(52, 18, 4)
  );
})();

const pipa = (() => {
  const T = '60,8';
  const R = '84,32';
  const B = '60,66';
  const L = '36,32';
  const C = '60,30';
  const bow = (x: number, y: number, c: string, rot: number) =>
    `<path transform="translate(${x} ${y}) rotate(${rot})" d="M-7 -5 L0 0 L-7 5 Z M7 -5 L0 0 L7 5 Z" fill="${c}" ${st(2)}/>`;
  return (
    `<path d="M57 46 Q36 70 8 96" fill="none" ${st(1.6)}/>` +
    cloud(20, 24, 0.6) +
    face(20, 25, 0.5, PINK) +
    cloud(86, 82, 0.4) +
    lines(['M10 52 q8 -4 14 0', 'M12 60 q6 -3 11 0'], 2.5, GREY) +
    `<path d="M60 66 Q72 72 66 79 Q60 86 68 91 Q74 94 72 98" fill="none" ${st(2.5)}/>` +
    `<polygon points="${T} ${R} ${C}" fill="${RED}" ${st(2.5)}/>` +
    `<polygon points="${R} ${B} ${C}" fill="${YELLOW}" ${st(2.5)}/>` +
    `<polygon points="${B} ${L} ${C}" fill="${BLUE}" ${st(2.5)}/>` +
    `<polygon points="${L} ${T} ${C}" fill="${GREEN}" ${st(2.5)}/>` +
    `<polygon points="${T} ${R} ${B} ${L}" fill="none" ${S}/>` +
    face(60, 40, 0.85, PINK) +
    bow(67, 77, PURPLE, 15) +
    bow(64, 89, ORANGE, -15)
  );
})();

const escorregador =
  `<path d="M4 90 Q50 84 96 90 L96 96 L4 96 Z" fill="${GREEN}" ${S}/>` +
  // escada
  tube('M16 90 L22 26', BLUE, 4) +
  tube('M30 90 L34 30', BLUE, 4) +
  lines(['M18 78 L31 78', 'M19 66 L32 66', 'M20.5 54 L33 54', 'M21.5 42 L33.5 42'], 3) +
  tube('M22 26 Q20 14 28 14', BLUE, 3) +
  // apoio
  tube('M64 56 L64 90', GREY, 4) +
  // rampa
  `<rect x="18" y="28" width="26" height="6" rx="2" fill="${PURPLE}" ${S}/>` +
  `<path d="M40 31 Q54 31 62 52 Q71 78 89 80" fill="none" ${st(14)}/>` +
  `<path d="M40 31 Q54 31 62 52 Q71 78 89 80" fill="none" stroke="${ORANGE}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M42 29.5 Q55 30 62 48" fill="none" ${st(2.4, YELLOW)}/>` +
  // velocidade
  lines(['M54 18 Q66 24 72 38', 'M66 16 Q78 26 82 40', 'M76 56 Q82 66 92 68']) +
  cloud(88, 72, 0.22, CREAM) +
  sparkle(84, 18, 5) +
  sparkle(10, 14, 4);

const foguete =
  cloud(14, 84, 0.42, CREAM) +
  cloud(30, 92, 0.3, CREAM) +
  star(86, 76, 5, YELLOW, 2) +
  star(14, 16, 6, YELLOW, 2) +
  sparkle(84, 12, 4) +
  sparkle(12, 52, 3.5) +
  sparkle(60, 90, 3) +
  `<g transform="translate(54 48) rotate(38)">` +
  `<path d="M-8 26 Q-11 42 0 54 Q11 42 8 26 Z" fill="${ORANGE}" ${S}/>` +
  `<path d="M-4 26 Q-5 37 0 44 Q5 37 4 26 Z" fill="${YELLOW}"/>` +
  `<path d="M-14 6 L-25 19 L-25 27 L-12 21 Z" fill="${RED}" ${S}/>` +
  `<path d="M14 6 L25 19 L25 27 L12 21 Z" fill="${RED}" ${S}/>` +
  `<rect x="-9" y="20" width="18" height="6" rx="2" fill="${GREY}" ${S}/>` +
  `<path d="M0 -36 Q16 -22 15 8 L13 21 L-13 21 L-15 8 Q-16 -22 0 -36 Z" fill="${WHITE}" ${S}/>` +
  `<path d="M0 -36 Q11 -27 13.6 -16 L-13.6 -16 Q-11 -27 0 -36 Z" fill="${RED}" ${S}/>` +
  `<circle cx="0" cy="-4" r="7" fill="${TEAL}" ${S}/>` +
  `<path d="M-3.5 -7 q2 -2.5 5 -2.5" fill="none" ${st(2, WHITE)}/>` +
  `</g>` +
  // carinha do foguete (na fuselagem, abaixo da janela)
  `<g transform="translate(54 48) rotate(38)">${face(0, 9, 0.75, PINK)}</g>`;

const festa = (() => {
  const balloon = (x: number, y: number, rx: number, ry: number, c: string, rot: number) =>
    `<g transform="rotate(${rot} ${x} ${y})">` +
    `<path d="M${x - 3} ${y + ry + 4} L${x} ${y + ry - 1} L${x + 3} ${y + ry + 4} Z" fill="${c}" ${st(2.2)}/>` +
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" ${S}/>` +
    `<path d="M${x - rx * 0.55} ${y - ry * 0.25} Q${x - rx * 0.5} ${y - ry * 0.65} ${x - rx * 0.1} ${y - ry * 0.75}" fill="none" ${st(3, WHITE)} opacity=".8"/>` +
    `</g>`;
  return (
    `<path d="M24 50 Q30 66 48 82 M54 44 Q48 62 50 82 M76 56 Q66 70 52 82" fill="none" ${st(1.8)}/>` +
    balloon(24, 30, 14, 17, RED, -12) +
    balloon(76, 36, 13, 16, YELLOW, 12) +
    balloon(52, 22, 14, 17, BLUE, 0) +
    face(52, 22, 0.9, PINK) +
    `<path d="M44 86 L50 82 L44 78 Z M56 86 L50 82 L56 78 Z" fill="${PINK}" ${st(2)}/>` +
    // confete
    `<rect x="8" y="60" width="6" height="3.5" rx="1" transform="rotate(30 11 62)" fill="${GREEN}" ${st(1.5)}/>` +
    `<rect x="86" y="62" width="6" height="3.5" rx="1" transform="rotate(-25 89 64)" fill="${PURPLE}" ${st(1.5)}/>` +
    `<rect x="30" y="64" width="6" height="3.5" rx="1" transform="rotate(-40 33 66)" fill="${ORANGE}" ${st(1.5)}/>` +
    `<rect x="66" y="72" width="6" height="3.5" rx="1" transform="rotate(50 69 74)" fill="${PINK}" ${st(1.5)}/>` +
    `<rect x="88" y="8" width="6" height="3.5" rx="1" transform="rotate(20 91 10)" fill="${GREEN}" ${st(1.5)}/>` +
    `<rect x="6" y="10" width="6" height="3.5" rx="1" transform="rotate(-20 9 12)" fill="${ORANGE}" ${st(1.5)}/>` +
    `<circle cx="16" cy="78" r="2.4" fill="${YELLOW}" ${st(1.5)}/>` +
    `<circle cx="84" cy="86" r="2.4" fill="${BLUE}" ${st(1.5)}/>` +
    `<circle cx="38" cy="6" r="2.2" fill="${PINK}" ${st(1.5)}/>` +
    `<circle cx="92" cy="30" r="2.2" fill="${RED}" ${st(1.5)}/>` +
    `<path d="M6 36 q3 -3 0 -6 q-3 -3 0 -6" fill="none" ${st(2.5, PURPLE)}/>` +
    `<path d="M70 6 q3 3 6 0 q3 -3 6 0" fill="none" ${st(2.5, TEAL)}/>` +
    `<path d="M24 90 q3 -3 6 0 q3 3 6 0" fill="none" ${st(2.5, RED)}/>` +
    sparkle(92, 52, 4) +
    sparkle(10, 48, 3.5)
  );
})();

const aniversario = (() => {
  const candle = (x: number, c: string) =>
    `<rect x="${x - 3}" y="32" width="6" height="17" rx="1.5" fill="${c}" ${st(2.5)}/>` +
    `<path d="M${x - 3} 38 L${x + 3} 35 M${x - 3} 44 L${x + 3} 41" fill="none" ${st(2, WHITE)}/>` +
    `<path d="M${x} 32 V29" fill="none" ${st(2)}/>` +
    `<path d="M${x} 17 Q${x + 6} 24 ${x + 3.5} 28 Q${x} 31 ${x - 3.5} 28 Q${x - 6} 24 ${x} 17 Z" fill="${ORANGE}" ${st(2.2)}/>` +
    `<path d="M${x} 22 Q${x + 2.5} 26 ${x} 28.5 Q${x - 2.5} 26 ${x} 22 Z" fill="${YELLOW}"/>`;
  return (
    `<ellipse cx="50" cy="87" rx="42" ry="6" fill="${GREY}" ${S}/>` +
    `<rect x="17" y="48" width="66" height="38" rx="6" fill="${CREAM}" ${S}/>` +
    `<path d="M17 66 H83" fill="none" ${st(4, PINK)}/>` +
    `<path d="M17 56 Q17 48 25 48 L75 48 Q83 48 83 56 L83 60 Q79 66 75 60 Q70 68 64 60 Q58 67 52 60 Q46 68 40 60 Q34 67 28 60 Q24 66 17 60 Z" fill="${PINK}" ${S}/>` +
    `<path d="M26 53 l3 1 M38 55 l2 -2 M60 53 l3 1 M72 55 l2 -2 M48 52 l2 2" fill="none" ${st(2.4, BLUE)}/>` +
    `<path d="M32 52 l2 2 M54 55 l2 -2 M66 52 l3 1" fill="none" ${st(2.4, YELLOW)}/>` +
    face(50, 74, 1.1) +
    candle(34, BLUE) +
    candle(50, YELLOW) +
    candle(66, GREEN) +
    sparkle(16, 22, 5) +
    sparkle(84, 20, 5) +
    sparkle(50, 6, 3.5)
  );
})();

// ---------------------------------------------------------------- cartas ruins

const poca =
  `<ellipse cx="50" cy="82" rx="44" ry="11" fill="${BLUE}" ${S}/>` +
  `<ellipse cx="40" cy="84" rx="26" ry="5" fill="${TEAL}" opacity=".7"/>` +
  // bota
  `<path d="M38 16 L60 16 Q62 16 62 18 L62 54 Q77 56 81 67 Q83 73 79 75 L36 75 Q34 75 34 73 L36 18 Q36 16 38 16 Z" fill="${YELLOW}" ${S}/>` +
  `<rect x="34" y="13" width="30" height="9" rx="3" fill="${ORANGE}" ${S}/>` +
  `<path d="M33 72 L81 72 Q84 72 84 75 L84 76 Q84 80 80 80 L37 80 Q33 80 33 76 Z" fill="${DARK_BROWN}" ${S}/>` +
  face(48, 40, 1) +
  // splash
  `<path d="M18 86 Q24 90 32 89 M70 89 Q78 90 84 86" fill="none" ${st(2.5, WHITE)}/>` +
  `<path d="M28 82 Q50 88 86 82" fill="none" ${S}/>` +
  drop(22, 62, 1.2, 145) +
  drop(10, 50, 1, 130) +
  drop(24, 40, 0.85, 160) +
  drop(80, 62, 1.2, -145) +
  drop(91, 50, 1, -130) +
  drop(77, 40, 0.85, -160) +
  `<circle cx="13" cy="68" r="2.4" fill="${BLUE}" ${st(1.8)}/><circle cx="88" cy="68" r="2.4" fill="${BLUE}" ${st(1.8)}/><circle cx="16" cy="32" r="2" fill="${BLUE}" ${st(1.6)}/><circle cx="86" cy="30" r="2" fill="${BLUE}" ${st(1.6)}/>` +
  lines(['M30 30 l-3 -5', 'M70 26 l3 -5'], 2.5);

const sorveteCaiu = (() => {
  // casquinha de ponta-cabeça (ponta para cima)
  let waffle = '';
  for (const t of [0.25, 0.5, 0.75]) {
    const t2 = t + 0.25;
    waffle += `<path d="M${n(-15 * t)} ${n(-42 + 42 * t)} L${n(15 * t2)} ${n(-42 + 42 * t2)} M${n(15 * t)} ${n(-42 + 42 * t)} L${n(-15 * t2)} ${n(-42 + 42 * t2)}" fill="none" ${st(1.8, BROWN)}/>`;
  }
  return (
    `<ellipse cx="50" cy="89" rx="42" ry="4" fill="${GREY}" opacity=".5"/>` +
    `<path d="M12 88 Q8 80 16 77 Q14 66 27 64 Q33 52 50 52 Q67 52 73 64 Q86 66 84 77 Q92 80 88 88 Z" fill="${PINK}" ${S}/>` +
    `<g transform="translate(55 58) rotate(16)">` +
    `<path d="M-15 0 L0 -42 L15 0 Z" fill="${TAN}" ${S}/>` +
    waffle +
    `<path d="M-15 0 L0 -42 L15 0 Z" fill="none" ${S}/>` +
    `<ellipse cx="0" cy="0" rx="16" ry="4.5" fill="${TAN}" ${S}/>` +
    `</g>` +
    `<path d="M36 60 Q42 54 48 60 Q54 56 58 62 Q66 58 70 64" fill="none" ${st(3)}/>` +
    `<path d="M24 74 l3 -1 M74 72 l3 1 M30 82 l2 2 M70 82 l2 -2" fill="none" ${st(2.4, BLUE)}/>` +
    `<path d="M66 80 l3 0 M33 68 l2 -2" fill="none" ${st(2.4, YELLOW)}/>` +
    // carinha de "ops"
    `<circle cx="42" cy="72" r="4.5" fill="${WHITE}" ${st(2)}/><circle cx="58" cy="72" r="4.5" fill="${WHITE}" ${st(2)}/>` +
    `<circle cx="42.5" cy="73" r="2.2" fill="${O}"/><circle cx="57.5" cy="73" r="2.2" fill="${O}"/>` +
    `<ellipse cx="50" cy="81" rx="3.2" ry="3.8" fill="${O}"/>` +
    `<ellipse cx="34" cy="79" rx="3.2" ry="2.2" fill="${RED}" opacity=".5"/><ellipse cx="66" cy="79" rx="3.2" ry="2.2" fill="${RED}" opacity=".5"/>` +
    drop(80, 52, 0.8, 0, TEAL) +
    lines(['M8 66 l-5 -3', 'M10 58 l-4 -6', 'M92 66 l5 -3', 'M90 58 l4 -6']) +
    drop(22, 44, 0.6, -30, PINK) +
    drop(88, 36, 0.55, 30, PINK)
  );
})();

const atchim =
  // caixa de lencinho com carinha espirrando
  `<path d="M20 53 Q14 46 20 40 Q25 36 22 28 Q30 30 34 37 Q38 29 47 30 Q44 38 48 45 Q49 51 44 53 Z" fill="${WHITE}" ${S}/>` +
  `<path d="M34 37 Q32 44 33 50" fill="none" ${st(2, GREY)}/>` +
  `<rect x="8" y="50" width="46" height="38" rx="5" fill="${TEAL}" ${S}/>` +
  `<rect x="18" y="49" width="26" height="6" rx="3" fill="${O}"/>` +
  `<path d="M22 50 Q30 47 40 50" fill="none" ${st(3, WHITE)}/>` +
  `<path d="M17 64 l6 3 l-6 3 M45 64 l-6 3 l6 3" fill="none" ${st(2.6)}/>` +
  `<circle cx="31" cy="72" r="3.2" fill="${RED}" ${st(1.8)}/>` +
  `<ellipse cx="31" cy="80" rx="5" ry="4" fill="${O}"/>` +
  `<ellipse cx="16" cy="76" rx="3.2" ry="2.2" fill="${PINK}"/><ellipse cx="46" cy="76" rx="3.2" ry="2.2" fill="${PINK}"/>` +
  // nuvenzinha do espirro
  lines(['M42 78 Q50 76 54 72', 'M42 84 Q50 88 56 86']) +
  cloud(73, 75, 0.72, WHITE) +
  `<circle cx="58" cy="92" r="2.6" fill="${WHITE}" ${st(1.8)}/><circle cx="92" cy="90" r="3" fill="${WHITE}" ${st(2)}/>` +
  // moeda voando
  lines(['M60 56 Q62 44 68 36', 'M70 58 Q74 48 80 42', 'M52 48 Q55 38 60 32']) +
  coin(78, 24, 0.62, 25) +
  sparkle(94, 40, 3.5) +
  sparkle(60, 12, 3.5);

const meia =
  // rabinho abanando
  tube('M22 76 Q8 72 10 60', CREAM, 4) +
  lines(['M4 56 l-2 -4', 'M8 52 l0 -5'], 2.5) +
  // corpo
  `<ellipse cx="38" cy="76" rx="19" ry="15" fill="${CREAM}" ${S}/>` +
  `<ellipse cx="44" cy="80" rx="6" ry="5" fill="${BROWN}" opacity=".8"/>` +
  `<ellipse cx="30" cy="90" rx="6" ry="4" fill="${CREAM}" ${S}/>` +
  `<ellipse cx="46" cy="90" rx="6" ry="4" fill="${CREAM}" ${S}/>` +
  // cabeça
  `<path d="M22 32 Q12 34 12 48 Q13 56 20 54 Q24 44 26 36 Z" fill="${BROWN}" ${S}/>` +
  `<path d="M54 32 Q64 34 64 48 Q63 56 56 54 Q52 44 50 36 Z" fill="${BROWN}" ${S}/>` +
  `<circle cx="38" cy="44" r="18" fill="${CREAM}" ${S}/>` +
  `<path d="M22 32 Q12 34 12 48 Q13 56 20 54 Q24 44 26 36 Z" fill="${BROWN}" ${S}/>` +
  `<path d="M54 32 Q64 34 64 48 Q63 56 56 54 Q52 44 50 36 Z" fill="${BROWN}" ${S}/>` +
  `<ellipse cx="45" cy="40" rx="5.5" ry="5" fill="${BROWN}" opacity=".85"/>` +
  `<circle cx="31" cy="41" r="2.5" fill="${O}"/><circle cx="45" cy="41" r="2.5" fill="${O}"/>` +
  `<circle cx="31.8" cy="40.1" r=".8" fill="#fff"/><circle cx="45.8" cy="40.1" r=".8" fill="#fff"/>` +
  // meia listrada
  `<g transform="translate(39 58) rotate(18)">` +
  `<path d="M0 -7 L36 -7 Q46 -7 46 3 L46 20 Q46 28 38 28 Q30 28 30 20 L30 7 L0 7 Z" fill="${WHITE}" ${S}/>` +
  `<rect x="5" y="-7" width="5" height="14" fill="${RED}"/>` +
  `<rect x="15" y="-7" width="5" height="14" fill="${RED}"/>` +
  `<rect x="25" y="-7" width="5" height="14" fill="${RED}"/>` +
  `<path d="M30 16 L46 16 L46 20 Q46 28 38 28 Q30 28 30 20 Z" fill="${BLUE}"/>` +
  `<path d="M0 -7 L36 -7 Q46 -7 46 3 L46 20 Q46 28 38 28 Q30 28 30 20 L30 7 L0 7 Z" fill="none" ${S}/>` +
  `</g>` +
  `<ellipse cx="38" cy="53" rx="9" ry="6.5" fill="${WHITE}" ${S}/>` +
  `<ellipse cx="38" cy="49" rx="3.8" ry="2.8" fill="${O}"/>` +
  `<path d="M38 51.5 V54 Q35.5 56.5 32.5 54.5" fill="none" ${st(2)}/>` +
  `<path d="M41.5 58.6 L43.5 62.5 L45.5 58" fill="${WHITE}" ${st(1.6)}/>` +
  `<ellipse cx="27" cy="50" rx="3" ry="2" fill="${PINK}"/>` +
  lines(['M84 50 l5 -3', 'M88 58 l6 0']) +
  sparkle(70, 16, 4) +
  sparkle(16, 16, 3.5);

const cadarco =
  `<ellipse cx="50" cy="88" rx="44" ry="4" fill="${GREY}" opacity=".5"/>` +
  // tênis
  `<path d="M12 72 L12 50 Q12 42 20 42 L32 42 Q36 50 44 47 L52 43 Q62 52 74 57 Q90 61 90 72 Z" fill="${BLUE}" ${S}/>` +
  `<path d="M40 46 L46 32 Q50 30 53 33 L54 44 Z" fill="${BLUE}" ${S}/>` +
  `<path d="M12 56 Q20 54 22 64 L22 72 L12 72 Z" fill="${RED}" ${st(2.5)}/>` +
  `<path d="M74 57 Q90 61 90 72 L72 72 Q70 62 74 57 Z" fill="${WHITE}" ${st(2.5)}/>` +
  `<path d="M8 72 L92 72 Q94 72 94 75 L94 78 Q94 84 88 84 L14 84 Q8 84 8 78 Z" fill="${WHITE}" ${S}/>` +
  `<path d="M14 78 H90" fill="none" ${st(2, GREY)}/>` +
  // cadarços cruzados
  `<path d="M48 48 L58 54 M48 54 L58 48 M56 56 L66 60 M56 60 L64 54" fill="none" ${st(4)}/>` +
  `<path d="M48 48 L58 54 M48 54 L58 48 M56 56 L66 60 M56 60 L64 54" fill="none" ${st(2, WHITE)}/>` +
  // laço bagunçado + pontas soltas
  tube('M48 44 Q28 30 36 22 Q44 16 48 44', WHITE, 2.5) +
  tube('M48 44 Q72 38 72 26 Q66 14 52 26 Q46 32 48 44', WHITE, 2.5) +
  tube('M48 44 Q38 54 30 50 Q24 48 26 56', WHITE, 2.5) +
  tube('M48 44 Q60 48 62 60 Q64 72 58 80 Q52 88 62 92 Q74 95 80 90', WHITE, 2.5) +
  `<rect x="23" y="55" width="5" height="7" rx="1.5" transform="rotate(-10 25 58)" fill="${YELLOW}" ${st(2)}/>` +
  `<rect x="79" y="86" width="7" height="5" rx="1.5" transform="rotate(-30 82 88)" fill="${YELLOW}" ${st(2)}/>` +
  `<circle cx="48" cy="44" r="3" fill="${WHITE}" ${st(2)}/>` +
  // carinha preocupada no bico
  `<circle cx="78" cy="65" r="2.2" fill="${O}"/><circle cx="85" cy="65" r="2.2" fill="${O}"/>` +
  `<path d="M78 70 q2 -1.5 3.5 0 q2 1.5 3.5 0" fill="none" ${st(1.8)}/>` +
  star(16, 22, 5, YELLOW, 2) +
  sparkle(88, 14, 4) +
  lines(['M6 34 l4 3', 'M4 44 l5 1']);

const balaoPop = (() => {
  const burst = (() => {
    const pts: string[] = [];
    for (let i = 0; i < 20; i++) {
      const r = i % 2 === 0 ? 24 : 13;
      const a = ((-90 + i * 18) * Math.PI) / 180;
      pts.push(`${n(50 + r * Math.cos(a))},${n(42 + r * Math.sin(a))}`);
    }
    return `<polygon points="${pts.join(' ')}" fill="${YELLOW}" ${S}/>`;
  })();
  const inner = (() => {
    const pts: string[] = [];
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 11 : 6;
      const a = ((-90 + 11 + i * 22.5) * Math.PI) / 180;
      pts.push(`${n(50 + r * Math.cos(a))},${n(42 + r * Math.sin(a))}`);
    }
    return `<polygon points="${pts.join(' ')}" fill="${WHITE}" ${st(2)}/>`;
  })();
  const shred = (x: number, y: number, rot: number, s = 1) =>
    `<path transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" d="M-8 -4 Q0 -9 8 -5 L5 -1 L9 3 Q1 7 -7 5 L-4 1 Z" fill="${RED}" ${st(2.5 / s)}/>`;
  return (
    lines(['M50 12 V4', 'M20 42 H12', 'M80 42 H88', 'M28 20 l-6 -6', 'M72 20 l6 -6', 'M28 64 l-6 6', 'M72 64 l6 6'], 3) +
    burst +
    inner +
    shred(14, 26, -30, 1.1) +
    shred(86, 26, 30, 1.1) +
    shred(12, 58, 20, 0.95) +
    shred(88, 58, -20, 0.95) +
    shred(32, 8, -10, 0.8) +
    shred(68, 8, 15, 0.8) +
    // nózinho e barbante caindo
    `<path d="M50 78 Q44 84 50 88 Q56 92 50 97" fill="none" ${st(2)}/>` +
    `<path d="M38 66 L42 61 L45 66 L49 60 L52 66 L56 61 L59 66 L62 63 Q61 71 53 73 L55 78 L45 78 L47 73 Q39 71 38 66 Z" fill="${RED}" ${S}/>` +
    sparkle(22, 86, 4) +
    sparkle(80, 84, 5) +
    sparkle(92, 42, 3)
  );
})();

const chocolate = (() => {
  // respingo: lóbulos arredondados em volta do centro
  const cx = 50;
  const cy = 60;
  const outer = [15, 12, 16, 11, 14, 13, 16];
  const N = outer.length;
  const pt = (ang: number, r: number) => {
    const a = (ang * Math.PI) / 180;
    return `${n(cx + r * Math.cos(a))} ${n(cy + r * Math.sin(a))}`;
  };
  let d = `M${pt(-90, 8)}`;
  for (let i = 0; i < N; i++) {
    const a0 = -90 + (i * 360) / N;
    const a1 = a0 + 360 / N;
    const am = (a0 + a1) / 2;
    d += ` C${pt(am - 22, outer[i] * 1.25)} ${pt(am + 22, outer[i] * 1.25)} ${pt(a1, 8)}`;
  }
  d += ' Z';
  return (
    `<path d="M30 12 L41 8 Q50 16 59 8 L70 12 L91 27 L82 42 L72 36 L72 87 Q72 90 69 90 L31 90 Q28 90 28 87 L28 36 L18 42 L9 27 Z" fill="${YELLOW}" ${S}/>` +
    `<path d="M41 8 Q50 20 59 8" fill="none" ${S}/>` +
    `<path d="M28 36 L22 26 M72 36 L78 26" fill="none" ${st(2.5)}/>` +
    // carinha de "ops" na camiseta
    `<circle cx="44" cy="29" r="2.4" fill="${O}"/><circle cx="56" cy="29" r="2.4" fill="${O}"/>` +
    `<circle cx="44.8" cy="28.1" r=".8" fill="#fff"/><circle cx="56.8" cy="28.1" r=".8" fill="#fff"/>` +
    `<ellipse cx="50" cy="36" rx="2.4" ry="3" fill="${O}"/>` +
    `<ellipse cx="38" cy="34" rx="3.2" ry="2.2" fill="${PINK}"/><ellipse cx="62" cy="34" rx="3.2" ry="2.2" fill="${PINK}"/>` +
    // mancha de chocolate com escorridos
    `<path d="M44 68 L44 78 Q44 82 47 82 Q50 82 50 78 L50 68 Z M54 70 L54 74 Q54 77 56.5 77 Q59 77 59 74 L59 68 Z" fill="${DARK_BROWN}" ${S}/>` +
    `<path d="${d}" fill="${DARK_BROWN}" ${S}/>` +
    `<path d="M44 54 q3 -3 7 -3" fill="none" ${st(2.6, BROWN)}/>` +
    `<circle cx="33" cy="50" r="2.4" fill="${DARK_BROWN}" ${st(1.5)}/>` +
    `<circle cx="68" cy="48" r="2" fill="${DARK_BROWN}" ${st(1.5)}/>` +
    `<circle cx="35" cy="74" r="2" fill="${DARK_BROWN}" ${st(1.5)}/>` +
    `<circle cx="66" cy="66" r="1.6" fill="${DARK_BROWN}" ${st(1.4)}/>` +
    // barrinha mordida
    `<g transform="translate(68 72) rotate(-18) scale(.95)">` +
    `<path d="M0 0 L14 0 A3 3 0 0 0 18 3.5 A3 3 0 0 0 22 7 L22 18 L0 18 Z" fill="${DARK_BROWN}" ${S}/>` +
    `<path d="M7 1 V18 M14 4 V18 M1 9 H22" fill="none" ${st(1.6, BROWN)}/>` +
    `<rect x="-3" y="-2" width="10" height="22" rx="2" fill="${RED}" ${S}/>` +
    `</g>` +
    sparkle(10, 60, 4) +
    sparkle(90, 56, 3.5)
  );
})();

const pato = (() => {
  const sandwich =
    `<g transform="translate(80 42) rotate(-10)">` +
    `<rect x="-13" y="2" width="26" height="7" rx="3" fill="${TAN}" ${S}/>` +
    `<path d="M-14 2 Q-11 -1 -8 2 Q-5 -1 -2 2 Q1 -1 4 2 Q7 -1 10 2 Q13 -1 14 2 L14 4 L-14 4 Z" fill="${GREEN}" ${st(2)}/>` +
    `<rect x="-12" y="-3" width="24" height="4" rx="1.5" fill="${RED}" ${st(2)}/>` +
    `<path d="M-13 -4 L13 -4 L8 2 L4 -3 Z" fill="${ORANGE}" ${st(2)}/>` +
    `<path d="M-13 -5 Q-13 -13 0 -13 Q13 -13 13 -5 Q13 -3 11 -3 L-11 -3 Q-13 -3 -13 -5 Z" fill="${TAN}" ${S}/>` +
    `<path d="M-6 -9 l1.5 -1 M2 -10 l1.5 1 M7 -8 l1 -1" fill="none" ${st(1.6, CREAM)}/>` +
    `</g>`;
  return (
    `<ellipse cx="38" cy="90" rx="30" ry="4" fill="${GREY}" opacity=".5"/>` +
    // patinhas
    `<path d="M26 82 L22 90 L32 90 Z M42 82 L38 90 L48 90 Z" fill="${ORANGE}" ${st(2.5)}/>` +
    // corpo
    `<path d="M14 60 L4 48 L18 52 Z" fill="${YELLOW}" ${S}/>` +
    `<ellipse cx="34" cy="66" rx="26" ry="19" fill="${YELLOW}" ${S}/>` +
    `<path d="M20 62 Q32 52 46 62 Q38 76 22 70 Z" fill="${GOLD}" ${S}/>` +
    // cabeça
    `<circle cx="52" cy="36" r="16" fill="${YELLOW}" ${S}/>` +
    `<path d="M44 21 q2 -6 6 -4 M50 20 q4 -5 7 -1" fill="none" ${st(2.5)}/>` +
    sandwich +
    `<path d="M62 34 Q72 30 78 35 Q74 40 63 40 Z" fill="${ORANGE}" ${S}/>` +
    `<path d="M63 42 Q72 42 77 46 Q70 49 62 46 Z" fill="${ORANGE}" ${S}/>` +
    `<circle cx="56" cy="31" r="2.6" fill="${O}"/><circle cx="56.8" cy="30.1" r=".8" fill="#fff"/>` +
    `<path d="M52 26 l6 1.5" fill="none" ${st(2.2)}/>` +
    `<ellipse cx="53" cy="40" rx="3.2" ry="2.2" fill="${PINK}"/>` +
    // migalhas e "quack"
    `<circle cx="84" cy="58" r="1.6" fill="${TAN}" ${st(1.2)}/><circle cx="78" cy="64" r="1.3" fill="${TAN}" ${st(1.2)}/><circle cx="88" cy="68" r="1.4" fill="${TAN}" ${st(1.2)}/>` +
    lines(['M70 22 l3 -5', 'M76 25 l5 -3', 'M66 18 l1 -6']) +
    sparkle(14, 20, 4)
  );
})();

const banana =
  `<ellipse cx="50" cy="86" rx="42" ry="5" fill="${GREY}" opacity=".5"/>` +
  // aba de trás (parte de dentro aparecendo)
  `<path d="M50 70 Q58 50 72 42 Q76 44 74 48 Q64 58 56 76 Z" fill="${CREAM}" ${S}/>` +
  `<path d="M71 43 Q75 41 76 46 L74 48 Q72 46 71 43 Z" fill="${DARK_BROWN}" ${st(2)}/>` +
  // abas no chão
  `<path d="M42 78 Q28 70 12 80 Q10 86 16 86 Q30 84 44 86 Z" fill="${YELLOW}" ${S}/>` +
  `<path d="M12 80 Q10 86 16 86 L18 81 Z" fill="${DARK_BROWN}" ${st(2)}/>` +
  `<path d="M58 78 Q72 70 88 80 Q90 86 84 86 Q70 84 56 86 Z" fill="${YELLOW}" ${S}/>` +
  `<path d="M88 80 Q90 86 84 86 L82 81 Z" fill="${DARK_BROWN}" ${st(2)}/>` +
  // corpo
  `<path d="M38 86 Q36 62 44 50 Q50 44 56 50 Q64 62 62 86 Z" fill="${YELLOW}" ${S}/>` +
  `<path d="M47 48 L48 40 Q50 38 52 40 L53 48" fill="${DARK_BROWN}" ${S}/>` +
  // aba da frente
  `<path d="M44 80 Q40 70 30 66 Q26 68 28 72 Q36 76 40 86 Z" fill="${YELLOW}" ${S}/>` +
  `<path d="M30 66 Q26 68 28 72 L31 70 Z" fill="${DARK_BROWN}" ${st(2)}/>` +
  face(51, 66, 0.95) +
  // linhas de escorregão
  lines(['M14 46 Q30 28 52 30', 'M22 54 Q34 40 50 38', 'M62 26 l8 -6', 'M70 32 l9 -2']) +
  star(82, 16, 6, YELLOW, 2, 15) +
  star(30, 14, 4.5, YELLOW, 2, -10) +
  sparkle(90, 40, 3.5);

const dividir =
  tube('M24 36 Q50 6 76 36', GREEN, 5) +
  `<polygon points="80.5,45 66,42 80,30" fill="${GREEN}" ${S}/>` +
  coin(22, 62, 0.85) +
  coin(78, 62, 0.85) +
  heart(50, 64, 1.25, RED) +
  sparkle(50, 86, 4) +
  sparkle(8, 36, 4) +
  sparkle(94, 86, 3.5);

const bolhas = (() => {
  const bubble = (x: number, y: number, r: number) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${TEAL}" fill-opacity=".25" ${S}/>` +
    `<path d="M${n(x - r * 0.62)} ${n(y - r * 0.05)} Q${n(x - r * 0.6)} ${n(y - r * 0.6)} ${n(x - r * 0.08)} ${n(y - r * 0.66)}" fill="none" ${st(Math.max(2, r * 0.14), WHITE)}/>` +
    `<path d="M${n(x + r * 0.62)} ${n(y + r * 0.2)} Q${n(x + r * 0.55)} ${n(y + r * 0.55)} ${n(x + r * 0.2)} ${n(y + r * 0.65)}" fill="none" ${st(Math.max(1.6, r * 0.09), PINK)}/>`;
  return (
    // varinha de bolha
    tube('M20 86 L30 97', PURPLE, 4) +
    `<circle cx="15" cy="80" r="8" fill="none" ${st(7.5)}/><circle cx="15" cy="80" r="8" fill="none" stroke="${PURPLE}" stroke-width="3.5"/>` +
    bubble(40, 44, 25) +
    star(40, 46, 12, YELLOW, 2.5) +
    face(40, 47, 0.55, PINK) +
    bubble(76, 26, 14) +
    bubble(76, 62, 10) +
    bubble(91, 44, 5) +
    bubble(56, 84, 6) +
    bubble(28, 76, 4) +
    bubble(30, 64, 3.5) +
    sparkle(10, 12, 4) +
    sparkle(92, 6, 3.5)
  );
})();

export const cardArt: Record<string, string> = {
  moedaChao,
  presenteVovo,
  limonada,
  arcoIris,
  tesouro,
  caixaBrinquedos,
  florMoeda,
  trofeu,
  dente,
  cofrinho,
  musica,
  bicicleta,
  pipa,
  escorregador,
  foguete,
  festa,
  aniversario,
  poca,
  sorveteCaiu,
  atchim,
  meia,
  cadarco,
  balaoPop,
  chocolate,
  pato,
  banana,
  dividir,
  bolhas,
};
