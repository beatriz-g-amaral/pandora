import { customAlphabet } from "nanoid";
import { db } from "./db";

export const RESERVADOS = ["painel", "entrar", "cadastro", "esqueci-senha", "nova-senha", "api", "a", "fotos", "admin", "ajuda", "termos", "privacidade", "precos", "favicon"];
const sufixo = customAlphabet("abcdefghjkmnpqrstuvwxyz23456789", 4);

export const gerarSlug = (nome: string) =>
  nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

export async function slugLivre(desejado: string) {
  const ok = desejado.length >= 3 && !RESERVADOS.includes(desejado) &&
    !(await db.negocio.findUnique({ where: { slug: desejado } }));
  return ok ? desejado : `${desejado || "agenda"}-${sufixo()}`;
}
