import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { segredo } from "./segredo";

const COOKIE = "horinha_sessao";
const chave = () => new TextEncoder().encode(segredo());
const TRINTA_DIAS = 60 * 60 * 24 * 30;

export async function criarSessao(negocioId: string, versao: number) {
  const token = await new SignJWT({ negocioId, versao })
    .setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("30d").sign(chave());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: TRINTA_DIAS,
    secure: (process.env.APP_BASE_URL ?? "").startsWith("https://"),
  });
}
export async function encerrarSessao() {
  (await cookies()).delete(COOKIE);
}

export const negocioAtual = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, chave());
    const n = await db.negocio.findUnique({ where: { id: String(payload.negocioId) } });
    return n && n.sessaoVersao === (payload.versao ?? 0) ? n : null;
  } catch {
    return null;
  }
});

/** Toda página e ação do painel passa por aqui; as consultas usam sempre o id devolvido. */
export async function exigirNegocio() {
  const n = await negocioAtual();
  if (!n) redirect("/entrar");
  return n;
}
