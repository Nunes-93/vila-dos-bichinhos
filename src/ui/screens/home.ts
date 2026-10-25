// Tela inicial: novo jogo, continuar, histórico e jogar em rede (cadeado = área do adulto).

import { CHARACTERS } from '../../data/characters';
import { look } from '../look';
import { check, cross, crown, exitDoor, lock, play, plus, wifi } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { button, h, svg } from '../dom';
import { holdToOpen } from './adult-gate';

export interface HomeOptions {
  canResume: boolean;
  onNew: () => void;
  onResume: () => void;
  onHistory: () => void;
  onAdult: () => void;
  onNetwork: () => void;
  netRoom?: { name: string; onBack: () => void };
  /** Fechar o app (só no aparelho; no navegador não aparece). */
  onExit?: () => void;
}

export function homeScreen(opts: HomeOptions): HTMLElement {
  // Área do adulto: segurar o cadeado por 3 segundos.
  const lockBtn = h('button', { class: 'btn corner-lock', type: 'button', 'aria-label': 'Área do adulto (segure)', html: svg(lock) });
  holdToOpen(lockBtn, opts.onAdult);

  const parade = h('div', { class: 'parade' });
  CHARACTERS.forEach((c, i) => {
    const a = h('div', { class: 'parade-item', html: svg(look({ characterId: c.id }).art, 'character') });
    a.style.animationDelay = `${i * 0.15}s`;
    parade.append(a);
  });

  // Todos os botões do mesmo tamanho: Novo jogo, Continuar e Histórico no centro; Rede embaixo, no canto.
  const item = (icon: string, label: string, fn: () => void, cls: string, aria = label) =>
    button(h('div', { class: 'btn-stack' }, h('div', { html: svg(icon) }), h('span', {}, label)), () => {
      sfx.tap();
      fn();
    }, `big-btn home-btn-item ${cls}`, aria);
  const actions = h(
    'div',
    { class: 'home-actions' },
    item(plus, 'Novo jogo', opts.onNew, 'play-btn'),
    opts.canResume ? item(play, 'Continuar', opts.onResume, 'resume-btn', 'Continuar a partida') : null,
    item(crown, 'Histórico', opts.onHistory, 'history-btn'),
  );
  const net = opts.netRoom
    ? item(wifi, 'Voltar para a sala', opts.netRoom.onBack, 'net-btn back-room', `Voltar para a sala ${opts.netRoom.name}`)
    : item(wifi, 'Jogar em rede', opts.onNetwork, 'net-btn');

  return h(
    'div',
    { class: 'screen home-screen' },
    h('div', { class: 'sky' }, h('div', { class: 'sun' }), h('div', { class: 'cloud c1' }), h('div', { class: 'cloud c2' })),
    h('h1', { class: 'title' }, 'Vila das Moedinhas'),
    parade,
    actions,
    net,
    opts.netRoom
      ? button('Outra sala', () => {
          sfx.tap();
          opts.onNetwork();
        }, 'small-btn ghost other-room', 'Outra sala')
      : null,
    lockBtn,
    opts.onExit ? exitButton(opts.onExit) : null,
  );
}

/** Sair do jogo: pergunta antes (para a criança não fechar sem querer). */
function exitButton(onExit: () => void): HTMLElement {
  const btn = button(svg(exitDoor), () => {
    sfx.tap();
    const ask = h(
      'div',
      { class: 'overlay' },
      h(
        'div',
        { class: 'modal confirm-modal' },
        h('div', { class: 'exit-big', html: svg(exitDoor) }),
        h('div', { class: 'gate-text big' }, 'Sair do jogo?'),
        h(
          'div',
          { class: 'choice-row' },
          button(svg(cross), () => {
            sfx.tap();
            ask.remove();
          }, 'icon-btn no-btn', 'Não'),
          button(svg(check), () => {
            sfx.tap();
            onExit();
          }, 'icon-btn ok-btn', 'Sim, sair'),
        ),
      ),
    );
    btn.closest('.screen')?.append(ask);
  }, 'icon-btn exit-btn', 'Sair do jogo');
  return btn;
}
