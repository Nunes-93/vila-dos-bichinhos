// Peças das perguntas de regra (um cartão por opção e o "menos/mais"), usadas no passo a passo
// da partida (setup) e na sala de espera, quando o primeiro da lista toca num botão de regra.

import { minus, plus } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { button, h, svg } from '../dom';

/** Cartão de opção (ícone + nome + explicação). `main` põe a estrelinha de sugestão. */
export function optionCard(o: { icon: string; label: string; desc?: string; on: boolean; cls?: string; pick: () => void }): HTMLElement {
  return button(
    h('div', { class: 'choice-inner' }, h('div', { class: 'choice-icon', html: svg(o.icon) }), h('div', { class: 'choice-label' }, o.label), h('div', { class: 'choice-desc' }, o.desc ?? '')),
    () => {
      sfx.tap();
      o.pick();
    },
    `choice ${o.cls ?? ''}${o.on ? ' on' : ''}`,
    o.label,
  );
}

/** Menos / valor / mais (voltas, minutos, aluguel). */
export function stepperRow(o: { value: string; minus: () => void; plus: () => void }): HTMLElement {
  const btn = (icon: string, fn: () => void, label: string) =>
    button(svg(icon), () => {
      sfx.tap();
      fn();
    }, 'icon-btn step-btn', label);
  return h('div', { class: 'stepper' }, btn(minus, o.minus, 'Menos'), h('div', { class: 'step-value' }, o.value), btn(plus, o.plus, 'Mais'));
}
