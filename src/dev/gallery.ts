// Página de desenvolvimento: mostra toda a arte de src/art lado a lado.
// Abra http://localhost:5173/gallery.html (?set=places para filtrar, ?size=200).
const modules = import.meta.glob('../art/*.ts', { eager: true }) as Record<string, Record<string, unknown>>;
const params = new URLSearchParams(location.search);
const only = params.get('set');
const size = params.get('size');
const root = document.getElementById('root')!;
if (size) document.body.style.setProperty('--s', `${size}px`);

for (const [path, mod] of Object.entries(modules)) {
  const file = path.split('/').pop()!.replace('.ts', '');
  if (only && file !== only) continue;
  for (const [exportName, value] of Object.entries(mod)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => typeof v === 'string');
    if (!entries.length) continue;
    const h = document.createElement('h2');
    h.textContent = `${file}.${exportName} (${entries.length})`;
    root.append(h);
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const [key, inner] of entries) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.innerHTML = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${inner}</svg><div>${key}</div>`;
      grid.append(tile);
    }
    root.append(grid);
    // versão pequena, para checar legibilidade no tamanho real do tabuleiro
    const small = grid.cloneNode(true) as HTMLElement;
    small.classList.add('small');
    root.append(small);
  }
}
