import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { responderHorario } from "@/app/acoes/publico";
import { BotaoAcao, Copiar } from "@/app/componentes/formulario";
import { Selo } from "@/app/componentes/ui";
import { agora, diaLongo, minutosEntre } from "@/app/lib/datas";
import { db } from "@/app/lib/db";
import { fidelicardDisponivel, linkDoCartao } from "@/app/lib/fidelicard";
import { dinheiro, hora, linkWhatsapp } from "@/app/lib/formato";

export const metadata: Metadata = { title: "Seu horário", robots: { index: false }, referrer: "no-referrer" };

export default async function MeuHorario({ params }: { params: Promise<{ token: string }> }) {
  const a = await db.agendamento.findUnique({
    where: { token: (await params).token }, include: { negocio: true, servico: true, profissional: true, foto: true },
  });
  if (!a) notFound();
  const n = a.negocio;
  const aberto = ["AGENDADO", "CONFIRMADO"].includes(a.status) && minutosEntre(agora(n.fuso), { dia: a.dia, min: a.inicioMin }) > 0;
  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <p className="text-suave">{n.nome}</p>
      <h1 className="titulo first-letter:uppercase">{diaLongo(a.dia)}, às {hora(a.inicioMin)}</h1>
      <div className="cartao mt-5 space-y-2">
        <Selo status={a.status} />
        <p className="text-lg font-semibold">{a.servico.nome} com {a.profissional.nome}</p>
        <p>{dinheiro(a.precoCent)}</p>
        {n.endereco && <p className="text-suave">{n.endereco}</p>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {a.foto && <img src={a.foto.url} alt={a.foto.legenda || "Modelo escolhido"} className="size-28 rounded-xl object-cover" />}
      </div>
      {aberto && a.sinalCent > 0 && (a.sinalPago
        ? <p className="mt-4 font-medium text-marca">Sinal de {dinheiro(a.sinalCent)} recebido.</p>
        : <div className="mt-4 rounded-2xl bg-sol p-5">
            <h2 className="subtitulo">Falta o sinal de {dinheiro(a.sinalCent)}</h2>
            <p className="mt-1">Faça um Pix para a chave abaixo e envie o comprovante.</p>
            <div className="mt-3 flex flex-wrap items-center gap-3"><code className="break-all text-base font-semibold">{n.chavePix}</code><Copiar texto={n.chavePix} /></div>
          </div>)}
      {aberto && (
        <div className="mt-6 flex flex-wrap gap-3">
          {a.status === "AGENDADO" && <BotaoAcao acao={responderHorario} dados={{ token: a.token, resposta: "CONFIRMADO" }} className="botao">Confirmar presença</BotaoAcao>}
          <BotaoAcao acao={responderHorario} dados={{ token: a.token, resposta: "CANCELADO" }} confirmar="Cancelar esse horário?">Cancelar horário</BotaoAcao>
        </div>
      )}
      <ul className="mt-8 space-y-3 font-semibold text-marca underline">
        {n.telefone && <li><a href={linkWhatsapp(n.telefone, `Oi! É sobre meu horário de ${diaLongo(a.dia)}, às ${hora(a.inicioMin)}.`)}>Falar no WhatsApp</a></li>}
        {n.fidSlug && fidelicardDisponivel() && <li><a href={linkDoCartao(n.fidSlug)}>Pegar meu cartão fidelidade</a></li>}
        <li><Link href={`/${n.slug}`}>Marcar outro horário</Link></li>
      </ul>
    </main>
  );
}
