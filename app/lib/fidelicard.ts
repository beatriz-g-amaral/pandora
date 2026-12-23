import type { Cliente, Negocio } from "@prisma/client";
import { db } from "./db";
import { normalizarTelefone } from "./formato";
import { cifrar, decifrar } from "./segredo";

// Usa a API que o Fidelicard já expõe. O token do login mobile é o mesmo JWT do
// cookie do painel de lá, por isso vai nos dois formatos: /api/mobile/* lê o
// Authorization e /api/membros/* lê o cookie. Dura 30 dias; depois, reconectar.

const base = () => (process.env.FIDELICARD_URL ?? "").replace(/\/$/, "");
// No mesmo servidor, o endereço público pode não ser alcançável por dentro da rede.
const interno = () => (process.env.FIDELICARD_INTERNO || base()).replace(/\/$/, "");
export const fidelicardDisponivel = () => Boolean(base());

export class ErroFidelicard extends Error {}

async function chamar<T>(caminho: string, op: { token?: string; corpo?: unknown; post?: boolean } = {}): Promise<T> {
  if (!base()) throw new ErroFidelicard("Fidelicard não configurado no servidor.");
  let r: Response;
  try {
    r = await fetch(interno() + caminho, {
      method: op.corpo || op.post ? "POST" : "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      headers: {
        ...(op.corpo ? { "content-type": "application/json" } : {}),
        ...(op.token ? { authorization: `Bearer ${op.token}`, cookie: `fidelicard_session=${op.token}` } : {}),
      },
      body: op.corpo ? JSON.stringify(op.corpo) : undefined,
    });
  } catch {
    throw new ErroFidelicard("O Fidelicard não respondeu.");
  }
  const j = await r.json().catch(() => null);
  if (r.status === 401 && op.token) throw new ErroFidelicard("A conexão com o Fidelicard expirou. Conecte de novo nos Ajustes.");
  if (r.status === 404 && !j) throw new ErroFidelicard("O Fidelicard do servidor ainda não tem essa função. Ele precisa ser atualizado.");
  if (!r.ok || !j) throw new ErroFidelicard(j?.error ?? "O Fidelicard devolveu um erro.");
  return j as T;
}

export async function entrarNoFidelicard(email: string, password: string) {
  const { token } = await chamar<{ token: string }>("/api/mobile/login", { corpo: { email, password } });
  return cifrar(token);
}

export async function listarCartoes(tokenCifrado: string) {
  const { cartoes } = await chamar<{ cartoes: { id: string; nome: string; tipo: string; link: string }[] }>(
    "/api/mobile/cartoes", { token: decifrar(tokenCifrado) });
  return cartoes.map((c) => ({ id: c.id, nome: c.nome, slug: c.link.split("/c/").pop() ?? "" }));
}

export const linkDoCartao = (slug: string) => `${base()}/c/${slug}`;

type Membro = { id: string; phone: string | null; cardId: string };

/** Acha a cliente no cartão pelo telefone, ou cadastra. */
async function membroDe(n: Negocio, c: Cliente, token: string) {
  if (c.fidMembroId) return c.fidMembroId;
  const buscas = [c.telefone, c.nome];
  let id: string | undefined;
  for (const q of buscas) {
    const { members } = await chamar<{ members: Membro[] }>(`/api/membros/busca?q=${encodeURIComponent(q)}`, { token });
    id = members.find((m) => m.cardId === n.fidCartaoId &&
      (m.phone ?? "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "") === c.telefone)?.id;
    if (id) break;
  }
  if (!id) {
    const novo = await chamar<{ memberId: string }>(`/api/publico/${n.fidSlug}/cadastro`, {
      corpo: { name: c.nome, phone: c.telefone },
    });
    id = novo.memberId;
  }
  await db.cliente.update({ where: { id: c.id }, data: { fidMembroId: id } });
  return id;
}

type Listado = { id: string; nome: string; telefone: string | null; progresso: number };

/** Traz quem já tem o cartão. Quem já existe aqui é só vinculada: a ficha não muda. Nada é alterado no Fidelicard. */
export async function trazerClientes(n: Negocio) {
  if (!n.fidToken || !n.fidCartaoId) throw new ErroFidelicard("Conecte o Fidelicard e escolha um cartão primeiro.");
  const token = decifrar(n.fidToken);
  const porTelefone = new Map<string, Listado>();
  let semTelefone = 0, apos: string | null = null;
  do {
    const r: { membros: Listado[]; proximo: string | null } = await chamar(
      `/api/mobile/membros?cartao=${encodeURIComponent(n.fidCartaoId)}${apos ? `&apos=${encodeURIComponent(apos)}` : ""}`, { token });
    for (const m of r.membros) {
      const t = normalizarTelefone(m.telefone ?? "");
      if (!t) { semTelefone++; continue; }
      // Telefone repetido no cartão: vale o cadastro com mais carimbos.
      const outro = porTelefone.get(t);
      if (!outro || m.progresso > outro.progresso) porTelefone.set(t, m);
    }
    if (r.proximo === apos) break;
    apos = r.proximo;
  } while (apos);

  return db.$transaction(async (tx) => {
    const daqui = new Map((await tx.cliente.findMany({ where: { negocioId: n.id }, select: { id: true, telefone: true, fidMembroId: true } })).map((c) => [c.telefone, c]));
    const novas = [];
    let vinculadas = 0;
    for (const [telefone, m] of porTelefone) {
      const c = daqui.get(telefone);
      if (!c) novas.push({ negocioId: n.id, nome: m.nome.trim().slice(0, 100) || "Sem nome", telefone, fidMembroId: m.id });
      else if (!c.fidMembroId) { await tx.cliente.update({ where: { id: c.id }, data: { fidMembroId: m.id } }); vinculadas++; }
    }
    if (novas.length) await tx.cliente.createMany({ data: novas });
    return { novas: novas.length, vinculadas, semTelefone };
  }, { timeout: 60_000 });
}

/** Dá o carimbo ou os pontos da visita. Nunca lança: devolve "ok" ou o motivo da falha. */
export async function carimbar(n: Negocio, c: Cliente): Promise<string | null> {
  if (!n.fidToken || !n.fidCartaoId || !n.fidSlug) return null;
  try {
    const token = decifrar(n.fidToken);
    const id = await membroDe(n, c, token);
    await chamar(`/api/membros/${id}/carimbo`, { token, post: true });
    return "ok";
  } catch (e) {
    return e instanceof ErroFidelicard ? e.message : "Falha ao falar com o Fidelicard.";
  }
}
