"use server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { agora, SEMANA, somarDias } from "@/app/lib/datas";
import { db } from "@/app/lib/db";
import { campo, ler, type Estado } from "@/app/lib/estado";
import { paraMinutos } from "@/app/lib/formato";
import { apagarFoto, salvarFoto } from "@/app/lib/fotos";
import { exigirNegocio } from "@/app/lib/sessao";
import { lerUnhas } from "@/app/lib/unhas";

const pronto = (ok: string): Estado => { revalidatePath("/painel", "layout"); return { ok }; };
const NAO_ACHEI: Estado = { erro: "Registro não encontrado." };
const repetido = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
const idOpcional = z.string().max(40).default("");

export async function salvarCliente(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({
    id: idOpcional, nome: campo.nome(), telefone: campo.telefone, notas: campo.texto(2000), nascimento: z.union([z.literal(""), campo.dia]).default(""),
  }), f);
  if (!dados) return { erro };
  const { id, ...resto } = dados;
  const data = { ...resto, nascimento: resto.nascimento || null };
  try {
    if (id) {
      const antes = await db.cliente.findFirst({ where: { id, negocioId: n.id } });
      if (!antes) return NAO_ACHEI;
      await db.cliente.update({ where: { id }, data: { ...data, fidMembroId: antes.telefone === data.telefone ? undefined : null } });
    } else await db.cliente.create({ data: { ...data, negocioId: n.id } });
  } catch (e) {
    if (repetido(e)) return { erro: "Já existe uma cliente com esse telefone." };
    throw e;
  }
  return pronto("Cliente salva.");
}

export async function salvarUnhas(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const c = await db.cliente.findFirst({ where: { id: String(f.get("id") ?? ""), negocioId: n.id }, select: { id: true, nome: true, unhas: true } });
  if (!c) return NAO_ACHEI;
  // Pelo menu, a tela não mostra o que já estava na ficha: soma as novas medidas sem apagar as outras.
  const unhas = { ...(f.get("juntar") ? lerUnhas(c.unhas) : {}), ...lerUnhas(String(f.get("unhas") ?? "")) };
  const vazio = !Object.keys(unhas).length;
  await db.cliente.update({ where: { id: c.id }, data: { unhas: vazio ? "" : JSON.stringify(unhas), unhasEm: vazio ? null : new Date() } });
  return pronto(vazio ? "Medidas apagadas." : `Medidas salvas na ficha de ${c.nome}.`);
}

export async function salvarServico(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({
    id: idOpcional, nome: campo.nome("o nome do serviço"), descricao: campo.texto(400), duracaoMin: campo.inteiro(5, 720, "Duração"), precoCent: campo.dinheiro,
  }), f);
  if (!dados) return { erro };
  const { id, ...resto } = dados;
  const ativo = f.get("ativo") === "on" || !id;
  const [equipe, materiais] = await Promise.all([
    db.profissional.findMany({ where: { negocioId: n.id, id: { in: f.getAll("profissionais").map(String) } }, select: { id: true } }),
    db.material.findMany({ where: { negocioId: n.id }, select: { id: true } }),
  ]);
  if (!equipe.length) return { erro: "Escolha quem da equipe faz esse serviço." };
  const consumo: { materialId: string; quantidade: number }[] = [];
  for (const m of materiais) {
    const q = campo.quantidade.safeParse(String(f.get(`material:${m.id}`) ?? ""));
    if (!q.success) return { erro: "Informe uma quantidade válida de material." };
    if (q.data > 0) consumo.push({ materialId: m.id, quantidade: q.data });
  }
  if (id) {
    if (!(await db.servico.findFirst({ where: { id, negocioId: n.id } }))) return NAO_ACHEI;
    await db.servico.update({ where: { id }, data: { ...resto, ativo, profissionais: { set: equipe }, materiais: { deleteMany: {}, create: consumo } } });
  } else await db.servico.create({ data: { ...resto, negocioId: n.id, profissionais: { connect: equipe }, materiais: { create: consumo } } });
  return pronto("Serviço salvo.");
}

