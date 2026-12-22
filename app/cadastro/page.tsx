import Link from "next/link";
import { cadastrar } from "@/app/acoes/conta";
import { Formulario } from "@/app/componentes/formulario";
import { Campo } from "@/app/componentes/ui";
import { MARCA } from "@/app/lib/marca";

export const metadata = { title: "Criar conta" };
export default function Cadastro() {
  return (
    <>
    <header className="ceu px-4 py-10"><div className="mx-auto max-w-md"><Link href="/" className="marca text-5xl">{MARCA}</Link></div></header>
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="titulo">Criar minha agenda</h1>
      <Formulario acao={cadastrar} className="mt-6 space-y-4">
        <Campo rotulo="Nome do negócio" name="nome" required />
        <Campo rotulo="Seu nome" name="responsavel" autoComplete="name" required />
        <Campo rotulo="O que você faz" name="segmento" placeholder="Manicure, barbearia, massagem..." />
        <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" required />
        <Campo rotulo="Senha" name="senha" type="password" autoComplete="new-password" minLength={8} dica="Pelo menos 8 caracteres." required />
        <button className="botao w-full">Criar conta</button>
      </Formulario>
      <p className="mt-6">Já tem conta? <Link href="/entrar" className="font-semibold text-marca underline">Entrar</Link></p>
    </main>
    </>
  );
}
