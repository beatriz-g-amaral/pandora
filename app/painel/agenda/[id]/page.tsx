import Link from "next/link";
import { notFound } from "next/navigation";
import { carimbarDeNovo, mudarStatus, receberSinal } from "@/app/acoes/agenda";
import { BotaoAcao, Formulario } from "@/app/componentes/formulario";
import { Campo, Escolha, Selo } from "@/app/componentes/ui";
import { agora, diaCurto, diaLongo } from "@/app/lib/datas";
import { db } from "@/app/lib/db";
import { dinheiro, hora, linkWhatsapp, telefone, valorCampo } from "@/app/lib/formato";
import { FORMAS } from "@/app/lib/opcoes";
import { exigirNegocio } from "@/app/lib/sessao";
import { textoLembrete, textoMarcado } from "@/app/lib/whatsapp";
import { Concluir } from "./concluir";

export default async function Atendimento({ params }: { params: Promise<{ id: string }> }) {
  const n = await exigirNegocio();
  const a = await db.agendamento.findFirst({
    where: { id: (await params).id, negocioId: n.id },
    include: { cliente: { include: { pacotes: { include: { pacote: true } } } }, servico: true, profissional: true, foto: true, negocio: true, lancamentos: true, pacoteCliente: { include: { pacote: true } } },
  });
  if (!a) notFound();
  const hoje = agora(n.fuso).dia;
  const aberto = a.status === "AGENDADO" || a.status === "CONFIRMADO";
  const pacotes = a.cliente.pacotes.filter((p) => p.pacote.servicoId === a.servicoId && p.usadas < p.total && p.venceDia >= a.dia);
  return (
    <>
      <div>
        <Link href={`/painel/agenda?dia=${a.dia}`} className="font-semibold text-marca underline">Voltar para a agenda</Link>
        <h1 className="titulo mt-2 first-letter:uppercase">{diaLongo(a.dia)}, {hora(a.inicioMin)} às {hora(a.fimMin)}</h1>
      </div>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <section className="cartao space-y-2">
          <Selo status={a.status} />
          <p className="text-lg font-semibold"><Link className="text-marca underline" href={`/painel/clientes/${a.clienteId}`}>{a.cliente.nome}</Link></p>
          <p>{telefone(a.cliente.telefone)}</p>
          <p>{a.servico.nome} com {a.profissional.nome}, {dinheiro(a.precoCent)}</p>
          {a.cliente.notas && <p className="whitespace-pre-wrap rounded-lg bg-menta p-3">{a.cliente.notas}</p>}
          {a.observacao && <p className="whitespace-pre-wrap text-suave">Observação: {a.observacao}</p>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {a.foto && <figure><img src={a.foto.url} alt={a.foto.legenda || "Modelo escolhido"} className="size-36 rounded-xl object-cover" /><figcaption className="mt-1 text-sm text-suave">Modelo escolhido pela cliente</figcaption></figure>}
          {aberto && (
            <div className="flex flex-wrap gap-2 pt-2">
              <a className="botao-claro" target="_blank" href={linkWhatsapp(a.cliente.telefone, textoMarcado(a))}>Enviar detalhes no WhatsApp</a>
              <a className="botao-claro" target="_blank" href={linkWhatsapp(a.cliente.telefone, textoLembrete(a))}>Enviar lembrete</a>
              {a.status === "AGENDADO" && <BotaoAcao acao={mudarStatus} dados={{ id: a.id, status: "CONFIRMADO" }}>Confirmar</BotaoAcao>}
              {a.dia <= hoje && <BotaoAcao acao={mudarStatus} dados={{ id: a.id, status: "FALTOU" }}>Cliente faltou</BotaoAcao>}
              <BotaoAcao acao={mudarStatus} dados={{ id: a.id, status: "CANCELADO" }} confirmar="Cancelar esse atendimento?" className="botao-claro text-erro!">Cancelar</BotaoAcao>
            </div>
          )}
          {a.lembreteEm && <p className="text-sm text-suave">A cliente já foi avisada no WhatsApp.</p>}
        </section>
        <div className="space-y-4">
          {aberto && !a.sinalPago && (
            <section className="cartao">
              <h2 className="subtitulo">Sinal</h2>
              <Formulario acao={receberSinal} className="mt-3 grid grid-cols-2 gap-3">
                <input type="hidden" name="id" value={a.id} />
                <Campo rotulo="Valor recebido" name="valor" inputMode="decimal" defaultValue={a.sinalCent ? valorCampo(a.sinalCent) : ""} required />
                <Escolha rotulo="Forma" name="forma" opcoes={FORMAS.map((f) => [f, f])} />
                <button className="botao-claro col-span-2">Registrar sinal</button>
              </Formulario>
            </section>
          )}
          {aberto && a.dia <= hoje && (
            <section className="cartao">
              <h2 className="subtitulo">Concluir e receber</h2>
              <Concluir key={String(a.sinalPago)} id={a.id} precoCent={a.precoCent} sinalCent={a.sinalPago ? a.sinalCent : 0}
                pacotes={pacotes.map((p) => [p.id, `${p.pacote.nome}: restam ${p.total - p.usadas}, até ${diaCurto(p.venceDia)}`])} />
            </section>
          )}
          {a.status === "CONCLUIDO" && (
            <section className="cartao space-y-1">
              <h2 className="subtitulo">Resumo</h2>
              {a.pacoteCliente ? <p>Pago com o pacote {a.pacoteCliente.pacote.nome}.</p> : a.lancamentos.map((l) => <p key={l.id}>{l.categoria === "Sinal" ? "Sinal" : "Pagamento"}: {dinheiro(l.valorCent)} {l.forma && `(${l.forma})`}</p>)}
              <p>Comissão de {a.profissional.nome}: {dinheiro(a.comissaoCent)}</p>
              <p>Custo de material: {dinheiro(a.custoCent)}</p>
              {a.fidStatus === "ok" && <p className="font-semibold text-marca">Cartão Fidelicard carimbado.</p>}
              {a.fidStatus && a.fidStatus !== "ok" && <div className="pt-2"><p className="mb-2 text-erro">O cartão não foi carimbado. {a.fidStatus !== "enviando" && a.fidStatus}</p><BotaoAcao acao={carimbarDeNovo} dados={{ id: a.id }}>Carimbar agora</BotaoAcao></div>}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