export async function salvarProfissional(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({ id: idOpcional, nome: campo.nome(), telefone: z.union([z.literal(""), campo.telefone]), comissaoPct: campo.inteiro(0, 100, "Comissão") }), f);
  if (!dados) return { erro };
  const horarios = [];
  for (let d = 0; d < 7; d++) {
    if (f.get(`aberto${d}`) !== "on") continue;
    const [inicioMin, fimMin, pausaInicio, pausaFim] = ["de", "ate", "pausaDe", "pausaAte"].map((c) => paraMinutos(String(f.get(c + d) ?? "")));
    if (inicioMin == null || fimMin == null || inicioMin >= fimMin) return { erro: `${SEMANA[d]}: o fim precisa ser depois do início.` };
    if ((pausaInicio == null) !== (pausaFim == null) || (pausaInicio != null && pausaFim != null && pausaInicio >= pausaFim))
      return { erro: `${SEMANA[d]}: preencha o início e o fim da pausa, ou deixe os dois vazios.` };
    horarios.push({ diaSemana: d, inicioMin, fimMin, pausaInicio, pausaFim });
  }
  const { id, ...resto } = dados;
  const ativo = f.get("ativo") === "on" || !id;
  if (id) {
    if (!(await db.profissional.findFirst({ where: { id, negocioId: n.id } }))) return NAO_ACHEI;
    await db.profissional.update({ where: { id }, data: { ...resto, ativo, horarios: { deleteMany: {}, create: horarios } } });
  } else await db.profissional.create({ data: { ...resto, negocioId: n.id, horarios: { create: horarios } } });
  return pronto("Profissional salva.");
}

export async function criarBloqueio(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({ profissionalId: campo.id, dia: campo.dia, de: campo.hora, ate: campo.hora, motivo: campo.texto(100) }), f);
  if (!dados) return { erro };
  if (dados.de >= dados.ate) return { erro: "O fim precisa ser depois do início." };
  if (!(await db.profissional.findFirst({ where: { id: dados.profissionalId, negocioId: n.id } }))) return NAO_ACHEI;
  await db.bloqueio.create({ data: { profissionalId: dados.profissionalId, dia: dados.dia, inicioMin: dados.de, fimMin: dados.ate, motivo: dados.motivo } });
  return pronto("Horário bloqueado.");
}
export async function removerBloqueio(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  await db.bloqueio.deleteMany({ where: { id: String(f.get("id")), profissional: { negocioId: n.id } } });
  return pronto("Bloqueio removido.");
}

export async function lancar(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({
    tipo: z.enum(["ENTRADA", "SAIDA"]), valorCent: campo.dinheiro, descricao: campo.nome("a descrição"), categoria: campo.texto(40), forma: campo.texto(30), dia: campo.dia,
  }), f);
  if (!dados) return { erro };
  if (!dados.valorCent) return { erro: "Informe o valor." };
  await db.lancamento.create({ data: { ...dados, negocioId: n.id } });
  return pronto("Lançamento salvo.");
}
export async function removerLancamento(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  // Os que vêm de atendimento ficam: apagá-los deixaria a agenda e o caixa diferentes.
  const { count } = await db.lancamento.deleteMany({ where: { id: String(f.get("id")), negocioId: n.id, agendamentoId: null } });
  return count ? pronto("Lançamento removido.") : NAO_ACHEI;
}
export async function salvarMeta(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({ metaCent: campo.dinheiro }), f);
  if (!dados) return { erro };
  await db.negocio.update({ where: { id: n.id }, data: dados });
  return pronto("Meta salva.");
}

