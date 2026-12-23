import Link from "next/link";
import { pedirNovaSenha } from "@/app/acoes/conta";
import { Formulario } from "@/app/componentes/formulario";
import { Campo } from "@/app/componentes/ui";
import { MARCA } from "@/app/lib/marca";

export const metadata = { title: "Esqueci minha senha" };
export default function EsqueciSenha() {
  return (
    <>
    <header className="ceu px-4 py-10"><div className="mx-auto max-w-md"><Link href="/" className="marca text-5xl">{MARCA}</Link></div></header>
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="titulo">Esqueci minha senha</h1>
      <p className="mt-2 text-suave">Enviamos um link para o e-mail da sua conta. Ele vale por 1 hora.</p>
      <Formulario acao={pedirNovaSenha} className="mt-6 space-y-4">
        <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" required />
        <button className="botao w-full">Enviar link</button>
      </Formulario>
      <p className="mt-6"><Link href="/entrar" className="font-semibold text-marca underline">Voltar para entrar</Link></p>
    </main>
    </>
  );
}
