// Mini-helpers de DOM (sem framework).

type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, unknown>;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') el.className = String(value);
    else if (key === 'html') el.innerHTML = String(value);
    else if (key === 'style' && typeof value === 'object') Object.assign(el.style, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
    } else el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/**
 * Texto grande de contorno: a letra branca por cima de uma cópia marrom engrossada.
 *
 * O contorno é uma CÓPIA do texto (o `::after` do CSS repete este `data-text`), e não um
 * `-webkit-text-stroke` no próprio texto. É que o `paint-order`, que manda desenhar o contorno
 * ATRÁS do preenchimento, é ignorado pelo WebView antigo de alguns aparelhos: lá o contorno ia
 * por cima e comia a letra por dentro, e o título saía borrado de marrom.
 */
export function contornado<T extends HTMLElement>(el: T, texto: string): T {
  el.textContent = texto;
  el.dataset.text = texto;
  return el;
}

/** Envolve o conteúdo interno de uma arte (viewBox 0 0 100 100) num <svg>. */
export function svg(inner: string, cls = ''): string {
  // Personagens piscam cada um no seu tempo.
  const style = cls.includes('character') ? ` style="--bd:${(Math.random() * 4).toFixed(2)}s"` : '';
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" class="${cls}"${style} aria-hidden="true">${inner}</svg>`;
}

export function art(inner: string, cls = ''): HTMLElement {
  return h('div', { class: `art ${cls}`, html: svg(inner) });
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Botão grande: dispara no toque/clique, com som e proteção contra toque duplo. */
export function button(
  content: Node | string,
  onTap: () => void,
  cls = '',
  label = '',
  guardMs = 400,
): HTMLButtonElement {
  const b = h('button', { class: `btn ${cls}`, type: 'button', 'aria-label': label || undefined });
  if (typeof content === 'string') b.innerHTML = content;
  else b.append(content);
  let last = 0;
  b.addEventListener('click', () => {
    const now = Date.now();
    if (now - last < guardMs) return;
    last = now;
    onTap();
  });
  return b;
}

/** Segurar pressionado por `ms` (proteção contra toque acidental de criança). */
export function onHold(el: HTMLElement, ms: number, cb: () => void): void {
  let timer = 0;
  const cancel = () => {
    clearTimeout(timer);
    el.classList.remove('holding');
  };
  el.style.setProperty('--hold-ms', `${ms}ms`);
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.classList.add('holding');
    timer = window.setTimeout(() => {
      el.classList.remove('holding');
      cb();
    }, ms);
  });
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointerleave', cancel);
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function center(el: Element): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** 1rem em pixels (o layout inteiro é medido em rem; 100rem = altura do palco). */
export function remPx(): number {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 8;
}
