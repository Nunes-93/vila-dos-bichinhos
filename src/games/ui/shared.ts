// Peças de tela dos jogos novos: pódio de fim de partida e menu do adulto (engrenagem).

import { check, cross, crown, gear, home, play } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { button, h, svg, wait } from '../../ui/dom';
import { celebrate, confetti } from '../../ui/game/fx';
import { look } from '../../ui/look';
import type { RoomClient } from '../../net/client';
import type { MiniView } from '../registry';

/** O que o app passa para a tela de um jogo novo. */
export interface MiniHooks {
  client: RoomClient;
  /** Saiu pela engrenagem (sozinho: a partida acaba; em rede: perde a vaga). */
  onExit: () => void;
  /** A linha embaixo dos botões, dizendo o que a casinha faz neste aparelho. */
  exitNote: () => string;
  /** A partida acabou (depois da festa da última rodada). */
  onOver: (view: MiniView) => void;
}

export interface PodiumPlayer {
  id: string;
  name: string;
  characterId: string;
  colorId: string;
  bot?: boolean;
  score: number;
}

/**
 * Fim da partida: um degrau por jogador (mais alto quem fez mais pontos), coroa para quem
 * venceu e dança do bichinho. `scoreIcon` é o desenho do ponto (coroa, estrela, par de cartas).
 */
export function podiumScreen(players: PodiumPlayer[], winners: string[], scoreIcon: string, onAgain: (() => void) | null, onHome: () => void): HTMLElement {
  const max = Math.max(1, ...players.map((p) => p.score));
  const order = [...players].sort((a, b) => b.score - a.score);
  const steps = h('div', { class: 'podium' });
  const avatars: { el: HTMLElement; p: PodiumPlayer }[] = [];
  for (const p of order) {
    const lk = look(p);
    const win = winners.includes(p.id);
    const avatar = h('div', { class: 'podium-avatar', html: svg(lk.art, 'character') });
    const step = h(
      'div',
      { class: `podium-col${win ? ' winner' : ''}` },
      win ? h('div', { class: 'podium-crown', html: svg(crown) }) : null,
      avatar,
      h('div', { class: 'podium-step' }, h('div', { class: 'podium-score' }, h('div', { class: 'podium-icon', html: svg(scoreIcon) }), h('span', {}, String(p.score)))),
      h('div', { class: 'podium-name' }, p.bot ? '' : p.name || lk.name),
    );
    step.style.setProperty('--pc', lk.color);
    step.style.setProperty('--h', `${12 + (p.score / max) * 24}rem`);
    steps.append(step);
    avatars.push({ el: avatar, p });
  }
  const nav = h(
    'div',
    { class: 'wizard-nav' },
    button(h('div', { class: 'btn-stack' }, h('div', { class: 'nav-icon', html: svg(home) }), h('span', {}, 'Início')), () => {
      sfx.tap();
      onHome();
    }, 'big-btn nav-btn back-btn', 'Início'),
    onAgain
      ? button(h('div', { class: 'btn-stack' }, h('span', {}, 'Jogar de novo'), h('div', { class: 'nav-icon', html: svg(play) })), () => {
          sfx.tap();
          onAgain();
        }, 'big-btn nav-btn next-btn start', 'Jogar de novo')
      : h('div', {}),
  );
  const root = h('div', { class: 'screen end-screen podium-screen' }, steps, nav);
  void (async () => {
    await wait(300);
    sfx.fanfare();
    confetti(80, 2800);
    for (const a of avatars) if (winners.includes(a.p.id)) celebrate(a.el, a.p.characterId, 0);
  })();
  return root;
}

/**
 * Engrenagem do canto: um toque abre uma janelinha com duas escolhas e nada mais —
 * voltar para o jogo ou sair para a tela inicial.
 */
export function adultMenu(host: HTMLElement, opts: { onExit: () => void; exitNote: () => string }): HTMLElement {
  const btn = h('button', { class: 'btn corner-btn menu-btn', type: 'button', 'aria-label': 'Menu', html: svg(gear) });
  btn.addEventListener('click', () => {
    sfx.tap();
    const ov = h(
      'div',
      { class: 'overlay menu-overlay' },
      h(
        'div',
        { class: 'modal menu-modal' },
        h('h2', {}, 'Menu'),
        h(
          'div',
          { class: 'choice-row' },
          button(svg(home), () => {
            sfx.tap();
            const ask = h(
              'div',
              { class: 'overlay' },
              h(
                'div',
                { class: 'modal confirm-modal' },
                h('div', { class: 'gate-text big' }, 'Sair do jogo?'),
                h('div', { class: 'caption' }, opts.exitNote()),
                h(
                  'div',
                  { class: 'choice-row' },
                  button(svg(cross), () => ask.remove(), 'icon-btn no-btn', 'Não'),
                  button(svg(check), () => {
                    ask.remove();
                    ov.remove();
                    opts.onExit();
                  }, 'icon-btn ok-btn', 'Sim'),
                ),
              ),
            );
            host.append(ask);
          }, 'icon-btn home-btn', 'Sair do jogo'),
          button(svg(play), () => ov.remove(), 'icon-btn ok-btn', 'Continuar jogando'),
        ),
        h('div', { class: 'caption' }, opts.exitNote()),
      ),
    );
    host.append(ov);
  });
  return btn;
}
