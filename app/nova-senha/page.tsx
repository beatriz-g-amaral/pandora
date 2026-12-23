import type { Metadata } from "next";
import Link from "next/link";
import { salvarNovaSenha } from "@/app/acoes/conta";
import { Formulario } from "@/app/componentes/formulario";
import { Campo } from "@/app/componentes/ui";
import { MARCA } from "@/app/lib/marca";
import { linkValido } from "@/app/lib/senha";

export const metadata: Metadata = { title: "Nova senha", referrer: "no-referrer", robots: { index: false } };
export default async function NovaSenha({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  const ok = typeof token === "string" && await linkValido(token);
  return (
    <>
    <header className="ceu px-4 py-10"><div className="mx-auto max-w-md"><Link href="/" className="marca text-5xl">{MARCA}</Link></div></header>
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="titulo">Nova senha</h1>
      {ok ? <Formulario acao={salvarNovaSenha} className="mt-6 space-y-4">
        <input type="hidden" name="token" value={token} />
        <Campo rotulo="Nova senha" name="senha" type="password" autoComplete="new-password" minLength={8} dica="Pelo menos 8 caracteres." required />
        <Campo rotulo="Repita a nova senha" name="repetir" type="password" autoComplete="new-password" minLength={8} required />
        <button className="botao w-full">Salvar e entrar</button>
      </Formulario> : <p className="mt-4">Esse link venceu ou já foi usado. <Link href="/esqueci-senha" className="font-semibold text-marca underline">Pedir outro link</Link></p>}
    </main>
    </>
  );
}
