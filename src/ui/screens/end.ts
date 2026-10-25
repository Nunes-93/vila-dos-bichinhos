// Fim de jogo: cada jogador vira uma torre de moedinhas (moedas + valor dos lugares).
// O vencedor ganha coroa; todo mundo ganha estrelinha.

import { placesValue, scores, winners } from '../../engine/engine';
import type { GameState, Rules } from '../../engine/types';
import { look } from '../look';
import { coinSide, crown, home, play, star } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { speak } from '../../audio/speech';
import { button, h, svg, wait } from '../dom';
import { celebrate, confetti, wave } from '../game/fx';
import { say } from '../phrases';

export function endScreen(state: GameState, rules: Rules, onAgain: (() => void) | null, onHome: () => void): HTMLElement {
  const sc = scores(state, rules);
  const win = winners(state, rules);
  const max = Math.max(1, ...sc);
  const coinStep = Math.min(2.2, 38 / max); // rem por moedinha na torre

  const towers = h('div', { class: 'towers' });
  const stacks: HTMLElement[] = [];
  const labels: HTMLElement[] = [];
  state.players.forEach((p, i) => {
    const ch = look(p);
    const stack = h('div', { class: 'stack' });
    const label = h('div', { class: 'tower-score' }, '0');
    const isWinner = win.includes(i);
    const col = h(
      'div',
      { class: `tower${isWinner ? ' winner' : ''}` },
      label,
      // O bichinho fica em cima da própria torre: quem tem mais moedinhas sobe mais alto.
      h(
        'div',
        { class: 'tower-hero' },
        isWinner ? h('div', { class: 'crown', html: svg(crown) }) : null,
        h('div', { class: 'tower-avatar', html: svg(ch.art, 'character') }),
        h('div', { class: 'star-badge', html: svg(star) }),
      ),
      stack,
      h('div', { class: 'tower-detail' }, `${p.coins} moedas + ${placesValue(state, rules, p.id)} em lugares`),
    );
    col.style.setProperty('--pc', ch.color);
    stacks.push(stack);
    labels.push(label);
    towers.append(col);
  });

  const root = h(
    'div',
    { class: 'screen end-screen' },
    towers,
    h(
      'div',
      { class: 'end-actions' },
      button(svg(home), onHome, 'icon-btn home-btn big', 'Início'),
      onAgain ? button(h('div', { class: 'btn-stack' }, h('div', { html: svg(play) }), h('span', {}, 'Jogar de novo')), onAgain, 'big-btn again-btn', 'Jogar de novo') : null,
    ),
  );

  // Torres crescem moedinha por moedinha, todas juntas.
  void (async () => {
    await wait(400);
    const delay = Math.max(40, Math.min(160, 2600 / max));
    for (let n = 1; n <= max; n++) {
      let grew = false;
      sc.forEach((v, i) => {
        if (n > v) return;
        const c = h('div', { class: 'stack-coin', html: svg(coinSide) });
        c.style.bottom = `${(n - 1) * coinStep}rem`;
        stacks[i].append(c);
        stacks[i].style.height = `${n * coinStep + 3}rem`;
        labels[i].textContent = String(n);
        grew = true;
      });
      if (grew && n % 2 === 1) sfx.coin();
      await wait(delay);
    }
    root.classList.add('revealed');
    towers.querySelectorAll<HTMLElement>('.tower').forEach((col, i) => {
      const avatarEl = col.querySelector('.tower-avatar');
      if (win.includes(i)) celebrate(avatarEl, state.players[i].characterId, 0);
      else wave(avatarEl);
    });
    sfx.fanfare();
    confetti(110, 3200);
    await speak(say.winner(win.map((i) => state.players[i])), { interrupt: true });
    await speak(say.everyoneStar);
  })();

  return root;
}
