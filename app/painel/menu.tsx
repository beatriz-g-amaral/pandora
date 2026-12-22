"use client";
import { Banknote, Calendar, House, Images, Package, Ruler, Scissors, Settings, Ticket, Users, UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  ["/painel", "Hoje", House], ["/painel/agenda", "Agenda", Calendar], ["/painel/clientes", "Clientes", Users], ["/painel/unhas", "Medir unhas", Ruler],
  ["/painel/financeiro", "Financeiro", Banknote], ["/painel/servicos", "Serviços", Scissors], ["/painel/equipe", "Equipe", UsersRound],
  ["/painel/pacotes", "Pacotes", Ticket], ["/painel/materiais", "Materiais", Package], ["/painel/galeria", "Galeria", Images], ["/painel/ajustes", "Ajustes", Settings],
] as const;

export function Menu() {
  const aqui = usePathname();
  return (
    <nav aria-label="Painel" className="flex gap-1 overflow-x-auto px-3 pb-2 lg:mt-4 lg:flex-col lg:px-0">
      {ITENS.map(([href, nome, Icone]) => {
        const ativo = href === "/painel" ? aqui === href : aqui.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={ativo ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 font-medium ${ativo ? "bg-sol text-tinta" : "text-white/80 hover:text-white"}`}>
            <Icone size={18} aria-hidden /> {nome}
          </Link>
        );
      })}
    </nav>
  );
}
