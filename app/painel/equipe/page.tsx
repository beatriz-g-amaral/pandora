import type { Bloqueio, Horario, Profissional } from "@prisma/client";
import { criarBloqueio, removerBloqueio, salvarProfissional } from "@/app/acoes/cadastros";
import { BotaoAcao, Formulario } from "@/app/componentes/formulario";
import { Abrir, Campo } from "@/app/componentes/ui";
import { agora, diaCurto, SEMANA } from "@/app/lib/datas";
import { db } from "@/app/lib/db";
import { hora, telefone } from "@/app/lib/formato";
import { exigirNegocio } from "@/app/lib/sessao";

type P = Profissional & { horarios: Horario[]; bloqueios: Bloqueio[] };
function Form({ p }: { p?: P }) {
  return (
    <Formulario acao={salvarProfissional} limpar={!p} className="space-y-4">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome" name="nome" defaultValue={p?.nome} required />
        <Campo rotulo="Comissão (%)" name="comissaoPct" type="number" min={0} max={100} defaultValue={p?.comissaoPct ?? 0} required />
        <Campo rotulo="WhatsApp para avisos" name="telefone" type="tel" defaultValue={telefone(p?.telefone ?? "")} dica="Recebe os horários novos e cancelados. Vazio usa o WhatsApp do negócio." />
      </div>
      <fieldset><legend className="rotulo">Expediente</legend>
        <div className="divide-y divide-linha">
          {SEMANA.map((dia, d) => {
            const h = p?.horarios.find((x) => x.diaSemana === d);
            const aberto = p ? !!h : d >= 1 && d <= 5;
            const v = (x: number | null | undefined, padrao: string) => (h ? (x == null ? "" : hora(x)) : padrao);
            return (
              <div key={d} className="flex flex-wrap items-end gap-3 py-3">
                <label className="flex min-h-11 w-28 items-center gap-2 font-medium"><input type="checkbox" name={`aberto${d}`} defaultChecked={aberto} className="size-5 accent-marca" />{dia}</label>
                {([["de", "Das", v(h?.inicioMin, "09:00")], ["ate", "às", v(h?.fimMin, "18:00")], ["pausaDe", "Pausa das", v(h?.pausaInicio, "12:00")], ["pausaAte", "às", v(h?.pausaFim, "13:00")]] as const).map(([c, r, val]) => (
                  <label key={c} className="w-[7.5rem]"><span className="block text-sm text-suave">{r}</span><input type="time" name={c + d} defaultValue={val} className="entrada" /></label>
                ))}
              </div>
            );
          })}
        </div>
      </fieldset>
      {p && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="ativo" className="size-5 accent-marca" defaultChecked={p.ativo} /> Atendendo (aparece no link)</label>}
      <button className="botao">Salvar</button>
    </Formulario>
  );
}

export default async function Equipe() {
  const n = await exigirNegocio();
  const hoje = agora(n.fuso).dia;
  const lista = await db.profissional.findMany({ where: { negocioId: n.id }, orderBy: [{ ativo: "desc" }, { nome: "asc" }], include: { horarios: true, bloqueios: { where: { dia: { gte: hoje } }, orderBy: { dia: "asc" } } } });
  return (
    <>
      <h1 className="titulo">Equipe</h1>
      <Abrir titulo="Adicionar profissional"><Form /></Abrir>
      {lista.map((p) => (
        <Abrir key={p.id} titulo={`${p.nome}${p.comissaoPct ? `, ${p.comissaoPct}% de comissão` : ""}${p.ativo ? "" : " (pausada)"}`}>
          <Form p={p} />
          <h3 className="subtitulo mt-8">Folgas e bloqueios</h3>
          <ul className="my-2 space-y-2">{p.bloqueios.map((b) => <li key={b.id} className="flex items-center justify-between gap-3"><span>{diaCurto(b.dia)}, {hora(b.inicioMin)} às {hora(b.fimMin)} {b.motivo && `(${b.motivo})`}</span><BotaoAcao acao={removerBloqueio} dados={{ id: b.id }}>Remover</BotaoAcao></li>)}</ul>
          <Formulario acao={criarBloqueio} limpar className="grid grid-cols-2 items-end gap-3 sm:grid-cols-5">
            <input type="hidden" name="profissionalId" value={p.id} />
            <Campo rotulo="Data" name="dia" type="date" min={hoje} required /><Campo rotulo="Das" name="de" type="time" defaultValue="00:00" required /><Campo rotulo="Às" name="ate" type="time" defaultValue="23:59" required /><Campo rotulo="Motivo" name="motivo" />
            <button className="botao-claro">Bloquear</button>
          </Formulario>
        </Abrir>
      ))}
    </>
  );
}
