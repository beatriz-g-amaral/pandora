import type { Negocio } from "@prisma/client";
import { diaLongo } from "./datas";
import { db } from "./db";
import { hora } from "./formato";
import { enviarPeloZap3stor, ErroZap3stor } from "./zap3stor";

export const whatsappAutomatico = (n: Negocio) => Boolean(n.zapToken || process.env.WHATSAPP_URL);
export const enderecoDoSite = () => (process.env.APP_BASE_URL ?? "").replace(/\/$/, "");

type Dados = { token: string; dia: string; inicioMin: number; cliente: { nome: string }; servico: { nome: string }; negocio: { nome: string } };
// O nome vem do link público: sem pontos nem barras, ninguém usa o aviso para mandar links a terceiros.
const limpo = (nome: string) => nome.replace(/[^\p{L}\p{M}' -]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "cliente";
const primeiro = (nome: string) => limpo(nome).split(" ")[0];

export const textoLembrete = (a: Dados) =>
  `Oi, ${primeiro(a.cliente.nome)}! Lembrando do seu horário em ${a.negocio.nome}: ${a.servico.nome}, ${diaLongo(a.dia)}, às ${hora(a.inicioMin)}. Para confirmar ou cancelar: ${enderecoDoSite()}/a/${a.token}`;
export const textoMarcado = (a: Dados) =>
  `Oi, ${primeiro(a.cliente.nome)}! Seu horário em ${a.negocio.nome} está marcado: ${a.servico.nome}, ${diaLongo(a.dia)}, às ${hora(a.inicioMin)}. Detalhes: ${enderecoDoSite()}/a/${a.token}`;

type Equipe = Dados & { id: string; profissional: { nome: string } };
const paraEquipe = (titulo: string, a: Equipe) =>
  `${titulo} ${limpo(a.cliente.nome)}, ${a.servico.nome} com ${a.profissional.nome}, ${diaLongo(a.dia)}, às ${hora(a.inicioMin)}. Ver na agenda: ${enderecoDoSite()}/painel/agenda/${a.id}`;
export const textoNovo = (a: Equipe) => paraEquipe("Horário novo pelo link:", a);
export const textoCancelado = (a: Equipe) => paraEquipe("Horário cancelado pela cliente:", a);

/** conta = nenhum envio vai sair agora; envio = só este falhou; incerto = pode ter saído, não repetir. */
export type Envio = "ok" | "conta" | "envio" | "incerto";

/** Usa o Zap3stor do negócio; sem ele, o serviço geral do servidor, se houver. Nunca lança. */
export async function enviarWhatsapp(n: Negocio, telefone: string, nome: string, text: string): Promise<Envio> {
  if (n.zapToken) {
    let falha: string | null = null, r: Envio = "ok";
    try {
      await enviarPeloZap3stor(n, telefone, limpo(nome), text);
    } catch (e) {
      r = e instanceof ErroZap3stor ? e.tipo : "conta";
      falha = e instanceof ErroZap3stor ? e.message : "Não deu para usar a conexão. Conecte de novo.";
    }
    // Só se ainda for a mesma conexão: ela pode ter sido trocada durante o envio.
    await db.negocio.updateMany({ where: { id: n.id, zapToken: n.zapToken }, data: { zapFalha: falha } });
    return r;
  }
  const url = process.env.WHATSAPP_URL;
  if (!url) return "conta";
  try {
    const r = await fetch(url, {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.WHATSAPP_TOKEN ?? ""}` },
      body: JSON.stringify({ to: `55${telefone}`, text }),
    });
    return r.ok ? "ok" : "envio";
  } catch (e) {
    return e instanceof Error && e.name === "TimeoutError" ? "incerto" : "conta";
  }
}
