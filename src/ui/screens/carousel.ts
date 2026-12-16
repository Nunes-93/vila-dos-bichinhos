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
  const row = h('div', { class: 'carousel-row' }, prev, track, next);
  const el = h('div', { class: `carousel ${cls}` }, row, dots);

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
  /** Ainda não se posicionou nenhuma vez: a fileira abre no primeiro cartão da lista. */
  let primeira = true;
  /** Alguém já mexeu na fileira (seta, bolinha ou dedo): daí em diante ela não se mexe sozinha. */
  let mexeu = false;
  /** Cartão em que a fileira abriu, para ela voltar se a página se remexer sozinha. */
  let abertura: number | null = null;
  /** Quando a fileira nasceu: passado o susto do começo, ela para de se corrigir. */
  const nasceu = performance.now();
  let anim = 0;
  let raf = 0;

  const gap = () => parseFloat(getComputedStyle(track).columnGap || '0') || 0;
  const gapDaFila = () => parseFloat(getComputedStyle(row).columnGap || '0') || 0;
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

  /**
   * Vai um "punhado de cartões" para o lado: exatamente os que estão à vista, para não repetir
   * nem pular nenhum. Cabem `n` cartões quando `n*largura + (n-1)*vão` não passa da janelinha —
   * por isso o vão entra na conta uma vez; dividindo direto pelo passo sobrava um vão e a
   * conta dava um cartão a menos do que realmente aparece.
   */
  function page(dir: 1 | -1): void {
    sfx.tap();
    mexeu = true;
    abertura = null;
    const step = passo();
    const fit = Math.max(1, Math.floor((track.clientWidth + gap()) / step));
    const to = track.scrollLeft + dir * step * fit;
    if (loop) return glide(to);
    track.scrollBy({ left: dir * step * fit, behavior: 'smooth' });
  }

  /**
   * Em qual cartão a janelinha começa (já contado como cartão de verdade). É o do COMEÇO, e não
   * o do meio, para a fileira ser lida da esquerda para a direita como a lista dos jogos: o
   * primeiro jogo primeiro. A bolinha acesa é esta, e a seta anda uma janelinha inteira.
   */
  function current(): number {
    const ini = track.scrollLeft;
    const todos = [...antes, ...cards, ...depois];
    let best = 0;
    let dist = Infinity;
    todos.forEach((c, i) => {
      const d = Math.abs(pos(c) - ini);
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    return best % cards.length;
  }

  /**
   * Com giro, a janelinha fica do tamanho de um número INTEIRO de cartões. Sobrando mais que um
   * vão, a borda do cartão seguinte espia na beirada e vira um risquinho solto na tela; e
   * sobrando menos, o último sai cortado. Sem giro não aperta nada: os cartões cabem todos e
   * ficam no meio da tela, que é como a tela inicial fica enquanto a coleção for pequena.
   */
  function janelaInteira(): void {
    if (!loop) {
      track.style.maxWidth = '';
      return;
    }
    const step = passo();
    // O espaço da janelinha sem contar as setas — não serve medir a janelinha de agora, que
    // já pode estar apertada por esta mesma conta.
    const livre = row.clientWidth - prev.offsetWidth - next.offsetWidth - 2 * gapDaFila();
    const g = gap();
    const n = Math.max(1, Math.floor((livre + g) / step));
    // n cartões e n-1 vãos = n passos menos um vão. O fiapo de 1px é contra arredondamento.
    track.style.maxWidth = `${(n * step - g + 1).toFixed(2)}px`;
  }

  function sync(): void {
    const w = volta();
    // Cabe tudo? A conta é contra a largura INTEIRA do carrossel, e não contra a janelinha de
    // agora: sem giro as setas somem e a janelinha fica com a largura toda. Medindo a
    // janelinha, o carrossel ficava preso no estado em que tivesse entrado primeiro.
    const cabe = w <= el.clientWidth + 2;
    const antesLoop = loop;
    loop = !cabe && cards.length > 1;
    track.classList.toggle('no-loop', !loop);
    el.classList.toggle('still', cabe);
    janelaInteira();
    // As cópias entraram ou saíram agora: reencosta no mesmo cartão para não pular de posição.
    // Na primeira vez não há posição anterior nenhuma, então abre no primeiro cartão da lista.
    if (loop !== antesLoop && loop && alvo === null) {
      abreEm(primeira ? 0 : current());
      primeira = false;
    }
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
      primeira = false;
      abreEm(i);
    }
    // A página ainda está se ajeitando e a rolagem escorregou do cartão de abertura: volta.
    // Só nos primeiros segundos, e só enquanto ninguém tiver tocado na fileira.
    if (abertura !== null && !mexeu && !deslizando && current() !== abertura) {
      if (performance.now() - nasceu < 4000) encosta(abertura, false);
      else abertura = null;
    }
    const at = current();
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === at));
  }

  /**
   * Abre a fileira num cartão e fica de olho nele por uns segundos. Numa tela que acabou de
   * nascer a página ainda se remexe sozinha (a letra termina de carregar, a fileira cresce) e a
   * rolagem escorrega — no WebView do aparelho ela escorregava sempre, e o carrossel abria no
   * segundo jogo em vez do primeiro. Quem toca manda: ao primeiro toque isto desliga.
   */
  function abreEm(index: number): void {
    abertura = index;
    encosta(index, false);
  }

  /** Encosta um cartão no começo da janelinha: ele e os seguintes, na ordem da lista. */
  function encosta(index: number, suave: boolean): void {
    const c = cards[index];
    if (!c) return;
    const to = pos(c);
    if (suave && loop) return glide(to);
    if (suave) return track.scrollTo({ left: to, behavior: 'smooth' });
    track.scrollLeft = to;
  }

  dots.replaceChildren(
    ...cards.map((_, i) =>
      button(
        '',
        () => {
          mexeu = true;
          abertura = null;
          encosta(i, true);
        },
        'carousel-dot',
        `Ir para o ${i + 1}º`,
      ),
    ),
  );
  // Arrastou com o dedo: a fileira é dele agora, e não volta sozinha para onde abriu.
  track.addEventListener('pointerdown', () => {
    mexeu = true;
    abertura = null;
  });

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
      mexeu = false;
      encosta(index, false);
      sync();
    },
    destroy(): void {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(anim);
      ro.disconnect();
    },
  };
}
