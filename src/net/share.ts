// Endereço da sala (usado quando a sala muda de aparelho: "moveTo").

/** "192.168.0.15:47621" (app) ou "dev-abc123" (modo de teste) -> host/porta. */
export function parseAddress(text: string): { host: string; port: number } | null {
  const ip = text.match(/\b(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{2,5}))?\b/);
  if (ip) return { host: ip[1], port: Number(ip[2]) || 0 };
  const dev = text.match(/\b(dev-[a-z0-9]+)\b/i);
  if (dev) return { host: dev[1], port: 0 };
  return null;
}
