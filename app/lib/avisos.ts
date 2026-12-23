import { agora, minutosEntre } from "./datas";
import { db } from "./db";
import { enviarWhatsapp, textoCancelado, textoMarcado, textoNovo, whatsappAutomatico } from "./whatsapp";

const ler = (id: string) => db.agendamento.findUnique({
  where: { id }, include: { negocio: true, cliente: true, servico: true, profissional: true } });
type Aviso = NonNullable<Awaited<ReturnType<typeof ler>>>;

async function avisarEquipe(a: Aviso, texto: string) {
  const telefone = a.profissional.telefone || a.negocio.telefone;
  if (a.negocio.avisoEquipe && telefone) await enviarWhatsapp(a.negocio, telefone, a.profissional.nome, texto);
}

/** Depois de marcar: avisa a cliente e, se veio pelo link, a profissional. Uma falha não desfaz a marcação. */
export async function avisarMarcado(id: string) {
  const a = await ler(id);
  if (!a || !whatsappAutomatico(a.negocio)) return;
  const n = a.negocio;
  const falta = minutosEntre(agora(n.fuso), { dia: a.dia, min: a.inicioMin });
  if (n.avisoCliente && falta > 0) {
    // Marcado já em cima da hora: este aviso vale como lembrete, para não mandar dois seguidos.
    const valeLembrete = falta <= n.lembreteHoras * 60;
    if (valeLembrete) await db.agendamento.update({ where: { id }, data: { lembreteEm: new Date() } });
    const r = await enviarWhatsapp(n, a.cliente.telefone, a.cliente.nome, textoMarcado(a));
    if (valeLembrete && (r === "conta" || r === "envio")) await db.agendamento.update({ where: { id }, data: { lembreteEm: null } });
  }
  if (a.online) await avisarEquipe(a, textoNovo(a));
}

/** A cliente cancelou pelo link. */
export async function avisarCancelado(id: string) {
  const a = await ler(id);
  if (a && whatsappAutomatico(a.negocio)) await avisarEquipe(a, textoCancelado(a));
}
