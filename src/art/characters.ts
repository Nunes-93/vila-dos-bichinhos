// Personagens originais: cada valor é o conteúdo interno de um <svg viewBox="0 0 100 100">.
// Estrutura para animação (CSS): .ch-body, .ch-arm-l, .ch-arm-r, .ch-head > .ch-eyes.
// Todos seguem o mesmo molde chibi: cabeça grande centrada em x=50, pescoço em y≈60,
// ombros em ≈(35.5,66.5)/(64.5,66.5), pés apoiados em y≈94.

const INK = '#4A3428';
const EYE = '#2B1D16';
const LINE = `stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;

const n = (v: number): number => Math.round(v * 100) / 100;

/** Um olho grande com dois brilhos. `shine` = cor do brilho (troque quando o branco for cor repintável). */
function eye(x: number, y: number, s = 1, shine = '#FFFFFF'): string {
  return (
    `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(4.8 * s)}" ry="${n(5.8 * s)}" fill="${EYE}" stroke="none"/>` +
    `<circle cx="${n(x - 1.6 * s)}" cy="${n(y - 2.2 * s)}" r="${n(1.9 * s)}" fill="${shine}" stroke="none"/>` +
    `<circle cx="${n(x + 1.7 * s)}" cy="${n(y + 2.1 * s)}" r="${n(0.9 * s)}" fill="${shine}" stroke="none"/>`
  );
}

function eyes(y: number, lx = 39, rx = 61, s = 1, shine = '#FFFFFF'): string {
  return `<g class="ch-eyes" style="transform-origin:50px ${y}px">${eye(lx, y, s, shine)}${eye(rx, y, s, shine)}</g>`;
}

/** Bochechas rosadas. `base` = fundo claro por baixo, para o rosa não "sujar" em cores frias. */
function cheeks(y: number, lx = 29.5, rx = 70.5, base = ''): string {
  const under = base
    ? `<ellipse cx="${lx}" cy="${y}" rx="4.6" ry="2.8" fill="${base}" stroke="none"/>` +
      `<ellipse cx="${rx}" cy="${y}" rx="4.6" ry="2.8" fill="${base}" stroke="none"/>`
    : '';
  return (
    under +
    `<ellipse cx="${lx}" cy="${y}" rx="4.6" ry="2.8" fill="#FF8FA3" opacity=".6" stroke="none"/>` +
    `<ellipse cx="${rx}" cy="${y}" rx="4.6" ry="2.8" fill="#FF8FA3" opacity=".6" stroke="none"/>`
  );
}

const body = (inner: string): string => `<g class="ch-body" ${LINE}>${inner}</g>`;
const head = (inner: string): string => `<g class="ch-head" style="transform-origin:50px 60px" ${LINE}>${inner}</g>`;
const armL = (inner: string, ox = 35.5, oy = 66.5): string =>
  `<g class="ch-arm-l" style="transform-origin:${ox}px ${oy}px" ${LINE}>${inner}</g>`;
const armR = (inner: string, ox = 64.5, oy = 66.5): string =>
  `<g class="ch-arm-r" style="transform-origin:${ox}px ${oy}px" ${LINE}>${inner}</g>`;

/** Tronco padrão (o topo fica escondido atrás da cabeça). */
const torso = (fill: string): string =>
  `<path d="M37 59 C34 69 33 79 35.5 86.5 C37.5 91 43 92 50 92 C57 92 62.5 91 64.5 86.5 C67 79 66 69 63 59 Z" fill="${fill}"/>`;
const belly = (fill: string, rx = 9.5, ry = 8.5, cy = 80): string =>
  `<ellipse cx="50" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="none"/>`;
const feet = (fill: string, rx = 7.2): string =>
  `<ellipse cx="41.5" cy="90.3" rx="${rx}" ry="3.7" fill="${fill}"/>` +
  `<ellipse cx="58.5" cy="90.3" rx="${rx}" ry="3.7" fill="${fill}"/>`;
