// Desenho das cartas da Memória da Vila (SVG em código, viewBox 100×100).
// As duas cartas do par são idênticas: a mesma figura, a mesma cor. As figuras são coisas da
// Vila (as mesmas casas do tabuleiro, frutinhas e enfeites), desenhadas uma vez só num símbolo
// escondido; as cartas só repetem o símbolo, para o tabuleiro não pesar no celular.

import { squareArtFor } from '../../../art';
import { coin, star } from '../../../art/icons';
import { colorById } from '../../../art/palette';
import { ball, apple, cookie, rocket, strawberry } from '../../festival/ui/art';
import type { Face, Motif } from '../engine/types';

const O = '#4A3428';

/** Borboleta (a única figura que não existia ainda no jogo). */
const borboleta = `<path d="M50 28 C34 8 10 14 12 34 C13 48 32 52 50 52 C68 52 87 48 88 34 C90 14 66 8 50 28Z" fill="#F6B3D6" stroke="${O}" stroke-width="4.5" stroke-linejoin="round"/><path d="M50 52 C34 54 16 60 18 76 C20 92 40 90 50 72 C60 90 80 92 82 76 C84 60 66 54 50 52Z" fill="#C6B0EE" stroke="${O}" stroke-width="4.5" stroke-linejoin="round"/><ellipse cx="50" cy="52" rx="5" ry="22" fill="#7A5A3A" stroke="${O}" stroke-width="3.5"/><path d="M47 32 q-6 -12 -12 -16 M53 32 q6 -12 12 -16" fill="none" stroke="${O}" stroke-width="3.5" stroke-linecap="round"/><circle cx="35" cy="15" r="3" fill="${O}"/><circle cx="65" cy="15" r="3" fill="${O}"/><circle cx="30" cy="32" r="5" fill="#fff" opacity=".7"/><circle cx="70" cy="32" r="5" fill="#fff" opacity=".7"/>`;

/** Cada figura e o seu desenho (as casas do tabuleiro já existem; aqui só juntamos). */
const ART: Record<Motif, () => string> = {
  morango: () => strawberry,
  sorvete: () => squareArtFor('sorveteria'),
  bolo: () => squareArtFor('confeitaria'),
  flor: () => squareArtFor('floricultura'),
  borboleta: () => borboleta,
  peixe: () => squareArtFor('aquario'),
  pizza: () => squareArtFor('pizzaria'),
  pipoca: () => squareArtFor('pipoqueiro'),
  cachorro: () => squareArtFor('petshop'),
  ursinho: () => squareArtFor('brinquedos'),
  estrela: () => star,
  moeda: () => coin,
  maca: () => apple,
  biscoito: () => cookie,
  bola: () => ball,
  foguete: () => rocket,
  carrossel: () => squareArtFor('carrossel'),
  circo: () => squareArtFor('circo'),
  pao: () => squareArtFor('padaria'),
  presente: () => squareArtFor('gift'),
};

/** Nome de cada figura (para leitores de tela, só para adultos). */
const NAME: Record<Motif, string> = {
  morango: 'Morango',
  sorvete: 'Sorvete',
  bolo: 'Bolo',
  flor: 'Flores',
  borboleta: 'Borboleta',
  peixe: 'Peixinho',
  pizza: 'Pizza',
  pipoca: 'Pipoca',
  cachorro: 'Cachorrinho',
  ursinho: 'Ursinho',
  estrela: 'Estrela',
  moeda: 'Moedinha',
  maca: 'Maçã',
  biscoito: 'Biscoito',
  bola: 'Bola',
  foguete: 'Foguete',
  carrossel: 'Carrossel',
  circo: 'Circo',
  pao: 'Pãozinho',
  presente: 'Presente',
};

/** O SVG escondido com os símbolos (tamanho zero: a regra geral "svg { width: 100% }" cobriria a tela). */
function sprite(): SVGElement {
  const found = document.getElementById('mv-sprite');
  if (found) return found as unknown as SVGElement;
  const host = document.createElement('div');
  host.innerHTML = '<svg id="mv-sprite" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none"></svg>';
  const el = host.firstElementChild as unknown as SVGElement;
  document.body.append(el);
  return el;
}

/** Garante o símbolo da figura e devolve o `<use>` dele. */
function motifUse(motif: Motif): string {
  const id = `mv-${motif}`;
  const svg = sprite();
  if (!svg.querySelector(`#${id}`)) svg.insertAdjacentHTML('beforeend', `<symbol id="${id}" viewBox="0 0 100 100">${(ART[motif] ?? ART.estrela)()}</symbol>`);
  return `<use href="#${id}" width="100" height="100"/>`;
}

/** Tira os símbolos da tela quando a partida acaba. */
export function clearSprite(): void {
  document.getElementById('mv-sprite')?.remove();
}

/** Frente da carta: moldura branca, miolo na cor da carta e a figura grande no meio. */
export function cardFace(face: Face): string {
  const c = colorById(face.colorId);
  // Branco sobre branco some: o miolo da carta ganha um creme bem clarinho.
  const bg = c.light === '#FFFFFF' ? '#F6F1E6' : c.light;
  const frame = `<rect x="3" y="3" width="94" height="94" rx="13" fill="#fff" stroke="${O}" stroke-width="4"/><rect x="9.5" y="9.5" width="81" height="81" rx="8" fill="${bg}" stroke="${c.main}" stroke-width="3.5"/>`;
  return `${frame}<g transform="translate(16 16) scale(.68)">${motifUse(face.motif)}</g>`;
}

/** Costas da carta: todas iguais, com a florzinha da vila. */
export function cardBack(): string {
  const petals = [0, 60, 120, 180, 240, 300]
    .map((a) => `<ellipse cx="50" cy="29" rx="8.5" ry="13" fill="#EEE6FB" transform="rotate(${a} 50 50)"/>`)
    .join('');
  return `<rect x="3" y="3" width="94" height="94" rx="13" fill="#9B7FD6" stroke="${O}" stroke-width="4"/><rect x="10" y="10" width="80" height="80" rx="8" fill="#B49AE6" stroke="#EEE6FB" stroke-width="3"/>${petals}<circle cx="50" cy="50" r="9" fill="#FFD23F" stroke="${O}" stroke-width="3"/>`;
}

export function cardSvg(inner: string): string {
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
}

/** Nome da carta para leitores de tela (adultos). */
export function faceLabel(face: Face | null): string {
  return face ? NAME[face.motif] ?? 'Carta' : 'Carta virada para baixo';
}

/** Desenho do ponto da Memória (um par de cartinhas), para o pódio e o histórico. */
export const pairIcon = `<rect x="10" y="22" width="36" height="56" rx="7" fill="#fff" stroke="${O}" stroke-width="5" transform="rotate(-8 28 50)"/><rect x="54" y="22" width="36" height="56" rx="7" fill="#fff" stroke="${O}" stroke-width="5" transform="rotate(8 72 50)"/><circle cx="27" cy="50" r="9" fill="#9B5DE5" stroke="${O}" stroke-width="4"/><circle cx="71" cy="50" r="9" fill="#9B5DE5" stroke="${O}" stroke-width="4"/>`;
