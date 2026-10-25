// Porta da área do adulto: segurar o cadeado (ou a engrenagem, na partida) por 3 segundos.
// Um anel verde mostra o tempo; um toque rápido só mostra a dica "Segure por 3 segundos".

import { sfx } from '../../audio/sound';
import { h, onHold } from '../dom';

const HOLD_MS = 3000;

export function holdToOpen(el: HTMLElement, onOpen: () => void): void {
  el.classList.add('hold-target');
  let downAt = 0;
  let opened = false;
  el.addEventListener('pointerdown', () => {
    downAt = Date.now();
    opened = false;
  });
  el.addEventListener('pointerup', () => {
    if (!opened && Date.now() - downAt < HOLD_MS) hint(el);
  });
  onHold(el, HOLD_MS, () => {
    opened = true;
    sfx.good();
    onOpen();
  });
}

function hint(el: HTMLElement): void {
  el.querySelector('.hold-hint')?.remove();
  const tip = h('div', { class: 'hold-hint' }, 'Adulto: segure por 3 segundos');
  el.append(tip);
  el.classList.add('hinting');
  window.setTimeout(() => {
    tip.remove();
    el.classList.remove('hinting');
  }, 2200);
}
