"use server";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ErroDeAgenda, livresParaCliente, marcar } from "@/app/lib/agenda";
import { avisarCancelado, avisarMarcado } from "@/app/lib/avisos";
import { agora, minutosEntre } from "@/app/lib/datas";
import { db } from "@/app/lib/db";
import { campo, ler, type Estado } from "@/app/lib/estado";
import { passouDoLimite } from "@/app/lib/limite";

export async function buscarHorarios(slug: string, servicoId: string, profissionalId: string, dia: string): Promise<number[]> {
  const [s, sv, p, d] = [slug, servicoId, profissionalId, dia].map(String);
  const servico = await db.servico.findFirst({
    where: { id: sv, ativo: true, negocio: { slug: s }, profissionais: { some: { id: p, ativo: true } } },
    include: { negocio: true },
  });
  return servico ? livresParaCliente(servico.negocio, p, servico.duracaoMin, d) : [];
}

export async function agendarOnline(_: Estado, f: FormData): Promise<Estado> {
  if (await passouDoLimite("agendar", 12)) return { erro: "Muitas tentativas. Espere alguns minutos." };
  const { dados, erro } = ler(z.object({
    slug: z.string().max(60), servicoId: campo.id, profissionalId: campo.id, dia: campo.dia,
    inicioMin: campo.inteiro(0, 1439, "Horário"), nome: campo.nome("o seu nome"), telefone: campo.telefone,
    observacao: campo.texto(300), fotoId: z.string().max(40).optional(),
  }), f);
  if (!dados) return { erro };
  const { slug, ...resto } = dados;
  const negocio = await db.negocio.findUnique({ where: { slug } });
  if (!negocio) return { erro: "Página não encontrada." };
  let token: string;
  try {
    const a = await marcar({ ...resto, negocio, online: true });
    token = a.token;
    after(() => avisarMarcado(a.id));
  } catch (e) {
    if (e instanceof ErroDeAgenda) return { erro: e.message };
    throw e;
  }
  redirect(`/a/${token}`);
}

/** Confirmação ou cancelamento pela cliente, com o link secreto do horário. */
export async function responderHorario(_: Estado, f: FormData): Promise<Estado> {
  const { dados } = ler(z.object({ token: z.string().max(40), resposta: z.enum(["CONFIRMADO", "CANCELADO"]) }), f);
  if (!dados) return { erro: "Pedido inválido." };
  const a = await db.agendamento.findUnique({ where: { token: dados.token }, include: { negocio: true } });
  if (!a) return { erro: "Horário não encontrado." };
  if (minutosEntre(agora(a.negocio.fuso), { dia: a.dia, min: a.inicioMin }) <= 0) return { erro: "Esse horário já passou." };
  const { count } = await db.agendamento.updateMany({
    where: { id: a.id, status: { in: ["AGENDADO", "CONFIRMADO"] } }, data: { status: dados.resposta },
  });
  if (!count) return { erro: "Esse horário não pode mais ser alterado." };
  if (dados.resposta === "CANCELADO") after(() => avisarCancelado(a.id));
  revalidatePath(`/a/${a.token}`);
  return { ok: dados.resposta === "CONFIRMADO" ? "Presença confirmada." : "Horário cancelado." };
}
