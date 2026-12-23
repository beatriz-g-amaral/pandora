import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { enderecoDoSite } from "./whatsapp";

// No banco fica só o hash: quem ler o banco ou uma cópia não consegue usar o link.
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const valido = (token: string) => ({ resetHash: hash(token), resetExpira: { gt: new Date() } });

/** Link de 1 hora. Um pedido novo invalida o anterior. Devolve null se a conta não existe. */
export async function criarLinkDeSenha(email: string) {
  const token = randomBytes(32).toString("base64url");
  const { count } = await db.negocio.updateMany({
    where: { email }, data: { resetHash: hash(token), resetExpira: new Date(Date.now() + 60 * 60_000) } });
  return count ? `${enderecoDoSite()}/nova-senha?token=${token}` : null;
}
export const linkValido = async (token: string) => Boolean(await db.negocio.count({ where: valido(token) }));

/** Troca a senha, gasta o link e derruba as sessões abertas. */
export async function trocarSenha(token: string, senha: string) {
  const n = await db.negocio.findFirst({ where: valido(token), select: { id: true } });
  if (!n) return null;
  const { count } = await db.negocio.updateMany({
    where: { id: n.id, ...valido(token) },
    data: { senha: await bcrypt.hash(senha, 11), resetHash: null, resetExpira: null, sessaoVersao: { increment: 1 } } });
  return count ? db.negocio.findUniqueOrThrow({ where: { id: n.id }, select: { id: true, sessaoVersao: true } }) : null;
}
