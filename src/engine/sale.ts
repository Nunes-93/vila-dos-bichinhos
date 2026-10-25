// Venda de lugares para pagar uma dívida: só o necessário, e de preferência os mais baratos.

/**
 * Melhor venda para cobrir `need` moedinhas: a combinação de menor valor total que cobre a
 * dívida (empate: menos lugares). Ex.: falta 3 e tem lugares de 2, 2 e 4 -> vende 2 + 2? Não:
 * 4 cobre sozinho com menos lugares e o mesmo desperdício; já com 2 e 4 faltando 2 -> vende o de 2.
 */
export function bestSale(places: { square: number; cost: number }[], need: number): number[] {
  let best: { squares: number[]; value: number } | null = null;
  const n = places.length;
  for (let mask = 1; mask < 1 << n; mask++) {
    const pick = places.filter((_, i) => mask & (1 << i));
    const value = pick.reduce((sum, p) => sum + p.cost, 0);
    if (value < need) continue;
    if (!best || value < best.value || (value === best.value && pick.length < best.squares.length)) {
      best = { squares: pick.map((p) => p.square), value };
    }
  }
  return best?.squares ?? places.map((p) => p.square);
}

/**
 * Pode vender estes lugares? Tem que cobrir a dívida e não pode sobrar lugar: tirando o mais
 * caro escolhido, já não cobriria (é o que a tela deixa: só escolhe enquanto ainda falta).
 */
export function validSale(costs: number[], need: number): boolean {
  if (!costs.length) return false;
  const value = costs.reduce((sum, c) => sum + c, 0);
  return value >= need && value - Math.max(...costs) < need;
}