const armShapeL = (fill: string): string =>
  `<ellipse cx="31.5" cy="74" rx="4.8" ry="8.4" transform="rotate(24 31.5 74)" fill="${fill}"/>`;
const armShapeR = (fill: string): string =>
  `<ellipse cx="68.5" cy="74" rx="4.8" ry="8.4" transform="rotate(-24 68.5 74)" fill="${fill}"/>`;

/** Contorno único para uma união de formas: 1ª passada com traço grosso, 2ª só preenchimento. */
function union(shapes: string[], fill: string): string {
  return (
    `<g fill="${fill}" stroke-width="5.2">${shapes.join('')}</g>` +
    `<g fill="${fill}" stroke="none">${shapes.join('')}</g>`
  );
}

/** Tubo com contorno (rabinhos): traço escuro largo + traço colorido fino por cima. */
function tube(d: string, color: string, w = 2.4): string {
  return (
    `<path d="${d}" fill="none" stroke-width="${n(w + 4)}"/>` +
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`
  );
}

// ---------------------------------------------------------------- Leãozinho
const LEAO = '#FFC93C';
const JUBA = '#E08A1E';
const maneShapes = Array.from({ length: 13 }, (_, i) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / 13;
  return `<circle cx="${n(50 + 25 * Math.cos(a))}" cy="${n(37 + 23 * Math.sin(a))}" r="7.6"/>`;
});
maneShapes.push('<ellipse cx="50" cy="37" rx="25" ry="23"/>');

const leao =
  body(
    tube('M63 85 C73 88 80 82 79 73', LEAO) +
      `<path d="M79 74.5 C74 72.5 73.5 65.5 79 61.5 C84.5 65.5 84 72.5 79 74.5 Z" fill="${JUBA}"/>` +
      torso(LEAO) +
      belly('#FFE7A6') +
      feet(LEAO),
  ) +
  armL(armShapeL(LEAO)) +
  armR(armShapeR(LEAO)) +
  head(
    union(maneShapes, JUBA) +
      `<circle cx="32.5" cy="22" r="5.2" fill="${LEAO}"/><circle cx="32.5" cy="22" r="2.3" fill="${JUBA}" stroke="none"/>` +
      `<circle cx="67.5" cy="22" r="5.2" fill="${LEAO}"/><circle cx="67.5" cy="22" r="2.3" fill="${JUBA}" stroke="none"/>` +
      `<ellipse cx="50" cy="39" rx="21.5" ry="19" fill="${LEAO}"/>` +
      `<ellipse cx="45.5" cy="49.5" rx="5.2" ry="4" fill="#FFE7A6" stroke="none"/>` +
      `<ellipse cx="54.5" cy="49.5" rx="5.2" ry="4" fill="#FFE7A6" stroke="none"/>` +
      cheeks(46.5, 35, 65) +
      `<path d="M46.5 45 Q50 43.5 53.5 45 Q52.5 48.5 50 49 Q47.5 48.5 46.5 45 Z" fill="#8A4B2A" stroke-width="1.8"/>` +
      `<path d="M50 49 L50 51.5 M45.5 51 Q47.8 54 50 51.5 Q52.2 54 54.5 51" fill="none" stroke-width="2.2"/>` +
      eyes(38, 40.5, 59.5),
  );

// ---------------------------------------------------------------- Raposinha
const RAPOSA = '#FF8C1A';
const RAPOSA_D = '#C25E00';
const CREME = '#FFF7EE';
const foxTail = 'M60 87 C70 93 86 89 89 76 C91 67 87 58 82 55 C79 62 77 72 62 79 Z';
const foxHead =
  'M50 15 C66 15 78 23 79.5 36 C81 41 83.5 45 85.5 48 C78 57 65 62 50 62 C35 62 22 57 14.5 48 C16.5 45 19 41 20.5 36 C22 23 34 15 50 15 Z';

const raposa =
  body(
    `<path d="${foxTail}" fill="${RAPOSA}"/>` +
      `<path d="M82 55 C87 58 91 67 89.5 73 C86 72 82.5 68 81 64 C80.8 61 81.3 58 82 55 Z" fill="${CREME}" stroke="none"/>` +
      `<path d="${foxTail}" fill="none"/>` +
      torso(RAPOSA) +
      belly(CREME, 10, 9, 79) +
      feet(RAPOSA_D),
  ) +
  armL(armShapeL(RAPOSA)) +
  armR(armShapeR(RAPOSA)) +
  head(
    `<path d="M23 32 C20 23 20 13 23 6 C31 8 38 13 43 20 Z" fill="${RAPOSA}"/>` +
      `<path d="M26.5 25 C25 19 25.5 14 27 10.5 C31.5 12.5 35 15 37.5 18.5 Z" fill="${CREME}" stroke="none"/>` +
      `<path d="M77 32 C80 23 80 13 77 6 C69 8 62 13 57 20 Z" fill="${RAPOSA}"/>` +
      `<path d="M73.5 25 C75 19 74.5 14 73 10.5 C68.5 12.5 65 15 62.5 18.5 Z" fill="${CREME}" stroke="none"/>` +
      `<path d="${foxHead}" fill="${RAPOSA}"/>` +
      `<path d="M14.5 48 C21 43 32 42 39 45.5 C44 48 47 47.5 50 43.5 C53 47.5 56 48 61 45.5 C68 42 79 43 85.5 48 C78 57 65 62 50 62 C35 62 22 57 14.5 48 Z" fill="${CREME}" stroke="none"/>` +
      `<path d="${foxHead}" fill="none"/>` +
      cheeks(48, 28, 72) +
      `<ellipse cx="50" cy="47.2" rx="3.6" ry="2.6" fill="${INK}" stroke="none"/>` +
      `<path d="M50 49.5 L50 51.5 M45.5 51 Q47.8 54 50 51.5 Q52.2 54 54.5 51" fill="none" stroke-width="2.2"/>` +
      eyes(37.5),
  );

// ---------------------------------------------------------------- Passarinho
const AVE = '#E5383B';
const AVE_D = '#A31D20';
const AVE_L = '#FFD8CC';
const BICO = '#FFC21A';

const passarinho =
  body(
    `<path d="M61 84 C67 81 73 80.5 77.5 82 C76.5 86 70.5 88.5 62 89 Z" fill="${AVE_D}"/>` +
      `<ellipse cx="50" cy="75" rx="17.5" ry="15.5" fill="${AVE}"/>` +
      belly(AVE_L, 11, 10, 78) +
      `<path d="M35.5 93.5 C35.5 90 38.5 88.5 42 88.5 C45.5 88.5 48 90 48 93.5 C46 94.5 44 93 42 94 C40 93 38 94.5 35.5 93.5 Z" fill="${BICO}"/>` +
      `<path d="M64.5 93.5 C64.5 90 61.5 88.5 58 88.5 C54.5 88.5 52 90 52 93.5 C54 94.5 56 93 58 94 C60 93 62 94.5 64.5 93.5 Z" fill="${BICO}"/>`,
  ) +
  armL(`<path d="M37 65 C31 65 26 70 25 77 C24.6 80.2 26.8 81.6 28.6 79.8 C29.6 82 32.4 82 33.4 79.6 C36 76.5 38.2 70.5 37 65 Z" fill="${AVE}"/>`, 36.5, 66) +
  armR(`<path d="M63 65 C69 65 74 70 75 77 C75.4 80.2 73.2 81.6 71.4 79.8 C70.4 82 67.6 82 66.6 79.6 C64 76.5 61.8 70.5 63 65 Z" fill="${AVE}"/>`, 63.5, 66) +
  head(
    `<path d="M51 16 C52.5 11 56.5 7.5 62.5 8 C61 12.5 57 15.5 51 16 Z" fill="${AVE_D}"/>` +
      `<path d="M47.5 16 C45 10 47.5 4.5 54 3.8 C54.5 9 52.5 13.5 47.5 16 Z" fill="${AVE}"/>` +
      `<ellipse cx="50" cy="38" rx="28.5" ry="25" fill="${AVE}"/>` +
      cheeks(46.5, 29, 71) +
      `<path d="M44 45.5 Q50 41 56 45.5 Q53 51 50 53 Q47 51 44 45.5 Z" fill="${BICO}" stroke-width="2.2"/>` +
      `<path d="M45 46.2 Q50 49.2 55 46.2" fill="none" stroke-width="1.8"/>` +
      eyes(37, 38.5, 61.5),
  );

// ---------------------------------------------------------------- Sapinho
const SAPO = '#45B649';
const SAPO_L = '#C3F09A';
const sapo =
  body(
    torso(SAPO) +
      belly(SAPO_L, 10, 9, 79) +
      `<ellipse cx="36.5" cy="84.5" rx="6.5" ry="6" fill="${SAPO}"/>` +
      `<ellipse cx="63.5" cy="84.5" rx="6.5" ry="6" fill="${SAPO}"/>` +
      `<path d="M31 94 C30 91 32 89 35 89.5 C36 88 39 88 40.5 89.5 C42 88.5 45 88.5 46.5 90.5 C48 91.5 48 93.5 47 94 Z" fill="${SAPO}"/>` +
      `<path d="M69 94 C70 91 68 89 65 89.5 C64 88 61 88 59.5 89.5 C58 88.5 55 88.5 53.5 90.5 C52 91.5 52 93.5 53 94 Z" fill="${SAPO}"/>`,
  ) +
  armL(armShapeL(SAPO)) +
  armR(armShapeR(SAPO)) +
  head(
    union(
      [
        '<ellipse cx="50" cy="43" rx="33" ry="19.5"/>',
        '<circle cx="34" cy="25" r="12"/>',
        '<circle cx="66" cy="25" r="12"/>',
      ],
      SAPO,
    ) +
      cheeks(49, 24.5, 75.5, '#FFFFFF') +
      `<ellipse cx="46.5" cy="40" rx="1.1" ry="1.3" fill="${INK}" stroke="none"/>` +
      `<ellipse cx="53.5" cy="40" rx="1.1" ry="1.3" fill="${INK}" stroke="none"/>` +
      `<path d="M33 46 Q50 59 67 46" fill="none"/>` +
      eyes(25, 34, 66, 1.12),
  );

// ---------------------------------------------------------------- Dininho
const DINO = '#1FB5A8';
const DINO_L = '#C8F4EE';
const DINO_S = '#8EE4D9';
const dino =
  body(
    `<path d="M71 80.5 C71.5 77 73 75 75 74 C76.5 76 77 78 76.5 80 Z" fill="${DINO_S}"/>` +
      `<path d="M79 77.5 C79.5 74 81 71.5 83 70.5 C84.5 72.5 84.5 75 84 77 Z" fill="${DINO_S}"/>` +
      `<path d="M60 78 C70 81 80 79 88 67 C90 75 86 86 70 90 C66 91 62 90 60 89 Z" fill="${DINO}"/>` +
      torso(DINO) +
      belly(DINO_L) +
      feet(DINO) +
      `<circle cx="37.6" cy="91.6" r="1.2" fill="#FFFFFF" stroke="none"/><circle cx="41.5" cy="92.3" r="1.2" fill="#FFFFFF" stroke="none"/><circle cx="45.4" cy="91.6" r="1.2" fill="#FFFFFF" stroke="none"/>` +
      `<circle cx="54.6" cy="91.6" r="1.2" fill="#FFFFFF" stroke="none"/><circle cx="58.5" cy="92.3" r="1.2" fill="#FFFFFF" stroke="none"/><circle cx="62.4" cy="91.6" r="1.2" fill="#FFFFFF" stroke="none"/>`,
  ) +
  armL(armShapeL(DINO)) +
  armR(armShapeR(DINO)) +
  head(
    `<path d="M30 22 C30 16 31.5 11 34 8.5 C37.5 10 40.5 13 42 17 Z" fill="${DINO_S}"/>` +
      `<path d="M70 22 C70 16 68.5 11 66 8.5 C62.5 10 59.5 13 58 17 Z" fill="${DINO_S}"/>` +
      `<path d="M43 16 C45 10 47 6 50 4.5 C53 6 55 10 57 16 Z" fill="${DINO_S}"/>` +
      `<ellipse cx="50" cy="37.5" rx="28.5" ry="24.5" fill="${DINO}"/>` +
      `<ellipse cx="50" cy="51" rx="14" ry="8" fill="${DINO_L}" stroke="none"/>` +
      cheeks(46.5, 29, 71, DINO_L) +
      `<ellipse cx="46.5" cy="47" rx="1.1" ry="1.4" fill="${INK}" stroke="none"/>` +
      `<ellipse cx="53.5" cy="47" rx="1.1" ry="1.4" fill="${INK}" stroke="none"/>` +
      `<path d="M43 51.5 Q50 57 57 51.5" fill="none"/>` +
      eyes(37.5),
  );

// ---------------------------------------------------------------- Pinguim
const PINGUIM = '#2D7FF9';
const LARANJA = '#FF9F1C';
const pinguim =
  body(
    torso(PINGUIM) +
      belly('#FFFFFF', 11.5, 11, 79) +
      feet(LARANJA, 7.6),
  ) +
  armL(`<ellipse cx="31" cy="75" rx="4.2" ry="10" transform="rotate(28 31 75)" fill="${PINGUIM}"/>`) +
  armR(`<ellipse cx="69" cy="75" rx="4.2" ry="10" transform="rotate(-28 69 75)" fill="${PINGUIM}"/>`) +
  head(
    `<ellipse cx="50" cy="37" rx="28" ry="25" fill="${PINGUIM}"/>` +
      `<path d="M50 28 C44 21 28 22 26 37 C24.5 50 35 59 50 59 C65 59 75.5 50 74 37 C72 22 56 21 50 28 Z" fill="#FFFFFF" stroke="none"/>` +
      cheeks(48, 31, 69) +
      `<path d="M44.5 46 Q50 42 55.5 46 Q53 51 50 52 Q47 51 44.5 46 Z" fill="${LARANJA}" stroke-width="2.2"/>` +
      `<path d="M45.5 46.6 Q50 49.4 54.5 46.6" fill="none" stroke-width="1.8"/>` +
      eyes(39),
  );

// ---------------------------------------------------------------- Elefantinho
const ELEFANTE = '#9B5DE5';
const ELEFANTE_D = '#6633A8';
// Tromba: tubo grosso que nasce entre os olhos, passa do queixo e enrola para cima.
const elefanteTrunk = 'M50 42 C50 52 50.5 58.5 55.5 59.5 C61 60.5 64.5 55.5 63.5 49';
const elefante =
  body(
    tube('M64 84 C70 85 73 82 73 78', ELEFANTE, 2) +
      `<path d="M73 79 C70.5 77.5 70.5 73.5 73 71.5 C75.5 73.5 75.5 77.5 73 79 Z" fill="${ELEFANTE_D}"/>` +
      torso(ELEFANTE) +
      belly('#C7A6F2') +
      feet(ELEFANTE) +
      `<ellipse cx="38.3" cy="91.5" rx="1.5" ry="1.1" fill="#F1E8FD" stroke="none"/><ellipse cx="41.5" cy="92.2" rx="1.5" ry="1.1" fill="#F1E8FD" stroke="none"/><ellipse cx="44.7" cy="91.5" rx="1.5" ry="1.1" fill="#F1E8FD" stroke="none"/>` +
      `<ellipse cx="55.3" cy="91.5" rx="1.5" ry="1.1" fill="#F1E8FD" stroke="none"/><ellipse cx="58.5" cy="92.2" rx="1.5" ry="1.1" fill="#F1E8FD" stroke="none"/><ellipse cx="61.7" cy="91.5" rx="1.5" ry="1.1" fill="#F1E8FD" stroke="none"/>`,
  ) +
  armL(armShapeL(ELEFANTE)) +
  armR(armShapeR(ELEFANTE)) +
  head(
    `<ellipse cx="20" cy="39" rx="15" ry="18" fill="${ELEFANTE}"/>` +
      `<ellipse cx="21.5" cy="40" rx="9.5" ry="12.5" fill="#F7B2D6" stroke="none"/>` +
      `<ellipse cx="80" cy="39" rx="15" ry="18" fill="${ELEFANTE}"/>` +
      `<ellipse cx="78.5" cy="40" rx="9.5" ry="12.5" fill="#F7B2D6" stroke="none"/>` +
      `<ellipse cx="50" cy="38" rx="26" ry="24" fill="${ELEFANTE}"/>` +
      cheeks(47, 31.5, 70.5) +
      `<path d="M36.5 51.5 Q40.5 56.5 45 55" fill="none"/>` +
      `<path d="${elefanteTrunk}" fill="none" stroke-width="13.5" stroke-linecap="butt"/>` +
      `<path d="M50 39.5 L${elefanteTrunk.slice(1)}" fill="none" stroke="${ELEFANTE}" stroke-width="8.3" stroke-linecap="butt"/>` +
      `<ellipse cx="63.4" cy="49.2" rx="4" ry="2" fill="${ELEFANTE_D}" stroke-width="2"/>` +
      eyes(37),
  );

// ---------------------------------------------------------------- Porquinho
const PORCO = '#FF6FAE';
const PORCO_D = '#C93C7B';
const PORCO_L = '#FFB3D3';
const porquinho =
  body(
    tube('M63 87 C68 88.5 73.5 88 74 84.5 C74.5 81.5 70.5 81 70 83.5 C69.5 86 73.5 87.5 77 84.5', PORCO, 2.2) +
      torso(PORCO) +
      belly(PORCO_L) +
      feet(PORCO_D),
  ) +
  armL(armShapeL(PORCO)) +
  armR(armShapeR(PORCO)) +
  head(
    `<path d="M39 17 C33 12.5 25 11.5 17.5 14 C18 19.5 21 24.5 26 27.5 Z" fill="${PORCO}"/>` +
      `<path d="M34.5 18 C30.5 15.8 26 15.2 21.8 16.2 C22.8 19.5 24.6 22 27.2 24 Z" fill="${PORCO_L}" stroke="none"/>` +
      `<path d="M61 17 C67 12.5 75 11.5 82.5 14 C82 19.5 79 24.5 74 27.5 Z" fill="${PORCO}"/>` +
      `<path d="M65.5 18 C69.5 15.8 74 15.2 78.2 16.2 C77.2 19.5 75.4 22 72.8 24 Z" fill="${PORCO_L}" stroke="none"/>` +
      `<ellipse cx="50" cy="38" rx="28.5" ry="24.5" fill="${PORCO}"/>` +
      cheeks(47, 29, 71, PORCO_L) +
      `<ellipse cx="50" cy="48" rx="9.5" ry="6.8" fill="#FFA6CC"/>` +
      `<ellipse cx="46.6" cy="48" rx="1.7" ry="2.6" fill="${PORCO_D}" stroke="none"/>` +
      `<ellipse cx="53.4" cy="48" rx="1.7" ry="2.6" fill="${PORCO_D}" stroke="none"/>` +
      `<path d="M45 57.5 Q50 60.5 55 57.5" fill="none"/>` +
      eyes(36, 38.5, 61.5),
  );

// Nariz/língua fixos (não fazem parte da cor do bicho, então não são repintados).
const NARIZ = '#3A2820';

// ---------------------------------------------------------------- Coelhinho
const COELHO = '#F4F1EA';
const COELHO_D = '#B9B2A5';
const COELHO_L = '#FFFFFF';
const COELHO_ROSA = '#FFB3D3';
// Branco quase puro para dentes e brilho dos olhos: escapa da repintura do #FFFFFF.
const BRANCO_FIXO = '#FFFEFC';
const coelhoEar = (x: number, rot: number): string =>
  `<ellipse cx="${x}" cy="18" rx="7" ry="13.8" transform="rotate(${rot} ${x} 18)" fill="${COELHO}"/>` +
  `<ellipse cx="${x}" cy="19" rx="3.3" ry="9.4" transform="rotate(${rot} ${x} 19)" fill="${COELHO_ROSA}" stroke="none"/>`;
const coelho =
  body(
    `<circle cx="69.5" cy="87.5" r="5.4" fill="${COELHO_L}"/>` +
      torso(COELHO) +
      belly(COELHO_L) +
      feet(COELHO, 7.8) +
      `<ellipse cx="41.5" cy="90.6" rx="3" ry="1.5" fill="${COELHO_D}" stroke="none"/>` +
      `<ellipse cx="58.5" cy="90.6" rx="3" ry="1.5" fill="${COELHO_D}" stroke="none"/>`,
  ) +
  armL(armShapeL(COELHO)) +
  armR(armShapeR(COELHO)) +
  head(
    coelhoEar(39, -10) +
      coelhoEar(61, 10) +
      `<ellipse cx="50" cy="40" rx="27" ry="22.5" fill="${COELHO}"/>` +
      cheeks(48.5, 30, 70) +
      `<path d="M47.6 45.4 Q50 44.2 52.4 45.4 Q51.4 47.8 50 48 Q48.6 47.8 47.6 45.4 Z" fill="#FF8FB1" stroke-width="1.6"/>` +
      `<rect x="47.9" y="51.6" width="4.2" height="3.8" rx="0.9" fill="${BRANCO_FIXO}" stroke-width="1.5"/>` +
      `<path d="M50 51.8 L50 55.2" fill="none" stroke-width="1.2"/>` +
      `<path d="M50 48 L50 51.6 M45 50 Q50 54.2 55 50" fill="none" stroke-width="2.2"/>` +
      eyes(39, 39, 61, 1, BRANCO_FIXO),
  );

// ---------------------------------------------------------------- Gatinho
const GATO = '#8E9AAF';
const GATO_D = '#5C677D';
const GATO_L = '#E3E8F0';
const gato =
  body(
    tube('M63 86 C73 89 81 83 80 74 C79.5 68 75.5 65 77 61.5', GATO, 3) +
      torso(GATO) +
      belly(GATO_L) +
      feet(GATO),
  ) +
  armL(armShapeL(GATO)) +
  armR(armShapeR(GATO)) +
  head(
    `<path d="M26 33 C25 24 26 15 29 9 C35 11 41 15 45 18 Z" fill="${GATO}"/>` +
      `<path d="M29.5 25 C29.5 20 30.5 16 31.5 13.5 C35 15 38 17 40 19 Z" fill="${GATO_L}" stroke="none"/>` +
      `<path d="M74 33 C75 24 74 15 71 9 C65 11 59 15 55 18 Z" fill="${GATO}"/>` +
      `<path d="M70.5 25 C70.5 20 69.5 16 68.5 13.5 C65 15 62 17 60 19 Z" fill="${GATO_L}" stroke="none"/>` +
      `<ellipse cx="50" cy="38" rx="28.5" ry="24" fill="${GATO}"/>` +
      `<path d="M50 15.5 L50 21 M44.5 16.5 L45.5 20.5 M55.5 16.5 L54.5 20.5" fill="none" stroke="${GATO_D}" stroke-width="2.4"/>` +
      `<ellipse cx="45.8" cy="49.5" rx="5" ry="3.8" fill="${GATO_L}" stroke="none"/>` +
      `<ellipse cx="54.2" cy="49.5" rx="5" ry="3.8" fill="${GATO_L}" stroke="none"/>` +
      cheeks(46, 29, 71, GATO_L) +
      `<path d="M47.3 45.3 Q50 44 52.7 45.3 Q51.5 47.8 50 48 Q48.5 47.8 47.3 45.3 Z" fill="#F48FA8" stroke-width="1.6"/>` +
      `<path d="M50 48 L50 50 M45.8 49.8 Q47.9 52.6 50 50 Q52.1 52.6 54.2 49.8" fill="none" stroke-width="2"/>` +
      `<path d="M25 45.5 L14.5 44 M25.5 49 L15 50.5 M75 45.5 L85.5 44 M74.5 49 L85 50.5" fill="none" stroke-width="1.6"/>` +
      eyes(37.5),
  );

// ---------------------------------------------------------------- Cachorrinho
const CAO = '#D9A066';
const CAO_D = '#9C6B3A';
const CAO_L = '#F6E1C6';
const cachorro =
  body(
    tube('M63 83 C70 81 74 76 73.5 69', CAO, 2.6) +
      torso(CAO) +
      belly(CAO_L) +
      feet(CAO),
  ) +
  armL(armShapeL(CAO)) +
  armR(armShapeR(CAO)) +
  head(
    `<ellipse cx="50" cy="38" rx="27" ry="23.5" fill="${CAO}"/>` +
      `<path d="M33 18 C24 15 16 22 15.5 34 C15 43 17 50 21.5 50.5 C26 51 28.5 44 30 37 C31 31 32.5 23 33 18 Z" fill="${CAO_D}"/>` +
      `<path d="M67 18 C76 15 84 22 84.5 34 C85 43 83 50 78.5 50.5 C74 51 71.5 44 70 37 C69 31 67.5 23 67 18 Z" fill="${CAO_D}"/>` +
      `<ellipse cx="50" cy="49" rx="12" ry="8.5" fill="${CAO_L}" stroke="none"/>` +
      cheeks(47.5, 33.5, 66.5) +
      `<path d="M48 51.6 L52 51.6 L52 54 Q50 56.6 48 54 Z" fill="#FF7F96" stroke-width="1.6"/>` +
      `<ellipse cx="50" cy="45.5" rx="4" ry="2.9" fill="${NARIZ}" stroke="none"/>` +
      `<path d="M50 48 L50 50.5 M45.5 50 Q47.8 53 50 50.5 Q52.2 53 54.5 50" fill="none" stroke-width="2.2"/>` +
      eyes(37.5),
  );

// ---------------------------------------------------------------- Ursinho
const URSO = '#A0673F';
const URSO_D = '#6B4226';
const URSO_L = '#F0D9C0';
const urso =
  body(
    `<circle cx="65.5" cy="86" r="4.2" fill="${URSO}"/>` +
      torso(URSO) +
      belly(URSO_L, 10.5, 9, 79) +
      feet(URSO_D) +
      `<ellipse cx="41.5" cy="90.8" rx="3.2" ry="1.6" fill="${URSO_L}" stroke="none"/>` +
      `<ellipse cx="58.5" cy="90.8" rx="3.2" ry="1.6" fill="${URSO_L}" stroke="none"/>`,
  ) +
  armL(armShapeL(URSO)) +
  armR(armShapeR(URSO)) +
  head(
    `<circle cx="29" cy="20" r="8.5" fill="${URSO}"/><circle cx="29.5" cy="20.5" r="4.3" fill="${URSO_L}" stroke="none"/>` +
      `<circle cx="71" cy="20" r="8.5" fill="${URSO}"/><circle cx="70.5" cy="20.5" r="4.3" fill="${URSO_L}" stroke="none"/>` +
      `<ellipse cx="50" cy="38.5" rx="27.5" ry="23.5" fill="${URSO}"/>` +
      `<ellipse cx="50" cy="49" rx="10.5" ry="7.8" fill="${URSO_L}" stroke-width="2"/>` +
      cheeks(47.5, 31, 69, URSO_L) +
      `<path d="M46.3 45 Q50 43.3 53.7 45 Q52.6 48.2 50 48.5 Q47.4 48.2 46.3 45 Z" fill="${NARIZ}" stroke="none"/>` +
      `<path d="M50 48.5 L50 50.5 M46 50.3 Q48 53 50 50.5 Q52 53 54 50.3" fill="none" stroke-width="2"/>` +
      eyes(37),
  );

export const characterArt: Record<string, string> = {
  leao,
  raposa,
  passarinho,
  sapo,
  dino,
  pinguim,
  elefante,
  porquinho,
  coelho,
  gato,
  cachorro,
  urso,
};
