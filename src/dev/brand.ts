// Página de desenvolvimento: desenha ícone e tela de abertura do app Android.
// ?mode=fg (primeiro plano do ícone adaptativo), icon, round, splash (&w=&h=).
import '@fontsource/baloo-2/latin-800.css';
import { look } from '../ui/look';

const q = new URLSearchParams(location.search);
const mode = q.get('mode') ?? 'icon';
const W = Number(q.get('w') ?? 1000);
const H = Number(q.get('h') ?? 1000);
const BG = '#A3D9A0';
const INK = '#4A3428';
const lion = look({ characterId: 'leao' }).art;

/** Moeda dourada + Leãozinho, centrados num quadro 100x100 (cabe na área segura do ícone). */
const emblem = (scale: number) => `
  <g transform="translate(50 50) scale(${scale}) translate(-50 -50)">
    <circle cx="50" cy="52" r="34" fill="#FFD23F" stroke="${INK}" stroke-width="3.5"/>
    <circle cx="50" cy="52" r="26" fill="none" stroke="#E0A800" stroke-width="3"/>
    <g transform="translate(22 20) scale(.56)">${lion}</g>
  </g>`;

let svg = '';
if (mode === 'fg') {
  svg = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${emblem(0.86)}</svg>`;
} else if (mode === 'icon' || mode === 'round') {
  const bg = mode === 'round' ? `<circle cx="50" cy="50" r="50" fill="${BG}"/>` : `<rect width="100" height="100" rx="22" fill="${BG}"/>`;
  svg = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${bg}${emblem(0.95)}</svg>`;
} else {
  const s = Math.min(W, H);
  const ids = ['raposa', 'passarinho', 'leao', 'sapo', 'pinguim'];
  const size = s * 0.2;
  const row = ids
    .map((id, i) => `<g transform="translate(${W / 2 + (i - 2) * size * 1.05 - size / 2} ${H * 0.52}) scale(${size / 100})">${look({ characterId: id }).art}</g>`)
    .join('');
  svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H * 0.62}" fill="#BFE6FF"/>
    <rect y="${H * 0.62}" width="${W}" height="${H * 0.38}" fill="${BG}"/>
    <circle cx="${W * 0.85}" cy="${H * 0.16}" r="${s * 0.08}" fill="#F6DD84"/>
    <text x="${W / 2}" y="${H * 0.36}" text-anchor="middle" font-family="'Baloo 2', sans-serif" font-weight="800" font-size="${s * 0.12}" fill="#fff" stroke="${INK}" stroke-width="${s * 0.012}" paint-order="stroke">Vila dos Bichinhos</text>
    ${row}
  </svg>`;
}
document.getElementById('root')!.innerHTML = svg;
document.fonts.ready.then(() => document.body.setAttribute('data-ready', '1'));
