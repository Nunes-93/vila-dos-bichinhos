// Ilustrações das casas do tabuleiro: lugares compráveis (placeArt) e casas especiais (squareArt).
// Cada valor é o conteúdo interno de um <svg viewBox="0 0 100 100">, fundo transparente.
// Estilo: desenho chapado, contorno #4A3428 (~3), objeto grande e central, legível em ~70 px.
// Só formas simples (path, circle, ellipse, rect, polygon, polyline, line, g): sem texto, ids,
// gradientes, filtros, máscaras ou recortes.

const INK = '#4A3428';
const RED = '#F25C54';
const ORANGE = '#FF9F1C';
const YELLOW = '#FFE066';
const GREEN = '#6BCB77';
const TEAL = '#4ECDC4';
const BLUE = '#4D96FF';
const PURPLE = '#9B5DE5';
const PINK = '#FF8FB1';
const BROWN = '#A9744F';
const DARK = '#7A4E2D';
const CREAM = '#FFF3D6';
const WHITE = '#FFFFFF';
const GOLD = '#FFD23F';

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Envolve o desenho com o contorno padrão, herdado por todas as formas. */
const art = (inner: string) =>
  `<g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${inner}</g>`;

/** Sombrinha no chão, dá peso ao objeto e une o conjunto visual. */
const shadow = (cx = 50, cy = 92, rx = 30) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="4" fill="${INK}" opacity=".13" stroke="none"/>`;

/** Linha grossa com contorno (trilho, haste, caule, mola). */
const tube = (d: string, color: string, w = 4) =>
  `<path d="${d}" fill="none" stroke-width="${w + 6}"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`;

/** Várias formas fundidas numa silhueta só, com um contorno apenas por fora. `shapes` sem fill/stroke. */
const blob = (shapes: string, fill: string) =>
  `<g fill="${INK}" stroke-width="6">${shapes}</g><g fill="${fill}" stroke="none">${shapes}</g>`;

/** Reflexo branco. */
const shine = (d: string, w = 3) =>
  `<path d="${d}" fill="none" stroke="${WHITE}" stroke-width="${w}" opacity=".8"/>`;

/** Bochechinha rosada. */
const blush = (cx: number, cy: number, r = 3.5) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${PINK}" opacity=".6" stroke="none"/>`;

/** Olho de bolinha com brilho. */
const eye = (cx: number, cy: number, r = 3) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${INK}" stroke="none"/><circle cx="${r2(cx + r * 0.35)}" cy="${r2(cy - r * 0.4)}" r="${r2(r * 0.38)}" fill="${WHITE}" stroke="none"/>`;

/** Moeda padrão do jogo (centro 50,50, raio 20), reposicionada. */
const COIN = `<circle cx="50" cy="50" r="20" fill="#FFD23F" stroke="#4A3428" stroke-width="3"/><circle cx="50" cy="50" r="13" fill="none" stroke="#E0A800" stroke-width="3"/><path d="M41 43 q3 -6 10 -7" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>`;
const coin = (cx: number, cy: number, s: number) =>
  `<g transform="translate(${cx} ${cy}) scale(${s}) translate(-50 -50)">${COIN}</g>`;

/** Estrela de 5 pontas. */
const star = (cx: number, cy: number, R: number, r: number, fill: string, sw = 3) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const rad = i % 2 === 0 ? R : r;
    pts.push(`${r2(cx + rad * Math.cos(a))},${r2(cy + rad * Math.sin(a))}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}" stroke-width="${sw}"/>`;
};

/** Brilho de 4 pontas. */
const sparkle = (cx: number, cy: number, s: number, fill: string) => {
  const k = s * 0.22;
  return `<path d="M${cx} ${r2(cy - s)} Q${r2(cx + k)} ${r2(cy - k)} ${r2(cx + s)} ${cy} Q${r2(cx + k)} ${r2(cy + k)} ${cx} ${r2(cy + s)} Q${r2(cx - k)} ${r2(cy + k)} ${r2(cx - s)} ${cy} Q${r2(cx - k)} ${r2(cy - k)} ${cx} ${r2(cy - s)} Z" fill="${fill}" stroke-width="2.5"/>`;
};

