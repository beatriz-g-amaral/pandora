"use server";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/app/lib/db";
import { campo, ler, type Estado } from "@/app/lib/estado";
import { passouDoLimite } from "@/app/lib/limite";
import { criarSessao, encerrarSessao } from "@/app/lib/sessao";
import { gerarSlug, slugLivre } from "@/app/lib/slug";

const email = z.string().trim().toLowerCase().email("Informe um e-mail válido.").max(200);
const MUITAS = "Muitas tentativas. Espere alguns minutos.";

export async function cadastrar(_: Estado, f: FormData): Promise<Estado> {
  if (await passouDoLimite("cadastro", 10)) return { erro: MUITAS };
  const { dados, erro } = ler(z.object({
    nome: campo.nome("o nome do negócio"), responsavel: campo.nome("o seu nome"), segmento: campo.texto(60), email,
    senha: z.string().min(8, "A senha precisa de pelo menos 8 caracteres.").max(72, "Use até 72 caracteres na senha."),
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
  await criarSessao(id);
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
  await criarSessao(n.id);
  redirect("/painel");
}

export async function sair() {
  await encerrarSessao();
  redirect("/entrar");
}
