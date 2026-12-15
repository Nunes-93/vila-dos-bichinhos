// Quem começa a partida é sorteado (antes era sempre quem criou a sala).
// Para ninguém começar duas vezes seguidas, o sorteio só vale entre quem AINDA NÃO começou;
// quando todos já começaram, a lista zera — menos o último, que fica de fora da nova rodada.

export interface StarterPick {
  /** Índice de quem começa, na lista de jogadores que foi passada. */
  index: number;
  /** A lista de quem já começou, para guardar e mandar no próximo sorteio. */
  past: string[];
}

export function pickStarter(ids: string[], past: string[], random: () => number = Math.random): StarterPick {
  if (!ids.length) return { index: 0, past: [] };
  const last = past.at(-1);
  // Quem saiu da sala não conta mais na lista.
  let history = past.filter((id) => ids.includes(id));
  let pool = ids.filter((id) => !history.includes(id));
  if (!pool.length) {
    history = [];
    pool = ids.length > 1 ? ids.filter((id) => id !== last) : ids;
  }
  const chosen = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))] ?? ids[0];
  return { index: Math.max(0, ids.indexOf(chosen)), past: [...history, chosen] };
}
