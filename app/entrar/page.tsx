import Link from "next/link";
import { entrar } from "@/app/acoes/conta";
import { Formulario } from "@/app/componentes/formulario";
import { Campo } from "@/app/componentes/ui";
import { MARCA } from "@/app/lib/marca";

export const metadata = { title: "Entrar" };
export default function Entrar() {
  return (
    <>
    <header className="ceu px-4 py-10"><div className="mx-auto max-w-md"><Link href="/" className="marca text-5xl">{MARCA}</Link></div></header>
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="titulo">Entrar</h1>
      <Formulario acao={entrar} className="mt-6 space-y-4">
        <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" required />
        <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" required />
        <button className="botao w-full">Entrar</button>
      </Formulario>
      <p className="mt-6"><Link href="/esqueci-senha" className="font-semibold text-marca underline">Esqueci minha senha</Link></p>
      <p className="mt-3">Ainda não tem conta? <Link href="/cadastro" className="font-semibold text-marca underline">Criar agora</Link></p>
    </main>
    </>
  );
}
