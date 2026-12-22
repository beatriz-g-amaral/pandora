import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { agora, somarDias } from "@/app/lib/datas";
import { db } from "@/app/lib/db";
import { fidelicardDisponivel, linkDoCartao } from "@/app/lib/fidelicard";
import { linkWhatsapp, telefone } from "@/app/lib/formato";
import { Agendador } from "./agendador";

type P = { params: Promise<{ slug: string }> };
const buscar = cache((slug: string) => db.negocio.findUnique({
  where: { slug },
  include: {
    servicos: { where: { ativo: true, profissionais: { some: { ativo: true } } }, orderBy: { nome: "asc" },
      include: { profissionais: { where: { ativo: true }, select: { id: true, nome: true } } } },
    fotos: { orderBy: { criadoEm: "desc" } },
  },
}));

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const n = await buscar((await params).slug);
  return n ? { title: `Agendar em ${n.nome}`, description: n.descricao || `Marque seu horário em ${n.nome}.` } : {};
}

export default async function Pagina({ params }: P) {
  const n = await buscar((await params).slug);
  if (!n) notFound();
  const hoje = agora(n.fuso).dia;
  return (
    <div style={{ "--color-marca": n.cor, "--color-marca-escura": `color-mix(in oklab, ${n.cor} 80%, black)`, "--color-menta": `color-mix(in oklab, ${n.cor} 14%, white)` } as React.CSSProperties}>
      <header className="ceu">
        <div className="mx-auto flex max-w-2xl items-center gap-4 px-4 py-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {n.fotoUrl && <img src={n.fotoUrl} alt="" className="size-20 shrink-0 rounded-2xl object-cover sm:size-24" />}
          <div className="min-w-0">
            <h1 className="marca break-words text-4xl sm:text-5xl">{n.nome}</h1>
            {n.segmento && <p className="mt-1">{n.segmento}</p>}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6">
        {n.descricao && <p className="mb-6 max-w-[60ch] text-lg">{n.descricao}</p>}
        <Agendador
          slug={n.slug} hoje={hoje} ultimo={somarDias(hoje, n.diasAbertos)} sinalPct={n.chavePix ? n.sinalPct : 0}
          servicos={n.servicos.map((s) => ({ id: s.id, nome: s.nome, descricao: s.descricao, duracaoMin: s.duracaoMin, precoCent: s.precoCent, profissionais: s.profissionais }))}
          fotos={n.fotos.map((f) => ({ id: f.id, url: f.url, legenda: f.legenda, servicoId: f.servicoId }))}
        />
        <footer className="mt-10 space-y-1 border-t border-linha pt-5 text-suave">
          {n.endereco && <p>{n.endereco}</p>}
          {n.telefone && <p><a className="font-semibold text-marca underline" href={linkWhatsapp(n.telefone, "Oi! Vim pela página de agendamento.")}>WhatsApp {telefone(n.telefone)}</a></p>}
          {n.fidSlug && fidelicardDisponivel() && <p><a className="font-semibold text-marca underline" href={linkDoCartao(n.fidSlug)}>Pegar meu cartão fidelidade</a></p>}
        </footer>
      </main>
    </div>
  );
}
