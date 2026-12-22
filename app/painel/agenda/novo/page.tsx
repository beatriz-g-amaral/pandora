import Link from "next/link";
import { agendarManual } from "@/app/acoes/agenda";
import { Formulario } from "@/app/componentes/formulario";
import { Campo, Escolha, Texto } from "@/app/componentes/ui";
import { agora, diaValido } from "@/app/lib/datas";
import { db } from "@/app/lib/db";
import { dinheiro, duracao, telefone } from "@/app/lib/formato";
import { exigirNegocio } from "@/app/lib/sessao";

export default async function Novo({ searchParams }: { searchParams: Promise<{ dia?: string; cliente?: string }> }) {
  const n = await exigirNegocio();
  const q = await searchParams;
  const [servicos, equipe, cliente] = await Promise.all([
    db.servico.findMany({ where: { negocioId: n.id, ativo: true }, orderBy: { nome: "asc" } }),
    db.profissional.findMany({ where: { negocioId: n.id, ativo: true }, orderBy: { nome: "asc" } }),
    q.cliente ? db.cliente.findFirst({ where: { id: String(q.cliente), negocioId: n.id } }) : null,
  ]);
  if (!servicos.length) return <><h1 className="titulo">Novo atendimento</h1><p>Cadastre um serviço antes de marcar.</p><Link href="/painel/servicos" className="botao">Cadastrar serviço</Link></>;
  return (
    <>
      <h1 className="titulo">Novo atendimento</h1>
      <Formulario acao={agendarManual} className="cartao grid max-w-2xl gap-4 sm:grid-cols-2">
        <Campo rotulo="Cliente" name="nome" defaultValue={cliente?.nome} required />
        <Campo rotulo="WhatsApp" name="telefone" type="tel" defaultValue={cliente ? telefone(cliente.telefone) : ""} dica="Se já estiver cadastrada, usamos a ficha dela." required />
        <Escolha rotulo="Serviço" name="servicoId" opcoes={servicos.map((s) => [s.id, `${s.nome} (${duracao(s.duracaoMin)}, ${dinheiro(s.precoCent)})`])} required />
        <Escolha rotulo="Profissional" name="profissionalId" opcoes={equipe.map((p) => [p.id, p.nome])} required />
        <Campo rotulo="Data" name="dia" type="date" defaultValue={diaValido(String(q.dia ?? "")) ? q.dia : agora(n.fuso).dia} required />
        <Campo rotulo="Horário" name="inicio" type="time" required />
        <div className="sm:col-span-2"><Texto rotulo="Observação (opcional)" name="observacao" maxLength={300} /></div>
        <button className="botao sm:col-span-2">Marcar</button>
      </Formulario>
    </>
  );
}
