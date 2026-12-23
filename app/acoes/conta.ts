"use server";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/app/lib/db";
import { emailDisponivel, enviarEmail } from "@/app/lib/email";
import { campo, ler, type Estado } from "@/app/lib/estado";
import { passouDoLimite } from "@/app/lib/limite";
import { criarLinkDeSenha, trocarSenha } from "@/app/lib/senha";
import { criarSessao, encerrarSessao } from "@/app/lib/sessao";
import { gerarSlug, slugLivre } from "@/app/lib/slug";

const email = z.string().trim().toLowerCase().email("Informe um e-mail válido.").max(200);
const senhaNova = z.string().min(8, "A senha precisa de pelo menos 8 caracteres.").max(72, "Use até 72 caracteres na senha.");
const MUITAS = "Muitas tentativas. Espere alguns minutos.";

export async function cadastrar(_: Estado, f: FormData): Promise<Estado> {
  if (await passouDoLimite("cadastro", 10)) return { erro: MUITAS };
  const { dados, erro } = ler(z.object({
    nome: campo.nome("o nome do negócio"), responsavel: campo.nome("o seu nome"), segmento: campo.texto(60), email,
    senha: senhaNova,
  }), f);
  if (!dados) return { erro };
  if (await db.negocio.findUnique({ where: { email: dados.email } })) return { erro: "Já existe uma conta com esse e-mail." };

  let id: string;
  try {
    const n = await db.negocio.create({
      data: {
        nome: dados.nome, segmento: dados.segmento, email: dados.email,
        slug: await slugLivre(gerarSlug(dados.nome)), senha: await bcrypt.hash(dados.senha, 11),
        // Começa com a própria dona na equipe, de segunda a sábado, para o link já funcionar.
        profissionais: { create: { nome: dados.responsavel, horarios: { create: [1, 2, 3, 4, 5, 6].map((diaSemana) => ({
          diaSemana, inicioMin: 540, fimMin: 1080, pausaInicio: 720, pausaFim: 780 })) } } },
      },
    });
    id = n.id;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { erro: "Não deu para criar a conta. Tente de novo." };
    throw e;
  }
  await criarSessao(id, 0);
  redirect("/painel");
}

const HASH_FALSO = bcrypt.hashSync("senha-inexistente", 11);

export async function entrar(_: Estado, f: FormData): Promise<Estado> {
  if (await passouDoLimite("entrar", 15)) return { erro: MUITAS };
  const { dados, erro } = ler(z.object({ email, senha: z.string().min(1, "Informe a senha.").max(200) }), f);
  if (!dados) return { erro };
  if (await passouDoLimite("entrar-email", 30, dados.email)) return { erro: MUITAS };
  const n = await db.negocio.findUnique({ where: { email: dados.email } });
  const certo = await bcrypt.compare(dados.senha, n?.senha ?? HASH_FALSO);
  if (!n || !certo) return { erro: "E-mail ou senha incorretos." };
  await criarSessao(n.id, n.sessaoVersao);
  redirect("/painel");
}

export async function sair() {
  await encerrarSessao();
  redirect("/entrar");
}

export async function pedirNovaSenha(_: Estado, f: FormData): Promise<Estado> {
  if (!emailDisponivel()) return { erro: "O envio de e-mail ainda não está ligado. Fale com quem cuida do sistema." };
  if (await passouDoLimite("nova-senha", 10)) return { erro: MUITAS };
  const { dados, erro } = ler(z.object({ email }), f);
  if (!dados) return { erro };
  if (await passouDoLimite("nova-senha-email", 3, dados.email)) return { erro: MUITAS };
  // Depois da resposta: nem o texto nem a demora contam se a conta existe.
  after(async () => {
    try {
      const link = await criarLinkDeSenha(dados.email);
      if (link) await enviarEmail(dados.email, "Nova senha do Pandora",
        `Você pediu uma nova senha para o Pandora. Abra este link em até 1 hora:\n\n${link}\n\nSe não foi você, ignore este e-mail. Sua senha continua a mesma.`);
    } catch (e) {
      console.error("Falha ao enviar o e-mail de nova senha:", e instanceof Error ? e.message : "erro desconhecido");
    }
  });
  return { ok: "Se houver uma conta com esse e-mail, o link chega em alguns minutos. Olhe também o spam." };
}

export async function salvarNovaSenha(_: Estado, f: FormData): Promise<Estado> {
  if (await passouDoLimite("salvar-senha", 15)) return { erro: MUITAS };
  const { dados, erro } = ler(z.object({ token: z.string().max(100), senha: senhaNova, repetir: z.string() }), f);
  if (!dados) return { erro };
  if (dados.senha !== dados.repetir) return { erro: "As duas senhas precisam ser iguais." };
  const n = await trocarSenha(dados.token, dados.senha);
  if (!n) return { erro: "Esse link venceu ou já foi usado. Peça outro." };
  await criarSessao(n.id, n.sessaoVersao);
  redirect("/painel");
}
