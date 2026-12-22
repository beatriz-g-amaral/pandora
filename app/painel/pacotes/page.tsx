import Link from "next/link";
import { alternarPacote, salvarPacote } from "@/app/acoes/cadastros";
import { BotaoAcao, Formulario } from "@/app/componentes/formulario";
import { Abrir, Campo, Escolha, Vazio } from "@/app/componentes/ui";
import { db } from "@/app/lib/db";
import { dinheiro } from "@/app/lib/formato";
import { exigirNegocio } from "@/app/lib/sessao";

export default async function Pacotes() {
  const n = await exigirNegocio();
  const [lista, servicos] = await Promise.all([
    db.pacote.findMany({ where: { negocioId: n.id }, include: { servico: true, _count: { select: { vendas: true } } }, orderBy: [{ ativo: "desc" }, { nome: "asc" }] }),
    db.servico.findMany({ where: { negocioId: n.id, ativo: true }, orderBy: { nome: "asc" } }),
  ]);
  return (
    <>
      <h1 className="titulo">Pacotes</h1>
      <p className="max-w-[65ch] text-suave">Venda várias sessões de uma vez. A venda é feita na ficha da cliente, e cada visita desconta uma sessão.</p>
      {servicos.length ? <Abrir titulo="Criar pacote" aberto={!lista.length}>
        <Formulario acao={salvarPacote} limpar className="grid gap-4 sm:grid-cols-3">
          <Campo rotulo="Nome" name="nome" placeholder="4 manutenções" required /><Escolha rotulo="Serviço" name="servicoId" opcoes={servicos.map((s) => [s.id, s.nome])} />
          <Campo rotulo="Sessões" name="sessoes" type="number" min={1} defaultValue={4} required /><Campo rotulo="Preço do pacote (R$)" name="precoCent" inputMode="decimal" required /><Campo rotulo="Validade em dias" name="validadeDias" type="number" min={1} defaultValue={90} required />
          <button className="botao self-end">Criar pacote</button>
        </Formulario></Abrir> : <Vazio><Link href="/painel/servicos" className="font-semibold text-marca underline">Cadastre um serviço</Link> para criar pacotes.</Vazio>}
      <ul className="space-y-3">{lista.map((p) => (
        <li key={p.id} className="cartao flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">{p.nome}{!p.ativo && " (pausado)"}</p><p className="text-suave">{p.sessoes === 1 ? "1 sessão" : `${p.sessoes} sessões`} de {p.servico.nome}, {dinheiro(p.precoCent)}, válido por {p.validadeDias} dias. Vendidos: {p._count.vendas}.</p></div><BotaoAcao acao={alternarPacote} dados={{ id: p.id }}>{p.ativo ? "Pausar" : "Reativar"}</BotaoAcao></li>
      ))}</ul>
    </>
  );
}
