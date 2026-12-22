import Link from "next/link";
import { Copiar } from "@/app/componentes/formulario";
import { Meta, Selo, Vazio } from "@/app/componentes/ui";
import { agora, diaLongo } from "@/app/lib/datas";
import { db } from "@/app/lib/db";
import { dinheiro, hora } from "@/app/lib/formato";
import { exigirNegocio } from "@/app/lib/sessao";
import { enderecoDoSite } from "@/app/lib/whatsapp";

export default async function Hoje() {
  const n = await exigirNegocio();
  const { dia } = agora(n.fuso);
  const [lista, servicos, mes, materiais, sinais] = await Promise.all([
    db.agendamento.findMany({ where: { negocioId: n.id, dia, status: { not: "CANCELADO" } }, orderBy: { inicioMin: "asc" }, include: { cliente: true, servico: true, profissional: true } }),
    db.servico.count({ where: { negocioId: n.id } }),
    db.lancamento.aggregate({ where: { negocioId: n.id, tipo: "ENTRADA", dia: { startsWith: dia.slice(0, 7) } }, _sum: { valorCent: true } }),
    db.material.findMany({ where: { negocioId: n.id } }),
    db.agendamento.count({ where: { negocioId: n.id, dia: { gte: dia }, sinalCent: { gt: 0 }, sinalPago: false, status: { in: ["AGENDADO", "CONFIRMADO"] } } }),
  ]);
  const recebido = mes._sum.valorCent ?? 0;
  const faltando = materiais.filter((m) => m.minimo > 0 && m.estoque <= m.minimo);
  const link = `${enderecoDoSite()}/${n.slug}`;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="titulo first-letter:uppercase">{diaLongo(dia)}</h1>
        <Link href="/painel/agenda/novo" className="botao">Novo atendimento</Link>
      </div>
      {!servicos && (
        <section className="rounded-2xl bg-sol p-5">
          <h2 className="subtitulo">Falta cadastrar seus serviços</h2>
          <p className="mt-1">O seu link só mostra horários depois do primeiro serviço.</p>
          <Link href="/painel/servicos" className="botao mt-3">Cadastrar serviço</Link>
        </section>
      )}
      <section className="cartao">
        <h2 className="subtitulo">Atendimentos de hoje</h2>
        {!lista.length && <Vazio>Nenhum atendimento marcado para hoje.</Vazio>}
        <ul className="mt-2 divide-y divide-linha">
          {lista.map((a) => (
            <li key={a.id}><Link href={`/painel/agenda/${a.id}`} className="flex items-center gap-4 py-3 hover:text-marca">
              <span className="font-titulo text-lg font-bold tabular-nums">{hora(a.inicioMin)}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{a.cliente.nome}</span><span className="block truncate text-sm text-suave">{a.servico.nome} com {a.profissional.nome}</span></span>
              <Selo status={a.status} />
            </Link></li>
          ))}
        </ul>
      </section>
      <section className="cartao">
        <h2 className="subtitulo">Recebido no mês: {dinheiro(recebido)}</h2>
        {n.metaCent ? <><p className="mb-2 text-suave">{recebido >= n.metaCent ? "Meta batida." : `Faltam ${dinheiro(n.metaCent - recebido)} para a meta de ${dinheiro(n.metaCent)}.`}</p><Meta feito={recebido} meta={n.metaCent} /></>
          : <p><Link href="/painel/financeiro" className="font-semibold text-marca underline">Definir uma meta</Link></p>}
      </section>
      {(sinais > 0 || faltando.length > 0) && (
        <section className="cartao space-y-1">
          <h2 className="subtitulo">Para resolver</h2>
          {sinais > 0 && <p>{sinais === 1 ? "1 atendimento espera" : `${sinais} atendimentos esperam`} o sinal.</p>}
          {faltando.length > 0 && <p>Estoque baixo: {faltando.map((m) => m.nome).join(", ")}. <Link className="font-semibold text-marca underline" href="/painel/materiais">Ver materiais</Link></p>}
        </section>
      )}
      <section className="cartao">
        <h2 className="subtitulo">Seu link de agendamento</h2>
        <div className="mt-2 flex flex-wrap items-center gap-3"><a href={`/${n.slug}`} target="_blank" className="break-all font-semibold text-marca underline">{link}</a><Copiar texto={link} /></div>
      </section>
    </>
  );
}
