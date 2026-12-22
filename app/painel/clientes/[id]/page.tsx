import Link from "next/link";
import { notFound } from "next/navigation";
import { salvarCliente, venderPacote } from "@/app/acoes/cadastros";
import { Formulario } from "@/app/componentes/formulario";
import { Campo, Escolha, Numero, Selo, Texto, Vazio } from "@/app/componentes/ui";
import { agora, diaCurto } from "@/app/lib/datas";
import { db } from "@/app/lib/db";
import { dinheiro, hora, telefone } from "@/app/lib/formato";
import { FORMAS } from "@/app/lib/opcoes";
import { exigirNegocio } from "@/app/lib/sessao";
import { DEDOS, lerUnhas, MAOS, mm } from "@/app/lib/unhas";

export default async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const n = await exigirNegocio();
  const [c, pacotes] = await Promise.all([
    db.cliente.findFirst({ where: { id: (await params).id, negocioId: n.id }, include: {
      agendamentos: { orderBy: [{ dia: "desc" }, { inicioMin: "desc" }], include: { servico: true, profissional: true, lancamentos: true } }, pacotes: { include: { pacote: true }, orderBy: { venceDia: "desc" } } } }),
    db.pacote.findMany({ where: { negocioId: n.id, ativo: true } }),
  ]);
  if (!c) notFound();
  const hoje = agora(n.fuso).dia;
  const visitas = c.agendamentos.filter((a) => a.status === "CONCLUIDO");
  const gasto = c.agendamentos.flatMap((a) => a.lancamentos).reduce((s, l) => s + l.valorCent, 0) + c.pacotes.reduce((s, p) => s + p.pacote.precoCent, 0);
  const unhas = lerUnhas(c.unhas);
  const medida = Object.keys(unhas).length > 0;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3"><h1 className="titulo">{c.nome}</h1><Link className="botao" href={`/painel/agenda/novo?cliente=${c.id}`}>Marcar horário</Link></div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Numero rotulo="Visitas" valor={String(visitas.length)} sub={visitas[0] && `Última em ${diaCurto(visitas[0].dia)}`} />
        <Numero rotulo="Total pago" valor={dinheiro(gasto)} />
        <Numero rotulo="Faltas" valor={String(c.agendamentos.filter((a) => a.status === "FALTOU").length)} />
      </div>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <section className="cartao">
          <h2 className="subtitulo">Ficha</h2>
          <Formulario acao={salvarCliente} className="mt-3 space-y-4">
            <input type="hidden" name="id" value={c.id} />
            <Campo rotulo="Nome" name="nome" defaultValue={c.nome} required /><Campo rotulo="WhatsApp" name="telefone" type="tel" defaultValue={telefone(c.telefone)} required />
            <Campo rotulo="Nascimento" name="nascimento" type="date" defaultValue={c.nascimento ?? ""} />
            <Texto rotulo="Preferências e observações" name="notas" defaultValue={c.notas} />
            <button className="botao">Salvar</button>
          </Formulario>
        </section>
        <section className="cartao">
          <h2 className="subtitulo">Pacotes</h2>
          {!c.pacotes.length && <Vazio>Nenhum pacote comprado.</Vazio>}
          <ul className="my-2 space-y-1">{c.pacotes.map((p) => <li key={p.id}><strong>{p.pacote.nome}</strong>: {p.usadas} de {p.total} usadas, {p.venceDia < hoje ? "venceu" : "vence"} em {diaCurto(p.venceDia)}</li>)}</ul>
          {pacotes.length ? (
            <Formulario acao={venderPacote} className="mt-3 space-y-3">
              <input type="hidden" name="clienteId" value={c.id} />
              <Escolha rotulo="Vender pacote" name="pacoteId" opcoes={pacotes.map((p) => [p.id, `${p.nome}, ${dinheiro(p.precoCent)}`])} />
              <Escolha rotulo="Forma de pagamento" name="forma" opcoes={FORMAS.map((f) => [f, f])} />
              <button className="botao-claro">Registrar venda</button>
            </Formulario>
          ) : <Link href="/painel/pacotes" className="font-semibold text-marca underline">Criar um pacote</Link>}
        </section>
      </div>
      <section className="cartao">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="subtitulo">Medidas das unhas</h2>
          <Link className="botao-claro" href={`/painel/clientes/${c.id}/unhas`}>{medida ? "Medir de novo" : "Medir pela foto"}</Link>
        </div>
        {!medida ? <Vazio>Tire uma foto da mão com uma moeda ao lado para medir.</Vazio> : (
          <>
            <table className="mt-3 w-full text-left tabular-nums">
              <thead><tr className="border-b border-linha text-sm text-suave"><th className="py-2 font-medium">Dedo</th>{MAOS.map(([k, nome]) => <th key={k} className="py-2 font-medium">{nome}</th>)}</tr></thead>
              <tbody>{DEDOS.map((d, i) => <tr key={d} className="border-b border-linha last:border-0"><th scope="row" className="py-2 font-medium">{d}</th>{MAOS.map(([k]) => <td key={k} className="py-2 font-semibold">{unhas[k + i] ? mm(unhas[k + i]) : "-"}</td>)}</tr>)}</tbody>
            </table>
            {c.unhasEm && <p className="mt-2 text-sm text-suave">Medidas salvas em {c.unhasEm.toLocaleDateString("pt-BR", { timeZone: n.fuso })}</p>}
          </>
        )}
      </section>
      <section className="cartao">
        <h2 className="subtitulo">Histórico</h2>
        {!c.agendamentos.length && <Vazio>Ainda não marcou nenhum horário.</Vazio>}
        <ul className="divide-y divide-linha">{c.agendamentos.map((a) => (
          <li key={a.id}><Link href={`/painel/agenda/${a.id}`} className="flex items-center justify-between gap-3 py-3 hover:text-marca"><span><span className="font-semibold">{a.servico.nome}</span><span className="block text-sm text-suave">{diaCurto(a.dia)} às {hora(a.inicioMin)}, com {a.profissional.nome}</span></span><Selo status={a.status} /></Link></li>
        ))}</ul>
      </section>
    </>
  );
}
