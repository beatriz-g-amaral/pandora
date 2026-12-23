import type { Negocio } from "@prisma/client";
import { cifrar, decifrar } from "./segredo";

// API do Live Helper Chat por trás do Zap3stor. Ela pede usuário e senha em toda chamada (Basic),
// por isso a senha fica guardada, cifrada com AUTH_SECRET. Cada negócio conecta a própria conta.

/** Endereço da empresa. Algumas ficam em outro servidor: ZAP3STOR_HOSTS = {"empresa":"https://..."} */
function servidor(empresa: string) {
  let outros: Record<string, string> = {};
  try { outros = JSON.parse(process.env.ZAP3STOR_HOSTS || "{}"); } catch { console.error("ZAP3STOR_HOSTS não é um JSON válido"); }
  return (outros[empresa] ?? process.env.ZAP3STOR_URL ?? "").replace(/\/+$/, "");
}
export const zap3storDisponivel = () => Boolean(process.env.ZAP3STOR_URL);
export const normalizarEmpresa = (s: string) => {
  const e = s.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{0,59}$/.test(e) ? e : null;
};

/** conta = nada vai sair até resolver; envio = só esta mensagem falhou; incerto = pode ter saído, não repetir. */
export class ErroZap3stor extends Error {
  constructor(message: string, readonly tipo: "conta" | "envio" | "incerto" = "conta") { super(message); }
}

type Op = { form?: Record<string, string>; json?: unknown; envia?: boolean };
async function chamar<T>(empresa: string, token: string | null, caminho: string, op: Op = {}): Promise<T> {
  if (!servidor(empresa)) throw new ErroZap3stor("Zap3stor não configurado no servidor.");
  let r: Response, j;
  try {
    r = await fetch(`${servidor(empresa)}/${empresa}/restapi/${caminho}`, {
      method: op.form || op.json ? "POST" : "GET",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
      headers: {
        accept: "application/json",
        ...(op.json ? { "content-type": "application/json" } : {}),
        ...(token ? { authorization: `Basic ${token}` } : {}),
      },
      body: op.form ? new URLSearchParams(op.form) : op.json ? JSON.stringify(op.json) : undefined,
    });
    j = await r.json().catch(() => null);
  } catch {
    throw new ErroZap3stor("O Zap3stor não respondeu.", op.envia ? "incerto" : "conta");
  }
  if (r.status === 401 || r.status === 403) throw new ErroZap3stor("O Zap3stor recusou a conta. Conecte de novo nos Ajustes.");
  if (r.status === 404) throw new ErroZap3stor("Empresa não encontrada no Zap3stor. Confira o nome.");
  if (!r.ok || j?.error) throw new ErroZap3stor("O Zap3stor não aceitou a mensagem.", "envio");
  return j as T;
}

export type Departamento = { id: number; nome: string };
export async function listarDepartamentos(empresa: string, tokenCifrado: string): Promise<Departamento[]> {
  const j = await chamar<unknown>(empresa, decifrar(tokenCifrado), "departments");
  const o = j as { result?: unknown; list?: unknown } | null;
  const r = o?.result as { list?: unknown } | undefined;
  const lista = [j, o?.result, r?.list, o?.list].find(Array.isArray) as { id: unknown; name?: unknown; disabled?: unknown; hidden?: unknown; archived?: unknown }[] | undefined;
  return (lista ?? []).filter((d) => ![d.disabled, d.hidden, d.archived].some(Number)).map((d) => ({ id: Number(d.id), nome: String(d.name ?? d.id) })).filter((d) => d.id > 0);
}

export async function entrarNoZap3stor(empresa: string, usuario: string, senha: string) {
  let j: { user_id?: unknown; username?: string } | null = null;
  try {
    // "android" é o único tipo de aparelho que o login de lá aceita.
    j = await chamar(empresa, null, "login", { form: { username: usuario, password: senha, generate_token: "true", device: "android" } });
  } catch (e) {
    if (!(e instanceof ErroZap3stor) || e.tipo !== "envio") throw e;
  }
  const zapUsuarioId = Number(j?.user_id);
  if (!(zapUsuarioId > 0)) throw new ErroZap3stor("Empresa, usuário ou senha incorretos.");
  return { zapUsuarioId, zapUsuario: j?.username || usuario, zapToken: cifrar(Buffer.from(`${usuario}:${senha}`).toString("base64")) };
}

export async function enviarPeloZap3stor(n: Negocio, telefone: string, nome: string, texto: string) {
  if (!n.zapEmpresa || !n.zapToken || !n.zapUsuarioId) throw new ErroZap3stor("Conecte o Zap3stor primeiro.");
  const token = decifrar(n.zapToken);
  const id = n.zapUsuarioId;
  const { chat_id } = await chamar<{ chat_id?: unknown }>(n.zapEmpresa, token, "newwhatsappchat", {
    json: { chat: { nick: nome, phone: `55${telefone}`, user_id: id, new_user_id: id, dep_id: n.zapDepId ?? undefined } } }) ?? {};
  if (!(Number(chat_id) > 0)) throw new ErroZap3stor("O Zap3stor não abriu a conversa.", "envio");
  await chamar(n.zapEmpresa, token, "addmsgadmin", { envia: true, form: {
    msg: texto, chat_id: String(chat_id), operator_name: n.zapUsuario ?? "", sender: "operator", user_id: String(id), meta_msg: "" } });
}
