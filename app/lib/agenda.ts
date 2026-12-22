import type { Negocio, Prisma } from "@prisma/client";
import { nanoid } from "nanoid";
import { db } from "./db";
import { agora, diaSemana, diaValido, minutosEntre, somarDias } from "./datas";
import { cabe, horariosLivres } from "./horarios";

export class ErroDeAgenda extends Error {}

type Tx = Prisma.TransactionClient;
const ATIVOS = ["AGENDADO", "CONFIRMADO", "CONCLUIDO"] as const;

async function doDia(tx: Tx, profissionalId: string, dia: string, ignorar?: string) {
  const [expediente, bloqueios, marcados] = await Promise.all([
    tx.horario.findUnique({ where: { profissionalId_diaSemana: { profissionalId, diaSemana: diaSemana(dia) } } }),
    tx.bloqueio.findMany({ where: { profissionalId, dia } }),
    tx.agendamento.findMany({
      where: { profissionalId, dia, status: { in: [...ATIVOS] }, id: ignorar ? { not: ignorar } : undefined },
      select: { inicioMin: true, fimMin: true },
    }),
  ]);
  return { expediente, bloqueios, marcados };
}

/** Horários que a cliente pode escolher no link público. */
export async function livresParaCliente(n: Negocio, profissionalId: string, duracaoMin: number, dia: string) {
  if (!diaValido(dia)) return [];
  const a = agora(n.fuso);
  if (dia < a.dia || dia > somarDias(a.dia, n.diasAbertos)) return [];
  const corte = a.min + n.antecedenciaMin - minutosEntre({ dia: a.dia, min: 0 }, { dia, min: 0 });
  const { expediente, bloqueios, marcados } = await doDia(db, profissionalId, dia);
  return horariosLivres(expediente, [...bloqueios, ...marcados], duracaoMin, n.intervaloMin, corte);
}

type Pedido = {
  negocio: Negocio; servicoId: string; profissionalId: string; dia: string; inicioMin: number;
  nome: string; telefone: string; observacao?: string; fotoId?: string; online: boolean;
};

export async function marcar(p: Pedido) {
  const n = p.negocio;
  if (!diaValido(p.dia)) throw new ErroDeAgenda("Escolha uma data válida.");
  return db.$transaction(async (tx) => {
    // Primeiro a escrita: quem chegar junto espera aqui e já enxerga este horário ocupado.
    const { count } = await tx.profissional.updateMany({
      where: { id: p.profissionalId, negocioId: n.id, ativo: true }, data: { trava: { increment: 1 } },
    });
    const servico = await tx.servico.findFirst({
      where: { id: p.servicoId, negocioId: n.id, ativo: true, profissionais: { some: { id: p.profissionalId } } },
    });
    if (!count || !servico) throw new ErroDeAgenda("Esse serviço não está disponível com essa profissional.");

    const faixa = { inicioMin: p.inicioMin, fimMin: p.inicioMin + servico.duracaoMin };
    const { expediente, bloqueios, marcados } = await doDia(tx, p.profissionalId, p.dia);
    if (p.online) {
      const a = agora(n.fuso);
      const falta = minutosEntre(a, { dia: p.dia, min: p.inicioMin });
      const noPasso = expediente && (p.inicioMin - expediente.inicioMin) % n.intervaloMin === 0;
      if (falta < n.antecedenciaMin || p.dia > somarDias(a.dia, n.diasAbertos) || !noPasso ||
          !cabe(faixa, expediente, [...bloqueios, ...marcados]))
        throw new ErroDeAgenda("Esse horário acabou de ser ocupado. Escolha outro.");
    } else {
      // No painel a dona pode encaixar fora do expediente, mas nunca em cima de outra cliente.
      if (faixa.fimMin > 24 * 60) throw new ErroDeAgenda("O atendimento passaria da meia-noite.");
      if (!cabe(faixa, { inicioMin: 0, fimMin: 24 * 60, pausaInicio: null, pausaFim: null }, [...bloqueios, ...marcados]))
        throw new ErroDeAgenda("Já existe um atendimento ou bloqueio nesse horário.");
    }

    const chave = { negocioId_telefone: { negocioId: n.id, telefone: p.telefone } };
    // Cliente já cadastrada mantém o nome da ficha: o link público não pode alterá-la.
    const cliente = await tx.cliente.upsert({
      where: chave, update: {}, create: { negocioId: n.id, nome: p.nome, telefone: p.telefone },
    });
    if (p.online) {
      const abertos = await tx.agendamento.count({
        where: { clienteId: cliente.id, status: { in: ["AGENDADO", "CONFIRMADO"] }, dia: { gte: agora(n.fuso).dia } },
      });
      if (abertos >= 4) throw new ErroDeAgenda("Esse telefone já tem 4 horários marcados. Fale com o estabelecimento.");
    }
    const foto = p.fotoId ? await tx.foto.findFirst({ where: { id: p.fotoId, negocioId: n.id } }) : null;

    return tx.agendamento.create({
      data: {
        ...faixa, token: nanoid(21), dia: p.dia, online: p.online, precoCent: servico.precoCent,
        sinalCent: p.online && n.chavePix ? Math.round((servico.precoCent * n.sinalPct) / 100) : 0,
        observacao: p.observacao ?? "", fotoId: foto?.id,
        negocioId: n.id, clienteId: cliente.id, profissionalId: p.profissionalId, servicoId: servico.id,
      },
    });
  });
}
