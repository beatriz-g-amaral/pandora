import type { Material } from "@prisma/client";
import { comprarMaterial, salvarMaterial } from "@/app/acoes/cadastros";
import { Formulario } from "@/app/componentes/formulario";
import { Abrir, Campo } from "@/app/componentes/ui";
import { db } from "@/app/lib/db";
import { dinheiro, valorCampo } from "@/app/lib/formato";
import { exigirNegocio } from "@/app/lib/sessao";

const num = (x: number) => x.toLocaleString("pt-BR", { maximumFractionDigits: 3, useGrouping: false });
function Form({ m }: { m?: Material }) {
  return (
    <Formulario acao={salvarMaterial} limpar={!m} className="grid grid-cols-2 gap-4 sm:grid-cols-5">
      {m && <input type="hidden" name="id" value={m.id} />}
      <Campo rotulo="Nome" name="nome" defaultValue={m?.nome} className="col-span-2 sm:col-span-1" required /><Campo rotulo="Unidade" name="unidade" placeholder="un, ml, g" defaultValue={m?.unidade} />
      <Campo rotulo="Em estoque" name="estoque" inputMode="decimal" defaultValue={m ? num(m.estoque) : ""} /><Campo rotulo="Avisar abaixo de" name="minimo" inputMode="decimal" defaultValue={m ? num(m.minimo) : ""} />
      <Campo rotulo="Custo por unidade (R$)" name="custoCent" inputMode="decimal" defaultValue={m ? valorCampo(m.custoCent) : ""} />
      <button className="botao col-span-2">Salvar material</button>
    </Formulario>
  );
}
export default async function Materiais() {
  const n = await exigirNegocio();
  const lista = await db.material.findMany({ where: { negocioId: n.id }, orderBy: { nome: "asc" } });
  return (
    <>
      <h1 className="titulo">Materiais</h1>
      <p className="max-w-[65ch] text-suave">Informe em cada serviço quanto ele gasta. Ao concluir um atendimento, o estoque baixa sozinho.</p>
      <Abrir titulo="Cadastrar material" aberto={!lista.length}><Form /></Abrir>
      {lista.map((m) => (
        <Abrir key={`${m.id}:${m.estoque}:${m.custoCent}`} titulo={`${m.nome}: ${num(m.estoque)} ${m.unidade}${m.minimo > 0 && m.estoque <= m.minimo ? " (estoque baixo)" : ""}, ${dinheiro(m.custoCent)} por ${m.unidade}`}>
          <h3 className="mb-2 font-semibold">Registrar compra</h3>
          <Formulario acao={comprarMaterial} limpar className="mb-6 flex flex-wrap items-end gap-3"><input type="hidden" name="id" value={m.id} /><Campo rotulo={`Quantidade (${m.unidade})`} name="quantidade" inputMode="decimal" required /><Campo rotulo="Total pago (R$)" name="total" inputMode="decimal" /><button className="botao-claro">Registrar compra</button></Formulario>
          <h3 className="mb-2 font-semibold">Corrigir cadastro</h3><Form m={m} />
        </Abrir>
      ))}
    </>
  );
}
