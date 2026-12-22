import Link from "next/link";
import { salvarCliente } from "@/app/acoes/cadastros";
import { Formulario } from "@/app/componentes/formulario";
import { Abrir, Campo, Texto, Vazio } from "@/app/componentes/ui";
import { db } from "@/app/lib/db";
import { digitos, telefone } from "@/app/lib/formato";
import { exigirNegocio } from "@/app/lib/sessao";

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const n = await exigirNegocio();
  const q = String((await searchParams).q ?? "").trim();
  const d = digitos(q);
  const lista = await db.cliente.findMany({
    where: { negocioId: n.id, OR: q ? [{ nome: { contains: q } }, ...(d ? [{ telefone: { contains: d } }] : [])] : undefined },
    orderBy: { nome: "asc" }, take: 200, include: { _count: { select: { agendamentos: { where: { status: "CONCLUIDO" } } } } },
  });
  return (
    <>
      <h1 className="titulo">Clientes</h1>
      <Abrir titulo="Cadastrar cliente">
        <Formulario acao={salvarCliente} limpar className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Nome" name="nome" required /><Campo rotulo="WhatsApp" name="telefone" type="tel" required />
          <Campo rotulo="Nascimento (opcional)" name="nascimento" type="date" />
          <div className="sm:col-span-2"><Texto rotulo="Preferências e observações" name="notas" /></div>
          <button className="botao">Salvar cliente</button>
        </Formulario>
      </Abrir>
      <form className="flex items-end gap-2"><Campo rotulo="Buscar por nome ou telefone" name="q" type="search" defaultValue={q} className="flex-1" /><button className="botao-claro">Buscar</button></form>
      <ul className="cartao divide-y divide-linha py-1!">
        {!lista.length && <li><Vazio>{q ? "Ninguém encontrado com essa busca." : "Quem marcar horário aparece aqui sozinha."}</Vazio></li>}
        {lista.map((c) => (
          <li key={c.id}><Link href={`/painel/clientes/${c.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-marca">
            <span className="min-w-0"><span className="block truncate font-semibold">{c.nome}</span><span className="text-sm text-suave">{telefone(c.telefone)}</span></span>
            <span className="shrink-0 text-sm text-suave">{c._count.agendamentos === 1 ? "1 visita" : `${c._count.agendamentos} visitas`}</span>
          </Link></li>
        ))}
      </ul>
      {lista.length === 200 && <p className="text-suave">Mostrando 200 clientes. Use a busca para achar as outras.</p>}
    </>
  );
}