/** Florzinha de 5 pétalas. */
const flower = (cx: number, cy: number, petal: string, middle: string) => {
  let s = '';
  for (let i = 0; i < 5; i++) {
    const a = ((-90 + i * 72) * Math.PI) / 180;
    s += `<circle cx="${r2(cx + 8 * Math.cos(a))}" cy="${r2(cy + 8 * Math.sin(a))}" r="6.8" fill="${petal}"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="5.2" fill="${middle}"/>`;
};

/** Faixas verticais dentro de um trapézio (topo x0..x1 em yT, base x2..x3 em yB). */
const stripes = (x0: number, x1: number, yT: number, x2: number, x3: number, yB: number, n: number, every: (i: number) => boolean, fill: string) => {
  let s = '';
  for (let i = 0; i < n; i++) {
    if (!every(i)) continue;
    const ta = x0 + ((x1 - x0) * i) / n;
    const tb = x0 + ((x1 - x0) * (i + 1)) / n;
    const ba = x2 + ((x3 - x2) * i) / n;
    const bb = x2 + ((x3 - x2) * (i + 1)) / n;
    s += `<polygon points="${r2(ta)},${yT} ${r2(tb)},${yT} ${r2(bb)},${yB} ${r2(ba)},${yB}" fill="${fill}" stroke="none"/>`;
  }
  return s;
};

/** Faixas em leque saindo de um ápice até a base (yB, de xa a xb). */
const fan = (ax: number, ay: number, xa: number, xb: number, yB: number, n: number, every: (i: number) => boolean, fill: string) => {
  let s = '';
  for (let i = 0; i < n; i++) {
    if (!every(i)) continue;
    const a = xa + ((xb - xa) * i) / n;
    const b = xa + ((xb - xa) * (i + 1)) / n;
    s += `<polygon points="${ax},${ay} ${r2(a)},${yB} ${r2(b)},${yB}" fill="${fill}" stroke="none"/>`;
  }
  return s;
};

/** Babado de meias-luas sob um telhado. */
const scallops = (xa: number, xb: number, y: number, n: number, colors: string[]) => {
  let s = '';
  const w = (xb - xa) / n;
  for (let i = 0; i < n; i++) {
    const a = r2(xa + w * i);
    const b = r2(xa + w * (i + 1));
    s += `<path d="M${a} ${y} A${r2(w / 2)} ${r2(w / 2)} 0 0 0 ${b} ${y} Z" fill="${colors[i % colors.length]}"/>`;
  }
  return s;
};

// ---------------------------------------------------------------------------
// Lugares compráveis
// ---------------------------------------------------------------------------

const padaria = art(`
  ${shadow(50, 90, 36)}
  <g transform="rotate(-32 50 46)">
    <rect x="7" y="34" width="86" height="24" rx="12" fill="#E59A4C"/>
    ${[0, 17, 34, 51]
      .map((dx) => `<path d="M${20 + dx} 39 Q${29 + dx} 41 ${32 + dx} 53 Q${23 + dx} 50 ${20 + dx} 39 Z" fill="#FFE0A3" stroke-width="2.5"/>`)
      .join('')}
  </g>
  <g transform="translate(60 69) rotate(-8)">
    <ellipse rx="26" ry="16" fill="#F5BE6E"/>
    <path d="M-20 3 Q0 -14 21 -3 Q2 -3 -20 3 Z" fill="#FFE3AD" stroke-width="2.5"/>
    ${shine('M-18 8 Q-14 12 -6 13')}
  </g>
`);

const sorveteria = art(`
  <path d="M32 54 L68 54 L52 92 Q50 96 48 92 Z" fill="#F2B766"/>
  <path d="M44 54 L56 81 M56 54 L62 67 M56 54 L44 81 M44 54 L38 67" fill="none" stroke="#C9853F" stroke-width="2.5"/>
  <path d="M29 52 A21 21 0 0 1 71 52 q0 9 -7 9 q-5 0 -6 -4 q-1 7 -8 7 q-7 0 -8 -7 q-1 4 -6 4 q-7 0 -7 -9 Z" fill="${PINK}"/>
  ${shine('M36 44 q2 -7 9 -9')}
  <circle cx="44" cy="53" r="1.8" fill="${YELLOW}" stroke="none"/>
  <circle cx="58" cy="47" r="1.8" fill="${BLUE}" stroke="none"/>
  <circle cx="62" cy="55" r="1.8" fill="${WHITE}" stroke="none"/>
  <path d="M33 32 A17 17 0 0 1 67 32 q0 7 -6 7 q-4 0 -5 -3 q-1 5 -6 5 q-5 0 -6 -5 q-1 3 -5 3 q-6 0 -6 -7 Z" fill="${TEAL}"/>
  ${shine('M40 26 q2 -5 7 -6')}
  <path d="M50 12 Q52 5 59 4" fill="none" stroke-width="3"/>
  <circle cx="50" cy="14" r="6" fill="${RED}"/>
  <circle cx="48" cy="12" r="1.6" fill="${WHITE}" stroke="none"/>
`);

const parquinho = art(`
  ${shadow(54, 90, 38)}
  ${tube('M68 60 L68 88', BLUE, 4)}
  ${tube('M22 88 L28 28', BLUE, 4)}
  ${tube('M40 88 L44 28', BLUE, 4)}
  ${[76, 64, 52, 40]
    .map((y) => tube(`M${r2(22 + ((88 - y) / 60) * 6)} ${y} L${r2(40 + ((88 - y) / 60) * 4)} ${y}`, YELLOW, 3))
    .join('')}
  ${tube('M46 31 C62 32 64 64 78 77 Q83 81 91 81', ORANGE, 10)}
  <rect x="21" y="25" width="29" height="8" rx="3" fill="${RED}"/>
  ${tube('M26 25 V15 Q26 11 30 11 H42 Q46 11 46 15 V25', GREEN, 4)}
`);

const pipoqueiro = art(`
  ${shadow(50, 91, 26)}
  <circle cx="43" cy="19" r="8" fill="${CREAM}"/>
  <circle cx="57" cy="19" r="8" fill="${CREAM}"/>
  <circle cx="35" cy="30" r="9" fill="${CREAM}"/>
  <circle cx="50" cy="28" r="10" fill="${CREAM}"/>
  <circle cx="65" cy="30" r="9" fill="${CREAM}"/>
  <circle cx="29" cy="41" r="8" fill="${CREAM}"/>
  <circle cx="42" cy="39" r="9" fill="${CREAM}"/>
  <circle cx="57" cy="39" r="9" fill="${CREAM}"/>
  <circle cx="71" cy="41" r="8" fill="${CREAM}"/>
  <circle cx="17" cy="60" r="5.5" fill="${CREAM}"/>
  <circle cx="84" cy="64" r="5.5" fill="${CREAM}"/>
  <circle cx="46" cy="25" r="2.2" fill="${YELLOW}" stroke="none"/>
  <circle cx="60" cy="16" r="2" fill="${YELLOW}" stroke="none"/>
  <circle cx="33" cy="33" r="2.2" fill="${YELLOW}" stroke="none"/>
  <circle cx="68" cy="27" r="2" fill="${YELLOW}" stroke="none"/>
  <circle cx="54" cy="36" r="2.2" fill="${YELLOW}" stroke="none"/>
  <polygon points="28,48 72,48 66,90 34,90" fill="${WHITE}"/>
  ${stripes(28, 72, 48, 34, 66, 90, 5, (i) => i % 2 === 0, RED)}
  <polygon points="28,48 72,48 66,90 34,90" fill="none"/>
  <rect x="23" y="42" width="54" height="9" rx="4" fill="${RED}"/>
  ${shine('M28 45.5 H40')}
`);

const floricultura = art(`
  ${shadow(50, 93, 24)}
  ${tube('M50 28 V60', GREEN, 3)}
  ${tube('M29 38 Q36 52 44 60', GREEN, 3)}
  ${tube('M71 38 Q64 52 56 60', GREEN, 3)}
  <path d="M50 50 Q40 40 33 46 Q40 55 50 50 Z" fill="${GREEN}"/>
  <path d="M50 44 Q60 35 67 41 Q60 49 50 44 Z" fill="${GREEN}"/>
  ${flower(27, 34, RED, YELLOW)}
  ${flower(73, 34, PURPLE, YELLOW)}
  ${flower(50, 22, YELLOW, ORANGE)}
  <path d="M31 68 H69 L64 90 Q63 93 60 93 H40 Q37 93 36 90 Z" fill="#F2844A"/>
  <rect x="26" y="58" width="48" height="12" rx="4" fill="${ORANGE}"/>
  ${shine('M31 62 H42')}
`);

const petshop = art(`
  ${blob(`<circle cx="33" cy="79" r="5.5"/><circle cx="33" cy="88" r="5.5"/><circle cx="67" cy="79" r="5.5"/><circle cx="67" cy="88" r="5.5"/><rect x="33" y="79.5" width="34" height="8"/>`, WHITE)}
  <ellipse cx="50" cy="44" rx="27" ry="25" fill="#E9B97A"/>
  <ellipse cx="62" cy="37" rx="8.5" ry="7.5" fill="${BROWN}" stroke="none"/>
  <path d="M37 22 C24 15 9 29 12 50 C13 61 23 65 27 55 C30 47 30 35 37 22 Z" fill="${BROWN}"/>
  <path d="M63 22 C76 15 91 29 88 50 C87 61 77 65 73 55 C70 47 70 35 63 22 Z" fill="${BROWN}"/>
  ${eye(40, 40, 4)}
  ${eye(60, 40, 4)}
  ${blush(33, 53, 4)}
  ${blush(67, 53, 4)}
  <ellipse cx="50" cy="56" rx="14" ry="10" fill="${CREAM}"/>
  <path d="M46.5 61 Q46 69 50 69 Q54 69 53.5 61 Q50 62.5 46.5 61 Z" fill="${PINK}" stroke-width="2.5"/>
  <path d="M50 54 V58.5 M50 58.5 Q46 62.5 42 59.5 M50 58.5 Q54 62.5 58 59.5" fill="none"/>
  <path d="M44 49.5 Q50 46.5 56 49.5 Q56 54 50 55 Q44 54 44 49.5 Z" fill="${INK}"/>
`);

const pizzaria = art(`
  ${shadow(50, 93, 16)}
  <path d="M18 30 L82 30 L67 59 V71 A3 3 0 0 1 61 71 L52 88 Q50 92 48 88 L34 61 V67 A2.5 2.5 0 0 1 29 67 V51.3 Z" fill="${YELLOW}"/>
  <circle cx="38" cy="44" r="7" fill="${RED}"/>
  <circle cx="61" cy="46" r="7" fill="${RED}"/>
  <circle cx="50" cy="64" r="6" fill="${RED}"/>
  <circle cx="36" cy="42" r="1.5" fill="#B8352F" stroke="none"/><circle cx="40" cy="46" r="1.5" fill="#B8352F" stroke="none"/>
  <circle cx="59" cy="44" r="1.5" fill="#B8352F" stroke="none"/><circle cx="63" cy="48" r="1.5" fill="#B8352F" stroke="none"/>
  <circle cx="49" cy="62" r="1.4" fill="#B8352F" stroke="none"/><circle cx="52" cy="66" r="1.4" fill="#B8352F" stroke="none"/>
  <path d="M14 28 Q50 12 86 28 Q89 36 81 37 Q50 25 19 37 Q11 36 14 28 Z" fill="#E59A4C"/>
  ${shine('M22 27 Q36 21 48 20')}
`);

const aquario = art(`
  ${shadow(50, 93, 26)}
  <path d="M33 26 A34.5 34.5 0 1 0 67 26 Z" fill="#E3F6FF"/>
  <path d="M20 40 A34 34 0 1 0 80 40 Q72 35 65 40 Q58 45 50 40 Q42 35 35 40 Q28 45 20 40 Z" fill="#8ED8F8" stroke="none"/>
  <path d="M20 40 Q28 45 35 40 Q42 35 50 40 Q58 45 65 40 Q72 35 80 40" fill="none" stroke-width="2.5"/>
  ${tube('M31 82 Q26 74 31 67 Q36 60 31 52', GREEN, 3)}
  <circle cx="44" cy="86" r="4" fill="${PINK}"/>
  <circle cx="53" cy="87" r="3.5" fill="${YELLOW}"/>
  <circle cx="61" cy="84" r="4" fill="${PURPLE}"/>
  <g transform="translate(48 62)">
    <path d="M-11 0 L-23 -9 Q-26 0 -23 9 Z" fill="${ORANGE}"/>
    <path d="M-5 -8 Q1 -17 9 -8 Z" fill="#FFC266"/>
    <ellipse rx="15" ry="10" fill="${ORANGE}"/>
    <path d="M-2 -2 Q2 2 -2 6" fill="none" stroke-width="2.5"/>
    ${eye(7, -2, 2.8)}
    <path d="M11 4 q2 1 3.5 -1" fill="none" stroke-width="2.5"/>
  </g>
  <circle cx="68" cy="53" r="3.2" fill="${WHITE}" stroke-width="2"/>
  <circle cx="72" cy="45.5" r="2.4" fill="${WHITE}" stroke-width="2"/>
  ${shine('M23 60 Q23 47 30 39', 4)}
  <path d="M33 26 A34.5 34.5 0 1 0 67 26" fill="none"/>
  <rect x="29" y="20" width="42" height="9" rx="4.5" fill="#BFEFFF"/>
`);

const piscina = art(`
  ${shadow(50, 91, 40)}
  <rect x="7" y="34" width="86" height="54" rx="12" fill="${CREAM}"/>
  <rect x="15" y="42" width="70" height="38" rx="7" fill="#6CC8F8"/>
  <path d="M22 42 H78 Q85 42 85 49 V51 H15 V49 Q15 42 22 42 Z" fill="#3E9BEA" stroke="none"/>
  <rect x="15" y="42" width="70" height="38" rx="7" fill="none"/>
  <path d="M22 70 q4 -3 8 0 t8 0" fill="none" stroke="${WHITE}" stroke-width="3"/>
  <path d="M62 74 q4 -3 8 0 t8 0" fill="none" stroke="${WHITE}" stroke-width="3"/>
  ${tube('M27 64 V28 Q27 21 20 21 Q14 21 14 27 V34', '#E6EEF5', 3.5)}
  ${tube('M40 64 V28 Q40 21 33 21 Q27 21 27 25', '#E6EEF5', 3.5)}
  ${tube('M27 50 H40', '#E6EEF5', 3)}
  ${tube('M27 59 H40', '#E6EEF5', 3)}
  <circle cx="64" cy="61" r="14" fill="${RED}"/>
  <circle cx="64" cy="61" r="10.2" fill="none" stroke="${WHITE}" stroke-width="7" stroke-dasharray="8 8" stroke-linecap="butt"/>
  <circle cx="64" cy="61" r="14" fill="none"/>
  <circle cx="64" cy="61" r="6.5" fill="#6CC8F8"/>
  ${shine('M54 54 q3 -5 8 -6')}
`);

const carrossel = art(`
  ${shadow(50, 92, 40)}
  ${tube('M20 44 V82', GOLD, 3)}
  ${tube('M80 44 V82', GOLD, 3)}
  ${tube('M50 44 V82', GOLD, 3)}
  <rect x="11" y="80" width="78" height="10" rx="5" fill="${PURPLE}"/>
  <circle cx="24" cy="85" r="1.8" fill="${YELLOW}" stroke="none"/><circle cx="37" cy="85" r="1.8" fill="${YELLOW}" stroke="none"/>
  <circle cx="63" cy="85" r="1.8" fill="${YELLOW}" stroke="none"/><circle cx="76" cy="85" r="1.8" fill="${YELLOW}" stroke="none"/>
  ${tube('M39 68 L34 75 L38 79', WHITE, 4)}
  ${tube('M58 68 L64 72 L62 78', WHITE, 4)}
  ${tube('M34 61 Q26 61 26 70', PURPLE, 3)}
  ${blob(`<ellipse cx="47" cy="64" rx="14" ry="8"/><polygon points="52,60 59,46 67,48 61,66"/><ellipse cx="67" cy="51" rx="8" ry="5.5" transform="rotate(28 67 51)"/><polygon points="60,46 62,39 66,46"/>`, WHITE)}
  <path d="M58 44 Q53 48 55 52 Q50 55 52 60" fill="none" stroke="${PURPLE}" stroke-width="5"/>
  <path d="M40 57 Q47 52 54 57 Z" fill="${RED}"/>
  ${eye(66, 49, 1.8)}
  <path d="M50 16 Q30 24 12 40 H88 Q70 24 50 16 Z" fill="${YELLOW}"/>
  ${fan(50, 16, 12, 88, 40, 7, (i) => i % 2 === 1, PINK)}
  <path d="M50 16 Q30 24 12 40 H88 Q70 24 50 16 Z" fill="none"/>
  ${scallops(12, 88, 40, 7, [TEAL, BLUE])}
  <circle cx="50" cy="13" r="4.5" fill="${GOLD}"/>
`);

const fazendinha = art(`
  ${shadow(50, 91, 38)}
  <polygon points="18,48 50,24 82,48 82,90 18,90" fill="${RED}"/>
  <path d="M9 52 L50 17 L91 52 L85 58 L50 29 L15 58 Z" fill="${BROWN}"/>
  <rect x="42" y="35" width="16" height="13" rx="2" fill="${WHITE}"/>
  <rect x="45.5" y="38.5" width="9" height="6" fill="${YELLOW}" stroke-width="2"/>
  <rect x="32" y="57" width="36" height="33" rx="2" fill="${WHITE}"/>
  <rect x="36" y="61" width="28" height="29" fill="#D9473F" stroke-width="2.5"/>
  ${tube('M37 62 L63 89 M63 62 L37 89', WHITE, 3.5)}
  <rect x="36" y="61" width="28" height="29" fill="none" stroke-width="2.5"/>
  <path d="M10 90 q2 -6 4 0 q2 -7 4 0 M82 90 q2 -6 4 0 q2 -7 4 0" fill="${GREEN}" stroke-width="2.5"/>
`);

const brinquedos = art(`
  ${shadow(52, 92, 40)}
  <g transform="rotate(8 74 52)">
    <rect x="63" y="40" width="22" height="22" rx="4" fill="${GREEN}"/>
    <circle cx="74" cy="51" r="6" fill="${WHITE}"/>
  </g>
  <rect x="60" y="64" width="28" height="26" rx="4" fill="${BLUE}"/>
  ${star(74, 77.5, 9, 4, YELLOW, 2.5)}
  <ellipse cx="26" cy="84" rx="9" ry="7" fill="#C68B59"/>
  <ellipse cx="50" cy="84" rx="9" ry="7" fill="#C68B59"/>
  <ellipse cx="26" cy="85" rx="5" ry="4" fill="#F3D3AE" stroke-width="2"/>
  <ellipse cx="50" cy="85" rx="5" ry="4" fill="#F3D3AE" stroke-width="2"/>
  <ellipse cx="38" cy="68" rx="18" ry="17" fill="#C68B59"/>
  <ellipse cx="38" cy="71" rx="11" ry="10" fill="#F3D3AE" stroke-width="2.5"/>
  <ellipse cx="21" cy="64" rx="6" ry="10" transform="rotate(30 21 64)" fill="#C68B59"/>
  <ellipse cx="56" cy="64" rx="6" ry="10" transform="rotate(-35 56 64)" fill="#C68B59"/>
  <circle cx="24" cy="24" r="7.5" fill="#C68B59"/>
  <circle cx="52" cy="24" r="7.5" fill="#C68B59"/>
  <circle cx="24" cy="24" r="3.8" fill="#F3D3AE" stroke="none"/>
  <circle cx="52" cy="24" r="3.8" fill="#F3D3AE" stroke="none"/>
  <circle cx="38" cy="38" r="17" fill="#C68B59"/>
  <ellipse cx="38" cy="45" rx="8.5" ry="6.5" fill="#F3D3AE" stroke-width="2.5"/>
  <ellipse cx="38" cy="42.5" rx="3.5" ry="2.5" fill="${INK}" stroke="none"/>
  <path d="M38 44.5 V47 M34.5 47.5 Q38 50.5 41.5 47.5" fill="none" stroke-width="2.5"/>
  ${eye(31, 36, 2.6)}
  ${eye(45, 36, 2.6)}
  ${blush(27, 43, 3)}
  ${blush(49, 43, 3)}
  <path d="M38 55 L30 51 V59 Z M38 55 L46 51 V59 Z" fill="${RED}" stroke-width="2.5"/>
  <circle cx="38" cy="55" r="2.5" fill="${RED}" stroke-width="2.5"/>
`);

const confeitaria = art(`
  <rect x="11" y="84" width="78" height="7" rx="3.5" fill="${TEAL}"/>
  <rect x="17" y="55" width="66" height="31" rx="5" fill="${PINK}"/>
  <path d="M17 59 Q17 54 22 54 H78 Q83 54 83 59 V66 A4 4 0 0 1 75 66 V61 H68 V71 A4 4 0 0 1 60 71 V61 H54 V67 A4 4 0 0 1 46 67 V61 H40 V70 A4 4 0 0 1 32 70 V61 H25 V66 A4 4 0 0 1 17 66 Z" fill="${WHITE}"/>
  <circle cx="27" cy="77" r="2.2" fill="${YELLOW}" stroke="none"/>
  <circle cx="40" cy="79" r="2.2" fill="${BLUE}" stroke="none"/>
  <circle cx="54" cy="77" r="2.2" fill="${GREEN}" stroke="none"/>
  <circle cx="67" cy="79" r="2.2" fill="${YELLOW}" stroke="none"/>
  <circle cx="76" cy="75" r="2.2" fill="${BLUE}" stroke="none"/>
  <rect x="29" y="31" width="42" height="25" rx="5" fill="#B98AF0"/>
  <path d="M29 36 Q29 31 34 31 H66 Q71 31 71 36 V42 A3.5 3.5 0 0 1 64 42 V39 H53.5 V45 A3.5 3.5 0 0 1 46.5 45 V39 H36 V42 A3.5 3.5 0 0 1 29 42 Z" fill="${WHITE}"/>
  <circle cx="38" cy="50" r="2" fill="${YELLOW}" stroke="none"/>
  <circle cx="50" cy="51" r="2" fill="${PINK}" stroke="none"/>
  <circle cx="62" cy="50" r="2" fill="${YELLOW}" stroke="none"/>
  <path d="M50 18 Q51 10 58 8" fill="none"/>
  <circle cx="50" cy="24" r="7" fill="${RED}"/>
  <circle cx="47.5" cy="21.5" r="1.8" fill="${WHITE}" stroke="none"/>
`);

const circo = art(`
  ${shadow(50, 92, 42)}
  <polygon points="16,50 84,50 88,90 12,90" fill="${CREAM}"/>
  ${stripes(16, 84, 50, 12, 88, 90, 7, (i) => i % 2 === 0, RED)}
  <polygon points="16,50 84,50 88,90 12,90" fill="none"/>
  <path d="M50 58 Q46 74 42 90 H58 Q54 74 50 58 Z" fill="${INK}"/>
  <path d="M50 57 Q42 72 35 90 H42 Q46 74 50 57 Z" fill="${GOLD}"/>
  <path d="M50 57 Q58 72 65 90 H58 Q54 74 50 57 Z" fill="${GOLD}"/>
  <path d="M50 17 Q30 34 8 50 H92 Q70 34 50 17 Z" fill="${RED}"/>
  ${fan(50, 17, 8, 92, 50, 7, (i) => i % 2 === 1, CREAM)}
  <path d="M50 17 Q30 34 8 50 H92 Q70 34 50 17 Z" fill="none"/>
  ${scallops(8, 92, 50, 7, [GOLD, BLUE])}
  ${tube('M50 16 V5', BROWN, 2)}
  <path d="M52 4 L64 7.5 L52 11 Z" fill="${BLUE}"/>
  <circle cx="50" cy="17" r="3.5" fill="${GOLD}"/>
`);

const zoologico = art(`
  <path d="M37 93 Q40 74 42 54 H58 Q60 74 63 93 Z" fill="#FFCB57"/>
  <polygon points="44,64 50,62 52,67 47,70" fill="#C98A4E" stroke="#C98A4E" stroke-width="3"/>
  <polygon points="54,74 60,73 60,79 55,80" fill="#C98A4E" stroke="#C98A4E" stroke-width="3"/>
  <polygon points="42,82 48,81 49,87 43,88" fill="#C98A4E" stroke="#C98A4E" stroke-width="3"/>
  <polygon points="55,57 58,57 58,61 55,61" fill="#C98A4E" stroke="#C98A4E" stroke-width="3"/>
  <path d="M37 93 Q40 74 42 54 H58 Q60 74 63 93" fill="none"/>
  ${tube('M43 24 L41 12', '#C98A4E', 4)}
  ${tube('M57 24 L59 12', '#C98A4E', 4)}
  <circle cx="41" cy="11" r="4.5" fill="${BROWN}"/>
  <circle cx="59" cy="11" r="4.5" fill="${BROWN}"/>
  <ellipse cx="26" cy="33" rx="11" ry="5.5" transform="rotate(-20 26 33)" fill="#FFCB57"/>
  <ellipse cx="74" cy="33" rx="11" ry="5.5" transform="rotate(20 74 33)" fill="#FFCB57"/>
  <ellipse cx="27" cy="33" rx="6" ry="2.5" transform="rotate(-20 27 33)" fill="${PINK}" stroke="none"/>
  <ellipse cx="73" cy="33" rx="6" ry="2.5" transform="rotate(20 73 33)" fill="${PINK}" stroke="none"/>
  <ellipse cx="50" cy="34" rx="17" ry="15" fill="#FFCB57"/>
  <ellipse cx="50" cy="25" rx="4.5" ry="3" fill="#C98A4E" stroke="none"/>
  <ellipse cx="50" cy="48" rx="14" ry="10" fill="#FFE3A3"/>
  ${eye(43, 34, 3.2)}
  ${eye(57, 34, 3.2)}
  ${blush(37, 41, 3)}
  ${blush(63, 41, 3)}
  <ellipse cx="45" cy="46" rx="1.8" ry="1.3" fill="${INK}" stroke="none"/>
  <ellipse cx="55" cy="46" rx="1.8" ry="1.3" fill="${INK}" stroke="none"/>
  <path d="M44 51.5 Q50 56 56 51.5" fill="none"/>
`);

const rodagigante = (() => {
  const cx = 50;
  const cy = 44;
  const R = 30;
  const colors = [RED, ORANGE, YELLOW, GREEN, TEAL, BLUE, PURPLE, PINK];
  let spokes = '';
  let cabins = '';
  for (let i = 0; i < 8; i++) {
    const a = ((-90 + i * 45) * Math.PI) / 180;
    const x = r2(cx + R * Math.cos(a));
    const y = r2(cy + R * Math.sin(a));
    spokes += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke-width="2.5"/>`;
    cabins += `<circle cx="${x}" cy="${r2(y + 4)}" r="6.5" fill="${colors[i]}"/><circle cx="${x}" cy="${y}" r="2" fill="${INK}" stroke="none"/>`;
  }
  return art(`
    ${shadow(50, 92, 32)}
    ${tube('M50 46 L27 88', PURPLE, 5)}
    ${tube('M50 46 L73 88', PURPLE, 5)}
    <rect x="17" y="85" width="66" height="7" rx="3.5" fill="${BROWN}"/>
    ${spokes}
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke-width="9"/>
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${TEAL}" stroke-width="4"/>
    <circle cx="${cx}" cy="${cy}" r="15" fill="none" stroke-width="2.5"/>
    <circle cx="${cx}" cy="${cy}" r="6" fill="${GOLD}"/>
    ${cabins}
  `);
})();

export const placeArt: Record<string, string> = {
  padaria,
  sorveteria,
  parquinho,
  pipoqueiro,
  floricultura,
  petshop,
  pizzaria,
  aquario,
  piscina,
  carrossel,
  fazendinha,
  brinquedos,
  confeitaria,
  circo,
  zoologico,
  rodagigante,
};

// ---------------------------------------------------------------------------
// Casas especiais
// ---------------------------------------------------------------------------

const start = art(`
  ${tube('M18 60 V9', BROWN, 3)}
  <rect x="20" y="10" width="30" height="21" rx="2" fill="${WHITE}"/>
  ${[0, 1, 2]
    .map((row) =>
      [0, 1, 2, 3]
        .filter((col) => (row + col) % 2 === 0)
        .map((col) => `<rect x="${20 + col * 7.5}" y="${10 + row * 7}" width="7.5" height="7" fill="${INK}" stroke="none"/>`)
        .join(''),
    )
    .join('')}
  <rect x="20" y="10" width="30" height="21" rx="2" fill="none"/>
  ${coin(66, 22, 0.62)}
  ${coin(80, 33, 0.62)}
  ${blob(`<polygon points="9,53 54,53 54,40 91,64 54,88 54,75 9,75"/>`, GREEN)}
  ${shine('M15 59 H48')}
`);

const goodCard = art(`
  ${[-150, -120, -90, -60, -30]
    .map((deg) => {
      const a = (deg * Math.PI) / 180;
      return tube(`M${r2(50 + 30 * Math.cos(a))} ${r2(44 + 30 * Math.sin(a))} L${r2(50 + 40 * Math.cos(a))} ${r2(44 + 40 * Math.sin(a))}`, YELLOW, 3);
    })
    .join('')}
  ${shadow(50, 91, 38)}
  <path d="M17 54 L21 32 Q50 22 79 32 L83 54 Z" fill="${DARK}"/>
  ${tube('M21 32 Q50 22 79 32', GOLD, 3)}
  <circle cx="27" cy="50" r="7" fill="${GOLD}"/>
  <circle cx="73" cy="50" r="7" fill="${GOLD}"/>
  <circle cx="38" cy="47" r="7.5" fill="${GOLD}"/>
  <circle cx="62" cy="47" r="7.5" fill="${GOLD}"/>
  <circle cx="50" cy="45" r="8" fill="${GOLD}"/>
  ${star(50, 22, 11, 5, YELLOW)}
  ${sparkle(22, 20, 6, WHITE)}
  ${sparkle(80, 18, 5, WHITE)}
  <rect x="13" y="54" width="74" height="35" rx="5" fill="#C27F45"/>
  <rect x="23" y="54" width="8" height="35" fill="${GOLD}"/>
  <rect x="69" y="54" width="8" height="35" fill="${GOLD}"/>
  <rect x="11" y="51" width="78" height="8" rx="3" fill="${GOLD}"/>
  <path d="M38 70 q4 -5 8 0 M54 70 q4 -5 8 0" fill="none"/>
  <path d="M41 75 Q50 86 59 75 Z" fill="${INK}"/>
  ${blush(37, 76, 3)}
  ${blush(63, 76, 3)}
`);

const badCard = art(`
  ${blob(`<circle cx="27" cy="52" r="14"/><circle cx="47" cy="38" r="19"/><circle cx="68" cy="42" r="15"/><circle cx="79" cy="56" r="11"/><rect x="20" y="48" width="62" height="20" rx="10"/>`, '#B4C3D8')}
  ${shine('M33 40 q4 -8 12 -10', 3.5)}
  <circle cx="43" cy="48" r="6" fill="${WHITE}"/>
  <circle cx="61" cy="48" r="6" fill="${WHITE}"/>
  <circle cx="45.5" cy="49" r="3" fill="${INK}" stroke="none"/>
  <circle cx="58.5" cy="49" r="3" fill="${INK}" stroke="none"/>
  ${blush(35, 57, 3.5)}
  ${blush(69, 57, 3.5)}
  <path d="M51 60 Q50 70 55.5 70 Q60 70 59 60 Z" fill="${PINK}" stroke-width="2.5"/>
  <path d="M43 58 Q47 62 52 59 Q57 56 61 59" fill="none"/>
  ${[
    [32, 80],
    [51, 84],
    [70, 80],
  ]
    .map(([x, y]) => `<path d="M${x} ${y - 8} C${x + 4} ${y - 3} ${x + 6} ${y} ${x + 6} ${y + 3} A6 6 0 0 1 ${x - 6} ${y + 3} C${x - 6} ${y} ${x - 4} ${y - 3} ${x} ${y - 8} Z" fill="${BLUE}"/>`)
    .join('')}
`);

const jump = art(`
  ${shadow(50, 92, 28)}
  <rect x="28" y="84" width="44" height="7" rx="3.5" fill="${BLUE}"/>
  ${tube('M38 84 L62 79 L38 73 L62 67 L38 61 L60 57', '#D5DEE8', 3)}
  <rect x="20" y="50" width="60" height="9" rx="4.5" fill="${RED}"/>
  <g fill="${INK}" stroke-width="6"><path d="M26 42 Q32 12 66 16" fill="none" stroke-width="12"/><polygon points="79,18 66,6 64,26"/></g>
  <path d="M26 42 Q32 12 66 16" fill="none" stroke="${ORANGE}" stroke-width="6"/>
  <polygon points="79,18 66,6 64,26" fill="${ORANGE}" stroke="none"/>
`);

const gift = art(`
  ${shadow(50, 91, 34)}
  <rect x="20" y="48" width="60" height="40" rx="4" fill="${PURPLE}"/>
  <rect x="44" y="48" width="12" height="40" fill="${YELLOW}"/>
  <rect x="15" y="38" width="70" height="13" rx="4" fill="#B07CF0"/>
  <rect x="44" y="38" width="12" height="13" fill="${YELLOW}"/>
  <path d="M50 38 C40 21 22 25 29 36 C32 40 42 40 50 38 Z" fill="${YELLOW}"/>
  <path d="M50 38 C60 21 78 25 71 36 C68 40 58 40 50 38 Z" fill="${YELLOW}"/>
  <circle cx="50" cy="37" r="5" fill="${GOLD}"/>
  <path d="M50 81 C37 73 35 64 39 60 C43 56 48.5 58 50 62 C51.5 58 57 56 61 60 C65 64 63 73 50 81 Z" fill="${RED}"/>
  ${shine('M42 62 q1 -2 3 -2', 2.5)}
`);

const dance = art(`
  <line x1="50" y1="3" x2="50" y2="16" stroke-width="3"/>
  <circle cx="50" cy="36" r="20" fill="#C3CCF2"/>
  <rect x="38" y="24" width="7" height="7" fill="${WHITE}" stroke="none"/>
  <rect x="56" y="38" width="7" height="7" fill="${PINK}" stroke="none"/>
  <rect x="40" y="40" width="7" height="7" fill="${TEAL}" stroke="none"/>
  <rect x="53" y="22" width="6" height="6" fill="${YELLOW}" stroke="none"/>
  <ellipse cx="50" cy="36" rx="9.5" ry="20" fill="none" stroke-width="2"/>
  <line x1="50" y1="16" x2="50" y2="56" stroke-width="2"/>
  <line x1="32.7" y1="26" x2="67.3" y2="26" stroke-width="2"/>
  <line x1="30" y1="36" x2="70" y2="36" stroke-width="2"/>
  <line x1="32.7" y1="46" x2="67.3" y2="46" stroke-width="2"/>
  <circle cx="50" cy="36" r="20" fill="none"/>
  <rect x="45" y="13" width="10" height="5" rx="1.5" fill="${GOLD}"/>
  ${sparkle(20, 22, 7, YELLOW)}
  ${sparkle(81, 18, 6, PINK)}
  ${sparkle(85, 48, 4.5, TEAL)}
  ${sparkle(15, 46, 4.5, PINK)}
  ${blob(`<ellipse cx="19" cy="85" rx="7" ry="5.5" transform="rotate(-20 19 85)"/><ellipse cx="37" cy="81" rx="7" ry="5.5" transform="rotate(-20 37 81)"/><rect x="22.5" y="62" width="4" height="22"/><rect x="40.5" y="58" width="4" height="22"/><polygon points="22.5,60 44.5,55 44.5,63 22.5,68"/>`, PURPLE)}
  ${blob(`<ellipse cx="70" cy="84" rx="7" ry="5.5" transform="rotate(-20 70 84)"/><rect x="73.5" y="60" width="4" height="23"/><path d="M77 60 Q88 65 85 77 Q83 70 77 68 Z"/>`, TEAL)}
`);

export const squareArt: Record<string, string> = {
  start,
  goodCard,
  badCard,
  jump,
  gift,
  dance,
};
