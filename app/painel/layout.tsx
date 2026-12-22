import Link from "next/link";
import { sair } from "@/app/acoes/conta";
import { MARCA } from "@/app/lib/marca";
import { exigirNegocio } from "@/app/lib/sessao";
import { Menu } from "./menu";

export const metadata = { title: "Painel" };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const n = await exigirNegocio();
  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[15rem_1fr]">
      <aside className="bg-tinta text-white">
        <div className="lg:sticky lg:top-0 lg:p-4">
          <div className="flex items-center justify-between gap-3 px-4 py-3 lg:block lg:px-2">
            <Link href="/painel" className="marca text-3xl">{MARCA}</Link>
            <p className="truncate text-sm text-white/75 lg:mt-1">{n.nome}</p>
          </div>
          <Menu />
          <form action={sair} className="hidden px-3 pt-4 lg:block"><button className="text-sm font-medium text-white/75 underline">Sair</button></form>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-8">{children}</main>
    </div>
  );
}
