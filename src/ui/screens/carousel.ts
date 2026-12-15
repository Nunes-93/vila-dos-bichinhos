// Carrossel de cartões: arrasta com o dedo, ou toca nas setas dos lados. As bolinhas embaixo
// mostram quantos cartões existem e em qual a criança está (tocar numa bolinha vai até ela).
// Usado na tela inicial e nas perguntas "Qual jogo?" — a coleção vai crescendo.

import { arrowLeft, arrowRight } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { button, h, svg } from '../dom';

export interface Carousel {
  el: HTMLElement;
  /** Deixa um cartão à vista (ex.: o jogo já escolhido), sem animação. */
  show(index: number): void;
  destroy(): void;
}

export function carousel(cards: HTMLElement[], cls = ''): Carousel {
  const track = h('div', { class: 'carousel-track' }, ...cards);
  const dots = h('div', { class: 'carousel-dots' });
  const prev = button(svg(arrowLeft), () => page(-1), 'icon-btn carousel-arrow', 'Ver os anteriores');
  const next = button(svg(arrowRight), () => page(1), 'icon-btn carousel-arrow', 'Ver mais');
  const el = h('div', { class: `carousel ${cls}` }, h('div', { class: 'carousel-row' }, prev, track, next), dots);

  /** Vai um "punhado de cartões" para o lado (o tanto que cabe na tela). */
  function page(dir: 1 | -1): void {
    sfx.tap();
    const step = cards[0] ? cards[0].offsetWidth + gap() : track.clientWidth;
    const fit = Math.max(1, Math.floor(track.clientWidth / step));
    track.scrollBy({ left: dir * step * fit, behavior: 'smooth' });
  }

  const gap = () => parseFloat(getComputedStyle(track).columnGap || '0') || 0;

  /** Qual cartão está mais no meio da janelinha. */
  function current(): number {
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0;
    let dist = Infinity;
    cards.forEach((c, i) => {
      const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    return best;
  }

  function sync(): void {
    const room = track.scrollWidth - track.clientWidth;
    const slides = room > 2; // cabe tudo: nem seta, nem bolinha
    el.classList.toggle('still', !slides);
    prev.classList.toggle('hidden', !slides || track.scrollLeft <= 2);
    next.classList.toggle('hidden', !slides || track.scrollLeft >= room - 2);
    const at = current();
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === at));
  }

  dots.replaceChildren(
    ...cards.map((_, i) =>
      button('', () => {
        const c = cards[i];
        track.scrollTo({ left: c.offsetLeft - (track.clientWidth - c.offsetWidth) / 2, behavior: 'smooth' });
      }, 'carousel-dot', `Ir para o ${i + 1}º`),
    ),
  );

  track.addEventListener('scroll', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(sync);
  });
  let raf = 0;
  const ro = new ResizeObserver(() => sync());
  ro.observe(track);
  sync();

  return {
    el,
    show(index: number): void {
      const c = cards[index];
      if (!c) return;
      track.scrollLeft = c.offsetLeft - (track.clientWidth - c.offsetWidth) / 2;
      sync();
    },
    destroy(): void {
      cancelAnimationFrame(raf);
      ro.disconnect();
    },
  };
}
