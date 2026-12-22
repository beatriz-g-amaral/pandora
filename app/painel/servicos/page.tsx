import type { Material, Profissional, Servico, ServicoMaterial } from "@prisma/client";
import { salvarServico } from "@/app/acoes/cadastros";
import { Formulario } from "@/app/componentes/formulario";
import { Abrir, Campo } from "@/app/componentes/ui";
import { db } from "@/app/lib/db";
import { dinheiro, duracao, valorCampo } from "@/app/lib/formato";
import { exigirNegocio } from "@/app/lib/sessao";

type S = Servico & { profissionais: Profissional[]; materiais: ServicoMaterial[] };
function Form({ s, equipe, materiais }: { s?: S; equipe: Profissional[]; materiais: Material[] }) {
  return (
    <Formulario acao={salvarServico} limpar={!s} className="grid gap-4 sm:grid-cols-3">
      {s && <input type="hidden" name="id" value={s.id} />}
      <Campo rotulo="Nome" name="nome" defaultValue={s?.nome} required />
      <Campo rotulo="Duração em minutos" name="duracaoMin" type="number" min={5} step={5} defaultValue={s?.duracaoMin ?? 60} required />
      <Campo rotulo="Preço (R$)" name="precoCent" inputMode="decimal" defaultValue={s && valorCampo(s.precoCent)} required />
      <Campo rotulo="Descrição (opcional)" name="descricao" defaultValue={s?.descricao} className="sm:col-span-3" />
      <fieldset className="sm:col-span-3"><legend className="rotulo">Quem faz</legend><div className="flex flex-wrap gap-x-5">
        {equipe.map((p) => <label key={p.id} className="flex min-h-11 items-center gap-2"><input type="checkbox" name="profissionais" value={p.id} className="size-5 accent-marca" defaultChecked={s ? s.profissionais.some((x) => x.id === p.id) : p.ativo} />{p.nome}</label>)}
      </div></fieldset>
      {materiais.length > 0 && <fieldset className="sm:col-span-3"><legend className="rotulo">Material gasto por atendimento</legend><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {materiais.map((m) => <Campo key={m.id} rotulo={`${m.nome} (${m.unidade})`} name={`material:${m.id}`} inputMode="decimal" defaultValue={String(s?.materiais.find((x) => x.materialId === m.id)?.quantidade ?? "").replace(".", ",")} />)}
      </div></fieldset>}
      {s && <label className="flex min-h-11 items-center gap-2 sm:col-span-3"><input type="checkbox" name="ativo" className="size-5 accent-marca" defaultChecked={s.ativo} /> Disponível para agendar</label>}
      <button className="botao">Salvar serviço</button>
    </Formulario>
  );
}

export default async function Servicos() {
  const n = await exigirNegocio();
  const [lista, equipe, materiais] = await Promise.all([
    db.servico.findMany({ where: { negocioId: n.id }, orderBy: [{ ativo: "desc" }, { nome: "asc" }], include: { profissionais: true, materiais: true } }),
    db.profissional.findMany({ where: { negocioId: n.id }, orderBy: { nome: "asc" } }),
    db.material.findMany({ where: { negocioId: n.id }, orderBy: { nome: "asc" } }),
  ]);
  return (
    <>
      <h1 className="titulo">Serviços</h1>
      <Abrir titulo="Cadastrar serviço" aberto={!lista.length}><Form equipe={equipe} materiais={materiais} /></Abrir>
      <div className="space-y-3">{lista.map((s) => <Abrir key={s.id} titulo={`${s.nome}, ${duracao(s.duracaoMin)}, ${dinheiro(s.precoCent)}${s.ativo ? "" : " (pausado)"}`}><Form s={s} equipe={equipe} materiais={materiais} /></Abrir>)}</div>
    </>
  );
}
