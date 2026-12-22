import Link from "next/link";
import { lancar, removerLancamento, salvarMeta } from "@/app/acoes/cadastros";
import { BotaoAcao, Formulario } from "@/app/componentes/formulario";
import { Abrir, Campo, Escolha, Meta, Numero, Vazio } from "@/app/componentes/ui";
import { agora, diaCurto, mesLongo, somarMes } from "@/app/lib/datas";
import { db } from "@/app/lib/db";
import { dinheiro, valorCampo } from "@/app/lib/formato";
import { FORMAS } from "@/app/lib/opcoes";
import { exigirNegocio } from "@/app/lib/sessao";

export default async function Financeiro({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const n = await exigirNegocio();
  const hoje = agora(n.fuso).dia;
  const pedido = String((await searchParams).mes ?? "");
  const mes = /^\d{4}-(0[1-9]|1[0-2])$/.test(pedido) ? pedido : hoje.slice(0, 7);
  const [lista, feitos] = await Promise.all([
    db.lancamento.findMany({ where: { negocioId: n.id, dia: { startsWith: mes } }, orderBy: [{ dia: "desc" }, { id: "desc" }] }),
    db.agendamento.findMany({ where: { negocioId: n.id, status: "CONCLUIDO", dia: { startsWith: mes } }, include: { profissional: true } }),
  ]);
  const soma = (t: string) => lista.filter((l) => l.tipo === t).reduce((s, l) => s + l.valorCent, 0);
  const entradas = soma("ENTRADA"), saidas = soma("SAIDA");
  const comissoes = new Map<string, { nome: string; qtd: number; cent: number }>();
  for (const a of feitos) {
    const c = comissoes.get(a.profissionalId) ?? { nome: a.profissional.nome, qtd: 0, cent: 0 };
    c.qtd++; c.cent += a.comissaoCent; comissoes.set(a.profissionalId, c);
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo first-letter:uppercase">{mesLongo(mes)}</h1>
        <div className="flex gap-2"><Link className="botao-claro" href={`?mes=${somarMes(mes, -1)}`} aria-label="Mês anterior">←</Link><Link className="botao-claro" href={`?mes=${somarMes(mes, 1)}`} aria-label="Próximo mês">→</Link><a className="botao-claro" href={`/painel/financeiro/csv?mes=${mes}`}>Baixar planilha</a></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Numero rotulo="Entradas" valor={dinheiro(entradas)} /><Numero rotulo="Gastos" valor={dinheiro(saidas)} />
        <Numero rotulo="Lucro" valor={dinheiro(entradas - saidas)} sub="Entradas menos gastos lançados" />
      </div>
      <section className="cartao">
        <h2 className="subtitulo">Meta mensal</h2>
        {n.metaCent > 0 && <div className="my-3"><p className="mb-2">{dinheiro(entradas)} de {dinheiro(n.metaCent)}</p><Meta feito={entradas} meta={n.metaCent} /></div>}
        <Formulario acao={salvarMeta} className="mt-2 flex flex-wrap items-end gap-3"><Campo rotulo="Quanto quer receber por mês (R$)" name="metaCent" inputMode="decimal" defaultValue={n.metaCent ? valorCampo(n.metaCent) : ""} /><button className="botao-claro">Salvar meta</button></Formulario>
      </section>
      <Abrir titulo="Lançar gasto ou entrada">
        <Formulario acao={lancar} limpar className="grid gap-4 sm:grid-cols-3">
          <Escolha rotulo="Tipo" name="tipo" opcoes={[["SAIDA", "Gasto"], ["ENTRADA", "Entrada"]]} />
          <Campo rotulo="Valor (R$)" name="valorCent" inputMode="decimal" required /><Campo rotulo="Data" name="dia" type="date" defaultValue={hoje} required />
          <Campo rotulo="Descrição" name="descricao" required /><Campo rotulo="Categoria" name="categoria" placeholder="Aluguel, comissão, luz..." />
          <Escolha rotulo="Forma" name="forma" opcoes={FORMAS.map((f) => [f, f])} />
          <button className="botao">Lançar</button>
        </Formulario>
      </Abrir>
      <section className="cartao">
        <h2 className="subtitulo">Comissões do mês</h2>
        <p className="text-suave">Calculadas nos atendimentos concluídos. Quando pagar, lance como gasto.</p>
        {!comissoes.size && <Vazio>Nenhum atendimento concluído nesse mês.</Vazio>}
        <ul className="mt-2">{[...comissoes].map(([id, c]) => <li key={id} className="flex justify-between py-1"><span>{c.nome} ({c.qtd === 1 ? "1 atendimento" : `${c.qtd} atendimentos`})</span><strong className="tabular-nums">{dinheiro(c.cent)}</strong></li>)}</ul>
        {feitos.length > 0 && <p className="mt-2 border-t border-linha pt-2">Material usado nos atendimentos: {dinheiro(feitos.reduce((s, a) => s + a.custoCent, 0))}</p>}
      </section>
      <section className="cartao">
        <h2 className="subtitulo">Lançamentos</h2>
        {!lista.length && <Vazio>Nada lançado nesse mês.</Vazio>}
        <ul className="divide-y divide-linha">{lista.map((l) => (
          <li key={l.id} className="flex items-center gap-3 py-3"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{l.descricao}</span><span className="text-sm text-suave">{[diaCurto(l.dia), l.categoria, l.forma].filter(Boolean).join(", ")}</span></span>
            <strong className={`tabular-nums ${l.tipo === "SAIDA" ? "text-erro" : "text-marca"}`}>{l.tipo === "SAIDA" ? "−" : "+"}{dinheiro(l.valorCent)}</strong>
            {!l.agendamentoId && <BotaoAcao acao={removerLancamento} dados={{ id: l.id }} confirmar="Remover esse lançamento?" className="text-sm font-medium text-suave underline">Remover</BotaoAcao>}</li>
        ))}</ul>
      </section>
    </>
  );
}
