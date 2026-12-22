import { diaLongo } from "./datas";
import { hora } from "./formato";

export const whatsappAutomatico = () => Boolean(process.env.WHATSAPP_URL);
export const enderecoDoSite = () => (process.env.APP_BASE_URL ?? "").replace(/\/$/, "");

type Dados = { token: string; dia: string; inicioMin: number; cliente: { nome: string }; servico: { nome: string }; negocio: { nome: string } };
const primeiro = (nome: string) => nome.trim().split(/\s+/)[0];

export const textoLembrete = (a: Dados) =>
  `Oi, ${primeiro(a.cliente.nome)}! Lembrando do seu horário em ${a.negocio.nome}: ${a.servico.nome}, ${diaLongo(a.dia)}, às ${hora(a.inicioMin)}. Para confirmar ou cancelar: ${enderecoDoSite()}/a/${a.token}`;
export const textoMarcado = (a: Dados) =>
  `Oi, ${primeiro(a.cliente.nome)}! Seu horário em ${a.negocio.nome} está marcado: ${a.servico.nome}, ${diaLongo(a.dia)}, às ${hora(a.inicioMin)}. Detalhes: ${enderecoDoSite()}/a/${a.token}`;

/** Entrega a mensagem ao serviço de WhatsApp configurado. */
export async function enviarWhatsapp(telefone: string, text: string): Promise<boolean> {
  const url = process.env.WHATSAPP_URL;
  if (!url) return false;
  try {
    const r = await fetch(url, {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.WHATSAPP_TOKEN ?? ""}` },
      body: JSON.stringify({ to: `55${telefone}`, text }),
    });
    return r.ok;
  } catch {
    return false;
  }
}
