import { headers } from "next/headers";

const usos = new Map<string, number[]>();

/** Limite simples em memória por IP. Vale para uma instância do servidor. */
export async function passouDoLimite(acao: string, max: number, janelaMs = 15 * 60_000) {
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "local";
  const agora = Date.now();
  if (usos.size > 5000) for (const [k, v] of usos) if (v[v.length - 1] < agora - janelaMs) usos.delete(k);
  const k = `${acao}:${ip}`;
  const lista = (usos.get(k) ?? []).filter((t) => t > agora - janelaMs);
  lista.push(agora);
  usos.set(k, lista);
  return lista.length > max;
}
