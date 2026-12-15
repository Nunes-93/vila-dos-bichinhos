// Carrossel de cartões: arrasta com o dedo, ou toca nas setas dos lados. As bolinhas embaixo
// mostram quantos cartões existem e em qual a criança está (tocar numa bolinha vai até ela).
// Usado na tela inicial e nas perguntas "Qual jogo?" — a coleção vai crescendo.
//
// O giro é SEM FIM: passando do último volta no primeiro e vice-versa. Para isso a fileira leva
// três cópias dos cartões (uma antes, a de verdade, uma depois) e, quando a rolagem entra numa
// cópia, ela salta uma volta inteira para a de verdade — como o desenho se repete, não dá para
// ver o salto. Quando todos os cartões cabem na tela não há giro nenhum: nem setas, nem cópias.

import { arrowLeft, arrowRight } from '../../art/icons';
import { sfx } from '../../audio/sound';
import { button, h, svg } from '../dom';

export interface Carousel {
  el: HTMLElement;
  /** Deixa um cartão à vista (ex.: o jogo já escolhido), sem animação. */
  show(index: number): void;
  destroy(): void;
}

const GLIDE_MS = 340;

export function carousel(cards: HTMLElement[], cls = ''): Carousel {
  /** Uma cópia só para o giro: não recebe toque nem leitor de tela, repassa o clique ao original. */
  const copia = (c: HTMLElement, i: number): HTMLElement => {
    const cl = c.cloneNode(true) as HTMLElement;
    cl.classList.add('carousel-clone');
    cl.setAttribute('aria-hidden', 'true');
    cl.setAttribute('tabindex', '-1');
    cl.addEventListener('click', () => cards[i].click());
    return cl;
  };
  const antes = cards.map(copia);
  const depois = cards.map(copia);
  const track = h('div', { class: 'carousel-track' }, ...antes, ...cards, ...depois);
  const dots = h('div', { class: 'carousel-dots' });
  const prev = button(svg(arrowLeft), () => page(-1), 'icon-btn carousel-arrow', 'Ver os anteriores');
  const next = button(svg(arrowRight), () => page(1), 'icon-btn carousel-arrow', 'Ver mais');
  const el = h('div', { class: `carousel ${cls}` }, h('div', { class: 'carousel-row' }, prev, track, next), dots);

  /** Tem cartão demais para caber: só aí vale a pena girar. */
  let loop = false;
  /** Enquanto a seta está deslizando, ninguém mexe na rolagem por baixo. */
  let deslizando = false;
  /**
   * Cartão que pediram para deixar à vista (ex.: o jogo já escolhido). Fica guardado até a
   * fileira ter tamanho de verdade: dentro de uma janelinha que acabou de abrir, a primeira
   * medida sai zerada e centralizar ali não pega.
   */
  let alvo: number | null = null;
  let anim = 0;
  let raf = 0;

  const gap = () => parseFloat(getComputedStyle(track).columnGap || '0') || 0;
  /** Onde o cartão está DENTRO da fileira (o `offsetLeft` conta a partir do carrossel inteiro). */
  const pos = (c: HTMLElement) => c.offsetLeft - track.offsetLeft;
  /** Largura de UMA volta (os cartões de verdade, do começo do primeiro ao fim do último). */
  const volta = (): number => {
    const a = cards[0];
    const z = cards[cards.length - 1];
    return a && z ? pos(z) + z.offsetWidth - pos(a) + gap() : 0;
  };
  const passo = () => (cards[0] ? cards[0].offsetWidth + gap() : track.clientWidth);

  /** Entrou numa cópia: salta uma volta inteira de volta para os cartões de verdade. */
  function normaliza(): void {
    if (!loop || deslizando) return;
    const w = volta();
    if (w <= 0) return;
    const d = track.scrollLeft - pos(cards[0]);
    if (d < -w / 2) track.scrollLeft += w;
    else if (d >= w / 2) track.scrollLeft -= w;
  }

  /** Desliza até uma posição (animação própria, para o salto do giro não atrapalhar). */
  function glide(to: number): void {
    cancelAnimationFrame(anim);
    const de = track.scrollLeft;
    const t0 = performance.now();
    deslizando = true;
    track.classList.add('gliding');
    const passoAnim = (agora: number) => {
      const k = Math.min(1, (agora - t0) / GLIDE_MS);
      const suave = 1 - (1 - k) ** 3;
      track.scrollLeft = de + (to - de) * suave;
      if (k < 1) anim = requestAnimationFrame(passoAnim);
      else {
        deslizando = false;
        track.classList.remove('gliding');
        normaliza();
        sync();
      }
    };
    anim = requestAnimationFrame(passoAnim);
  }

  /** Vai um "punhado de cartões" para o lado (o tanto que cabe na tela). */
  function page(dir: 1 | -1): void {
    sfx.tap();
    const step = passo();
    const fit = Math.max(1, Math.floor(track.clientWidth / step));
    const to = track.scrollLeft + dir * step * fit;
    if (loop) return glide(to);
    track.scrollBy({ left: dir * step * fit, behavior: 'smooth' });
  }

  /** Qual cartão está mais no meio da janelinha (já contado como cartão de verdade). */
  function current(): number {
    const mid = track.scrollLeft + track.clientWidth / 2;
    const todos = [...antes, ...cards, ...depois];
    let best = 0;
    let dist = Infinity;
    todos.forEach((c, i) => {
      const d = Math.abs(pos(c) + c.offsetWidth / 2 - mid);
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    return best % cards.length;
  }

  function sync(): void {
    const w = volta();
    const cabe = w <= track.clientWidth + 2;
    const antesLoop = loop;
    loop = !cabe && cards.length > 1;
    track.classList.toggle('no-loop', !loop);
    el.classList.toggle('still', cabe);
    // As cópias entraram ou saíram agora: recentraliza para não pular de posição.
    if (loop !== antesLoop && loop && alvo === null) centraliza(current(), false);
    // Girando sem fim dá para ir sempre para os dois lados.
    prev.classList.toggle('hidden', cabe);
    next.classList.toggle('hidden', cabe);
    if (!loop && !cabe) {
      const room = track.scrollWidth - track.clientWidth;
      prev.classList.toggle('hidden', track.scrollLeft <= 2);
      next.classList.toggle('hidden', track.scrollLeft >= room - 2);
    }
    // Primeira medida boa: agora sim dá para deixar à vista o cartão que pediram.
    if (alvo !== null && w > 0) {
      const i = alvo;
      alvo = null;
      centraliza(i, false);
    }
    const at = current();
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === at));
  }

  function centraliza(index: number, suave: boolean): void {
    const c = cards[index];
    if (!c) return;
    const to = pos(c) - (track.clientWidth - c.offsetWidth) / 2;
    if (suave && loop) return glide(to);
    if (suave) return track.scrollTo({ left: to, behavior: 'smooth' });
    track.scrollLeft = to;
  }

  dots.replaceChildren(...cards.map((_, i) => button('', () => centraliza(i, true), 'carousel-dot', `Ir para o ${i + 1}º`)));

  track.addEventListener('scroll', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      normaliza();
      sync();
    });
  });
  const ro = new ResizeObserver(() => sync());
  ro.observe(track);
  sync();

  return {
    el,
    show(index: number): void {
      alvo = index;
      centraliza(index, false);
      sync();
    },
    destroy(): void {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(anim);
      ro.disconnect();
    },
  };
}
