// Tela inicial: um cartão por jogo da coleção, continuar, histórico e jogar em rede
// (cadeado = área do adulto; porta = sair do jogo).

import { GAMES, type GameId } from '../../games/catalog';
import { check, cross, crown, exitDoor, hourglass, lock, play, wifi } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { button, h, svg } from '../dom';
import { holdToOpen } from './adult-gate';

export interface HomeOptions {
  canResume: boolean;
  /** Tocou no cartão de um jogo: começa a configurar a partida contra o computador. */
  onGame: (id: GameId) => void;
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

  // Um cartão grande por jogo. Os que ainda não estão prontos aparecem como "em breve".
  const cards = h(
    'div',
    { class: 'game-cards' },
    ...GAMES.map((g) => {
      const card = button(
        h('div', { class: 'game-card-inner' }, h('div', { class: 'game-card-art', html: svg(g.art()) }), h('div', { class: 'game-card-name' }, g.name)),
        () => {
          sfx.tap();
          if (g.ready) return opts.onGame(g.id);
          card.classList.remove('nudge');
          void card.offsetWidth;
          card.classList.add('nudge');
        },
        `game-card${g.ready ? '' : ' soon'}`,
        g.ready ? g.name : `${g.name} (em breve)`,
      );
      card.style.setProperty('--gc', g.color);
      if (!g.ready) card.append(h('div', { class: 'soon-badge', html: svg(hourglass) }, h('span', {}, 'em breve')));
      return card;
    }),
  );

  // Embaixo: continuar a partida salva do tabuleiro e o histórico; rede no canto, como antes.
  const item = (icon: string, label: string, fn: () => void, cls: string, aria = label) =>
    button(h('div', { class: 'btn-stack' }, h('div', { html: svg(icon) }), h('span', {}, label)), () => {
      sfx.tap();
      fn();
    }, `big-btn home-btn-item ${cls}`, aria);
  const actions = h(
    'div',
    { class: 'home-actions' },
    opts.canResume ? item(play, 'Continuar', opts.onResume, 'resume-btn', 'Continuar a partida') : null,
    item(crown, 'Histórico', opts.onHistory, 'history-btn'),
  );
  const net = opts.netRoom
    ? item(wifi, 'Voltar para a sala', opts.netRoom.onBack, 'net-btn back-room', `Voltar para a sala ${opts.netRoom.name}`)
    : item(wifi, 'Jogar em rede', opts.onNetwork, 'net-btn');

  return h(
    'div',
    { class: 'screen home-screen hub' },
    h('div', { class: 'sky' }, h('div', { class: 'sun' }), h('div', { class: 'cloud c1' }), h('div', { class: 'cloud c2' })),
    h('h1', { class: 'title' }, 'Vila das Moedinhas'),
    cards,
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