export async function salvarMaterial(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({
    id: idOpcional, nome: campo.nome("o nome do material"), unidade: campo.texto(10), estoque: campo.quantidade.optional(), minimo: campo.quantidade, custoCent: campo.dinheiro,
  }), f);
  if (!dados) return { erro };
  const { id, ...resto } = dados;
  const data = { ...resto, unidade: resto.unidade || "un" };
  if (id) {
    const { count } = await db.material.updateMany({ where: { id, negocioId: n.id }, data });
    if (!count) return NAO_ACHEI;
  } else await db.material.create({ data: { ...data, negocioId: n.id } });
  return pronto("Material salvo.");
}
export async function comprarMaterial(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({ id: campo.id, quantidade: campo.quantidade, total: campo.dinheiro }), f);
  if (!dados) return { erro };
  if (!dados.quantidade) return { erro: "Informe a quantidade comprada." };
  const m = await db.material.findFirst({ where: { id: dados.id, negocioId: n.id } });
  if (!m) return NAO_ACHEI;
  await db.$transaction([
    db.material.update({ where: { id: m.id }, data: {
      estoque: { increment: dados.quantidade }, custoCent: dados.total ? Math.round(dados.total / dados.quantidade) : undefined } }),
    ...(dados.total ? [db.lancamento.create({ data: {
      tipo: "SAIDA", valorCent: dados.total, categoria: "Material", descricao: `Compra de ${m.nome}`, dia: agora(n.fuso).dia, negocioId: n.id } })] : []),
  ]);
  return pronto("Compra registrada no estoque e no financeiro.");
}

export async function salvarPacote(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({
    nome: campo.nome("o nome do pacote"), servicoId: campo.id, sessoes: campo.inteiro(1, 100, "Sessões"), precoCent: campo.dinheiro, validadeDias: campo.inteiro(1, 730, "Validade"),
  }), f);
  if (!dados) return { erro };
  if (!(await db.servico.findFirst({ where: { id: dados.servicoId, negocioId: n.id } }))) return NAO_ACHEI;
  await db.pacote.create({ data: { ...dados, negocioId: n.id } });
  return pronto("Pacote criado.");
}
export async function alternarPacote(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const p = await db.pacote.findFirst({ where: { id: String(f.get("id")), negocioId: n.id } });
  if (!p) return NAO_ACHEI;
  await db.pacote.update({ where: { id: p.id }, data: { ativo: !p.ativo } });
  return pronto(p.ativo ? "Pacote pausado." : "Pacote reativado.");
}
export async function venderPacote(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({ pacoteId: campo.id, clienteId: campo.id, forma: campo.texto(30) }), f);
  if (!dados) return { erro };
  const [p, c] = await Promise.all([
    db.pacote.findFirst({ where: { id: dados.pacoteId, negocioId: n.id, ativo: true } }),
    db.cliente.findFirst({ where: { id: dados.clienteId, negocioId: n.id } }),
  ]);
  if (!p || !c) return NAO_ACHEI;
  const dia = agora(n.fuso).dia;
  await db.$transaction([
    db.pacoteCliente.create({ data: { pacoteId: p.id, clienteId: c.id, total: p.sessoes, venceDia: somarDias(dia, p.validadeDias) } }),
    db.lancamento.create({ data: { tipo: "ENTRADA", valorCent: p.precoCent, categoria: "Pacote", forma: dados.forma, dia, descricao: `${p.nome} (${c.nome})`, negocioId: n.id } }),
  ]);
  return pronto("Pacote vendido.");
}

export async function enviarFoto(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({ legenda: campo.texto(80), servicoId: idOpcional }), f);
  if (!dados) return { erro };
  if (dados.servicoId && !(await db.servico.findFirst({ where: { id: dados.servicoId, negocioId: n.id } }))) return NAO_ACHEI;
  if (await db.foto.count({ where: { negocioId: n.id } }) >= 100) return { erro: "A galeria aceita até 100 fotos." };
  const url = await salvarFoto(f.get("foto"), 1200);
  if (!url) return { erro: "Escolha uma imagem JPG, PNG ou WebP de até 9 MB." };
  await db.foto.create({ data: { url, legenda: dados.legenda, servicoId: dados.servicoId || null, negocioId: n.id } });
  return pronto("Foto publicada.");
}
export async function removerFoto(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const foto = await db.foto.findFirst({ where: { id: String(f.get("id")), negocioId: n.id } });
  if (!foto) return NAO_ACHEI;
  await db.foto.delete({ where: { id: foto.id } });
  await apagarFoto(foto.url);
  return pronto("Foto removida.");
}
