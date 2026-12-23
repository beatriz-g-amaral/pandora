"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { ErroDeAgenda, marcar } from "@/app/lib/agenda";
import { avisarMarcado } from "@/app/lib/avisos";
import { agora } from "@/app/lib/datas";
import { db } from "@/app/lib/db";
import { campo, ler, type Estado } from "@/app/lib/estado";
import { carimbar } from "@/app/lib/fidelicard";
import { exigirNegocio } from "@/app/lib/sessao";

export async function agendarManual(_: Estado, f: FormData): Promise<Estado> {
  const negocio = await exigirNegocio();
  const { dados, erro } = ler(z.object({
    servicoId: campo.id, profissionalId: campo.id, dia: campo.dia, inicio: campo.hora,
    nome: campo.nome("o nome da cliente"), telefone: campo.telefone, observacao: campo.texto(300),
  }), f);
  if (!dados) return { erro };
  const { inicio, ...resto } = dados;
  let id: string;
  try {
    id = (await marcar({ ...resto, inicioMin: inicio, negocio, online: false })).id;
  } catch (e) {
    if (e instanceof ErroDeAgenda) return { erro: e.message };
    throw e;
  }
  after(() => avisarMarcado(id));
  redirect(`/painel/agenda/${id}`);
}

export async function mudarStatus(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados } = ler(z.object({ id: campo.id, status: z.enum(["CONFIRMADO", "CANCELADO", "FALTOU"]) }), f);
  if (!dados) return { erro: "Pedido inválido." };
  const { count } = await db.agendamento.updateMany({
    where: { id: dados.id, negocioId: n.id, status: { in: ["AGENDADO", "CONFIRMADO"] } }, data: { status: dados.status },
  });
  revalidatePath("/painel", "layout");
  return count ? { ok: "Atendimento atualizado." } : { erro: "Esse atendimento já foi encerrado." };
}

export async function receberSinal(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({ id: campo.id, valor: campo.dinheiro, forma: campo.texto(30) }), f);
  if (!dados) return { erro };
  if (!dados.valor) return { erro: "Informe o valor do sinal." };
  const r = await db.$transaction(async (tx) => {
    const { count } = await tx.agendamento.updateMany({
      where: { id: dados.id, negocioId: n.id, sinalPago: false, status: { in: ["AGENDADO", "CONFIRMADO"] }, precoCent: { gte: dados.valor } },
      data: { sinalPago: true, sinalCent: dados.valor },
    });
    if (!count) return false;
    const a = await tx.agendamento.findUniqueOrThrow({ where: { id: dados.id }, include: { cliente: true, servico: true } });
    await tx.lancamento.create({ data: {
      tipo: "ENTRADA", valorCent: dados.valor, categoria: "Sinal", forma: dados.forma, dia: agora(n.fuso).dia,
      descricao: `Sinal de ${a.cliente.nome} (${a.servico.nome})`, negocioId: n.id, agendamentoId: a.id } });
    return true;
  });
  revalidatePath("/painel", "layout");
  return r ? { ok: "Sinal registrado." } : { erro: "O sinal não pode ser maior que o preço, nem registrado duas vezes." };
}

const FORMAS = ["Pix", "Dinheiro", "Crédito", "Débito"] as const;

export async function concluir(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({
    id: campo.id, total: campo.dinheiro, valor1: campo.dinheiro, forma1: z.enum(FORMAS), valor2: campo.dinheiro, forma2: z.enum(FORMAS),
    pacoteClienteId: z.string().max(40).default(""),
  }), f);
  if (!dados) return { erro };
  const hoje = agora(n.fuso).dia;

  class Recusa extends Error {}
  let a;
  try {
    a = await db.$transaction(async (tx) => {
      const { count } = await tx.agendamento.updateMany({
        where: { id: dados.id, negocioId: n.id, status: { in: ["AGENDADO", "CONFIRMADO"] } }, data: { status: "CONCLUIDO" },
      });
      if (!count) throw new Recusa("Esse atendimento já foi encerrado.");
      const at = await tx.agendamento.findUniqueOrThrow({
        where: { id: dados.id },
        include: { cliente: true, profissional: true, servico: { include: { materiais: { include: { material: true } } } } },
      });
      if (at.dia > hoje) throw new Recusa("Esse atendimento ainda não aconteceu.");

      if (dados.pacoteClienteId) {
        const pc = await tx.pacoteCliente.findFirst({
          where: { id: dados.pacoteClienteId, clienteId: at.clienteId, venceDia: { gte: at.dia }, pacote: { servicoId: at.servicoId, negocioId: n.id } },
        });
        const usou = pc && await tx.pacoteCliente.updateMany({
          where: { id: pc.id, usadas: { lt: pc.total } }, data: { usadas: { increment: 1 } } });
        if (!usou?.count) throw new Recusa("Esse pacote não tem sessões disponíveis.");
      } else {
        const falta = dados.total - (at.sinalPago ? at.sinalCent : 0);
        if (falta < 0) throw new Recusa("O total não pode ser menor que o sinal já recebido.");
        if (dados.valor1 + dados.valor2 !== falta) throw new Recusa("A soma dos pagamentos precisa bater com o valor que falta receber.");
        for (const [valorCent, forma] of [[dados.valor1, dados.forma1], [dados.valor2, dados.forma2]] as const)
          if (valorCent) await tx.lancamento.create({ data: {
            tipo: "ENTRADA", valorCent, forma, categoria: "Atendimento", dia: hoje,
            descricao: `${at.servico.nome} (${at.cliente.nome})`, negocioId: n.id, agendamentoId: at.id } });
      }
      let custo = 0;
      for (const m of at.servico.materiais) {
        custo += m.quantidade * m.material.custoCent;
        await tx.material.update({ where: { id: m.materialId }, data: { estoque: { decrement: m.quantidade } } });
      }
      const preco = dados.pacoteClienteId ? at.precoCent : dados.total;
      await tx.agendamento.update({ where: { id: at.id }, data: {
        precoCent: preco, custoCent: Math.round(custo), comissaoCent: Math.round((preco * at.profissional.comissaoPct) / 100),
        pacoteClienteId: dados.pacoteClienteId || null } });
      return at;
    });
  } catch (e) {
    if (e instanceof Recusa) return { erro: e.message };
    throw e;
  }
  // Fora da transação: se o Fidelicard falhar, o atendimento continua concluído.
  await db.agendamento.update({ where: { id: a.id }, data: { fidStatus: await carimbar(n, a.cliente) } });
  revalidatePath("/painel", "layout");
  return { ok: "Atendimento concluído." };
}

export async function carimbarDeNovo(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const id = String(f.get("id"));
  // Reserva antes de chamar: dois cliques não viram dois carimbos.
  const { count } = await db.agendamento.updateMany({
    where: { id, negocioId: n.id, status: "CONCLUIDO", fidStatus: { notIn: ["ok", "enviando"] } }, data: { fidStatus: "enviando" } });
  if (!count) return { erro: "Esse atendimento já foi carimbado." };
  const a = await db.agendamento.findUniqueOrThrow({ where: { id }, include: { cliente: true } });
  const fidStatus = await carimbar(n, a.cliente);
  await db.agendamento.update({ where: { id }, data: { fidStatus } });
  revalidatePath(`/painel/agenda/${id}`);
  return fidStatus === "ok" ? { ok: "Carimbo enviado." } : { erro: fidStatus ?? "Fidelicard não conectado." };
}
