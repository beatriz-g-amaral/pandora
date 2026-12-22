"use server";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/app/lib/db";
import { campo, ler, type Estado } from "@/app/lib/estado";
import { entrarNoFidelicard, ErroFidelicard, listarCartoes, trazerClientes } from "@/app/lib/fidelicard";
import { apagarFoto, salvarFoto } from "@/app/lib/fotos";
import { passouDoLimite } from "@/app/lib/limite";
import { exigirNegocio } from "@/app/lib/sessao";
import { gerarSlug, RESERVADOS } from "@/app/lib/slug";
import { CORES, FUSOS } from "@/app/lib/opcoes";

const pronto = (ok: string): Estado => { revalidatePath("/painel", "layout"); return { ok }; };

export async function salvarPagina(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({
    nome: campo.nome("o nome do negócio"), slug: z.string().max(60), segmento: campo.texto(60), descricao: campo.texto(300),
    telefone: z.union([z.literal("").transform(() => ""), campo.telefone]), endereco: campo.texto(200), cor: z.enum(CORES, "Escolha uma cor."),
  }), f);
  if (!dados) return { erro };
  const slug = gerarSlug(dados.slug);
  if (slug.length < 3 || RESERVADOS.includes(slug)) return { erro: "Escolha outro endereço para o link." };
  const arquivo = f.get("foto");
  let fotoUrl: string | undefined;
  if (arquivo instanceof File && arquivo.size) {
    const url = await salvarFoto(arquivo, 500);
    if (!url) return { erro: "A foto precisa ser uma imagem de até 9 MB." };
    fotoUrl = url;
  }
  try {
    await db.negocio.update({ where: { id: n.id }, data: { ...dados, slug, fotoUrl } });
  } catch (e) {
    if (fotoUrl) await apagarFoto(fotoUrl);
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { erro: "Esse link já está em uso." };
    throw e;
  }
  if (fotoUrl && n.fotoUrl) await apagarFoto(n.fotoUrl);
  return pronto("Página atualizada.");
}

export async function salvarRegras(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  const { dados, erro } = ler(z.object({
    antecedenciaMin: campo.inteiro(0, 10080, "Antecedência"), diasAbertos: campo.inteiro(1, 365, "Dias abertos"), intervaloMin: campo.inteiro(5, 240, "Intervalo"),
    sinalPct: campo.inteiro(0, 100, "Sinal"), chavePix: campo.texto(140), lembreteHoras: campo.inteiro(1, 168, "Lembrete"), fuso: z.enum(FUSOS.map((x) => x[0]) as [string, ...string[]]),
  }), f);
  if (!dados) return { erro };
  if (dados.sinalPct && !dados.chavePix) return { erro: "Para pedir sinal, informe a chave Pix." };
  await db.negocio.update({ where: { id: n.id }, data: { ...dados, lembreteAtivo: f.get("lembreteAtivo") === "on" } });
  return pronto("Regras salvas.");
}

export async function conectarFidelicard(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  if (await passouDoLimite("fidelicard", 10)) return { erro: "Muitas tentativas. Espere alguns minutos." };
  try {
    const fidToken = await entrarNoFidelicard(String(f.get("email") ?? "").trim(), String(f.get("senha") ?? ""));
    const cartoes = await listarCartoes(fidToken);
    // Reconectar mantém o cartão escolhido, se ele ainda existir nessa conta.
    const c = cartoes.find((x) => x.id === n.fidCartaoId) ?? (cartoes.length === 1 ? cartoes[0] : null);
    await usarCartao(n.id, n.fidCartaoId, c, fidToken);
    return pronto(c ? `Conectado. Cartão em uso: ${c.nome}.` : cartoes.length ? "Conectado. Agora escolha o cartão." : "Conectado, mas essa conta ainda não tem cartões.");
  } catch (e) {
    if (e instanceof ErroFidelicard) return { erro: e.message };
    throw e;
  }
}
async function usarCartao(negocioId: string, anterior: string | null, c: { id: string; nome: string; slug: string } | null, fidToken?: string) {
  await db.negocio.update({ where: { id: negocioId }, data: { fidToken, fidCartaoId: c?.id ?? null, fidSlug: c?.slug ?? null, fidNome: c?.nome ?? null } });
  // O cadastro da cliente pertence ao cartão: mudou o cartão, o vínculo antigo não vale.
  if (anterior !== (c?.id ?? null)) await db.cliente.updateMany({ where: { negocioId }, data: { fidMembroId: null } });
}
export async function escolherCartao(_: Estado, f: FormData): Promise<Estado> {
  const n = await exigirNegocio();
  if (!n.fidToken) return { erro: "Conecte o Fidelicard primeiro." };
  try {
    const c = (await listarCartoes(n.fidToken)).find((x) => x.id === f.get("cartao"));
    if (!c) return { erro: "Cartão não encontrado." };
    await usarCartao(n.id, n.fidCartaoId, c);
    return pronto(`Cartão em uso: ${c.nome}.`);
  } catch (e) {
    if (e instanceof ErroFidelicard) return { erro: e.message };
    throw e;
  }
}
export async function trazerDoFidelicard(): Promise<Estado> {
  const n = await exigirNegocio();
  if (await passouDoLimite("fidelicard-trazer", 10, n.id)) return { erro: "Muitas tentativas. Espere alguns minutos." };
  try {
    const { novas, vinculadas, semTelefone } = await trazerClientes(n);
    const partes = [
      novas === 1 ? "1 cliente nova" : `${novas} clientes novas`,
      ...(vinculadas ? [vinculadas === 1 ? "1 que já estava aqui foi ligada ao cartão" : `${vinculadas} que já estavam aqui foram ligadas ao cartão`] : []),
      ...(semTelefone ? [`${semTelefone} sem telefone válido ${semTelefone === 1 ? "ficou" : "ficaram"} de fora`] : []),
    ];
    return pronto(novas || vinculadas || semTelefone ? `Pronto: ${partes.join(", ")}.` : "Tudo em dia: nenhuma cliente nova no cartão.");
  } catch (e) {
    if (e instanceof ErroFidelicard) return { erro: e.message };
    throw e;
  }
}
export async function desconectarFidelicard(): Promise<Estado> {
  const n = await exigirNegocio();
  await db.negocio.update({ where: { id: n.id }, data: { fidToken: null, fidCartaoId: null, fidSlug: null, fidNome: null } });
  await db.cliente.updateMany({ where: { negocioId: n.id }, data: { fidMembroId: null } });
  return pronto("Fidelicard desconectado.");
}
