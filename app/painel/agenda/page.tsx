import Link from "next/link";
import { Selo, Vazio } from "@/app/componentes/ui";
import { agora, diaLongo, diaSemana, diaValido, SEMANA, somarDias } from "@/app/lib/datas";
import { db } from "@/app/lib/db";
import { hora } from "@/app/lib/formato";
import { exigirNegocio } from "@/app/lib/sessao";

export default async function Agenda({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const n = await exigirNegocio();
  const hoje = agora(n.fuso).dia;
  const pedido = String((await searchParams).dia ?? "");
  const dia = diaValido(pedido) ? pedido : hoje;
  const semana = Array.from({ length: 7 }, (_, i) => somarDias(dia, i - diaSemana(dia)));
  const [contagem, todos] = await Promise.all([
    db.agendamento.groupBy({ by: ["dia"], where: { negocioId: n.id, dia: { gte: semana[0], lte: semana[6] }, status: { not: "CANCELADO" } }, _count: true }),
    db.profissional.findMany({ where: { negocioId: n.id }, orderBy: { nome: "asc" }, include: {
      bloqueios: { where: { dia } }, horarios: { where: { diaSemana: diaSemana(dia) } },
      agendamentos: { where: { dia, status: { not: "CANCELADO" } }, include: { cliente: true, servico: true } } } }),
  ]);
  const equipe = todos.filter((p) => p.ativo || p.agendamentos.length);
  const total = Object.fromEntries(contagem.map((c) => [c.dia, c._count]));
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="titulo first-letter:uppercase">{diaLongo(dia)}</h1>
        <Link href={`/painel/agenda/novo?dia=${dia}`} className="botao">Novo atendimento</Link>
      </div>
      <nav aria-label="Semana" className="space-y-2">
        <div className="flex items-center justify-between">
          <Link className="botao-claro" href={`?dia=${somarDias(dia, -7)}`} aria-label="Semana anterior">←</Link>
          <Link className="font-semibold text-marca underline" href="?">Ir para hoje</Link>
          <Link className="botao-claro" href={`?dia=${somarDias(dia, 7)}`} aria-label="Próxima semana">→</Link>
        </div>
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {semana.map((d) => (
            <Link key={d} href={`?dia=${d}`} aria-current={d === dia ? "date" : undefined} className={`rounded-xl py-2 text-center ${d === dia ? "bg-marca text-white" : "bg-white hover:bg-menta"} ${d === hoje && d !== dia ? "ring-2 ring-marca" : ""}`}>
              <span className="block text-xs">{SEMANA[diaSemana(d)].slice(0, 3)}</span>
              <span className="block font-titulo text-lg font-bold">{Number(d.slice(8))}</span>
              <span className="block h-4 text-xs">{total[d] ? `${total[d]}` : ""}<span className="sr-only"> atendimentos</span></span>
            </Link>
          ))}
        </div>
      </nav>
      <div className="grid items-start gap-4 md:grid-cols-2">
        {equipe.map((p) => {
          const itens = [...p.agendamentos.map((a) => ({ i: a.inicioMin, a, b: null })), ...p.bloqueios.map((b) => ({ i: b.inicioMin, a: null, b }))].sort((x, y) => x.i - y.i);
          const h = p.horarios[0];
          return (
            <section key={p.id} className="cartao">
              <h2 className="subtitulo">{p.nome}</h2>
              <p className="text-sm text-suave">{h ? `${hora(h.inicioMin)} às ${hora(h.fimMin)}` : "Não atende nesse dia"}</p>
              {!itens.length && <Vazio>Nada marcado.</Vazio>}
              <ul className="mt-3 space-y-2">
                {itens.map(({ a, b }) => a ? (
                  <li key={a.id}><Link href={`/painel/agenda/${a.id}`} className="flex gap-3 rounded-xl border border-linha p-3 hover:border-marca">
                    <span className="font-titulo font-bold tabular-nums">{hora(a.inicioMin)}<span className="block text-sm font-normal text-suave">{hora(a.fimMin)}</span></span>
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{a.cliente.nome}</span><span className="block truncate text-sm text-suave">{a.servico.nome}</span></span>
                    <span><Selo status={a.status} /></span>
                  </Link></li>
                ) : b && <li key={b.id} className="rounded-xl bg-[#e3e1de] p-3 text-suave">{hora(b.inicioMin)} às {hora(b.fimMin)}: {b.motivo || "bloqueado"}</li>)}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
