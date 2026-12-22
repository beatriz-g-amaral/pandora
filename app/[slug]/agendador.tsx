"use client";
import { useEffect, useRef, useState } from "react";
import { agendarOnline, buscarHorarios } from "@/app/acoes/publico";
import { Formulario } from "@/app/componentes/formulario";
import { Campo, Texto } from "@/app/componentes/ui";
import { diaLongo, diaSemana, somarDias } from "@/app/lib/datas";
import { dinheiro, duracao, hora } from "@/app/lib/formato";

type Servico = { id: string; nome: string; descricao: string; duracaoMin: number; precoCent: number; profissionais: { id: string; nome: string }[] };
type Foto = { id: string; url: string; legenda: string; servicoId: string | null };
type Props = { slug: string; hoje: string; ultimo: string; sinalPct: number; servicos: Servico[]; fotos: Foto[] };
const SIGLAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const opcao = (ativa: boolean) =>
  `rounded-xl border-2 text-left ${ativa ? "border-marca bg-menta" : "border-linha bg-white hover:border-marca"}`;

export function Agendador({ slug, hoje, ultimo, sinalPct, servicos, fotos }: Props) {
  const [servicoId, setServico] = useState(servicos.length === 1 ? servicos[0].id : "");
  const [profId, setProf] = useState("");
  const [dia, setDia] = useState(hoje);
  const [inicio, setInicio] = useState<number | null>(null);
  const [fotoId, setFoto] = useState("");
  // Guardar a chave junto evita mostrar horários de uma escolha anterior.
  const [resposta, setResposta] = useState<{ chave: string; horas: number[] | null } | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const topo = useRef<HTMLDivElement>(null);

  const servico = servicos.find((s) => s.id === servicoId);
  const prof = servico?.profissionais.find((p) => p.id === profId) ?? (servico?.profissionais.length === 1 ? servico.profissionais[0] : undefined);
  const profissionalId = prof?.id ?? "";
  const chave = `${servicoId}|${profissionalId}|${dia}|${tentativa}`;

  useEffect(() => {
    if (!servicoId || !profissionalId) return;
    let valeu = true;
    buscarHorarios(slug, servicoId, profissionalId, dia)
      .then((horas) => valeu && setResposta({ chave, horas }), () => valeu && setResposta({ chave, horas: null }));
    return () => { valeu = false; };
  }, [slug, servicoId, profissionalId, dia, chave]);

  if (!servicos.length) return <p className="text-lg">A agenda online ainda não está aberta. Fale direto com o estabelecimento.</p>;

  const horas = resposta?.chave === chave ? resposta.horas : undefined;
  const semana = Array.from({ length: 7 }, (_, i) => somarDias(dia, i - diaSemana(dia)));
  const irPara = (d: string) => { setDia(d < hoje ? hoje : d > ultimo ? ultimo : d); setInicio(null); };

  return (
    <div className="space-y-8">
      {fotos.length > 0 && (
        <section>
          <h2 className="subtitulo">Trabalhos</h2>
          <p className="text-suave">Toque em uma foto para pedir um modelo parecido.</p>
          <ul className="mt-3 flex snap-x gap-3 overflow-x-auto pb-3">
            {fotos.map((f) => (
              <li key={f.id} className="w-36 shrink-0 snap-start">
                <button type="button" aria-pressed={fotoId === f.id} className={`w-full overflow-hidden ${opcao(fotoId === f.id)}`} onClick={() => {
                  setFoto(fotoId === f.id ? "" : f.id);
                  if (fotoId !== f.id && f.servicoId && servicos.some((s) => s.id === f.servicoId)) { setServico(f.servicoId); setInicio(null); }
                }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.url} alt={f.legenda || "Foto de um trabalho"} loading="lazy" className="aspect-square w-full object-cover" />
                  {f.legenda && <span className="block truncate px-2 py-1.5 text-sm font-medium">{f.legenda}</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="subtitulo">Serviço</h2>
        <ul className="mt-3 space-y-2">
          {servicos.map((s) => (
            <li key={s.id}>
              <button type="button" aria-pressed={s.id === servicoId} className={`flex w-full items-start gap-4 px-4 py-3 ${opcao(s.id === servicoId)}`} onClick={() => { setServico(s.id); setInicio(null); }}>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{s.nome}</span>
                  <span className="block text-sm text-suave">{duracao(s.duracaoMin)}{s.descricao && `, ${s.descricao}`}</span>
                </span>
                <span className="font-semibold tabular-nums">{dinheiro(s.precoCent)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {servico && servico.profissionais.length > 1 && (
        <section>
          <h2 className="subtitulo">Com quem</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {servico.profissionais.map((p) => (
              <button key={p.id} type="button" aria-pressed={p.id === profissionalId} className={`min-h-11 px-4 py-2 font-medium ${opcao(p.id === profissionalId)}`} onClick={() => { setProf(p.id); setInicio(null); }}>{p.nome}</button>
            ))}
          </div>
        </section>
      )}

      {servico && prof && (
        <section ref={topo}>
          <h2 className="subtitulo">Dia e horário</h2>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button type="button" className="botao-claro" disabled={semana[0] <= hoje} onClick={() => irPara(somarDias(semana[0], -7))} aria-label="Semana anterior">←</button>
            <p className="text-center font-medium first-letter:uppercase">{diaLongo(dia)}</p>
            <button type="button" className="botao-claro" disabled={semana[6] >= ultimo} onClick={() => irPara(somarDias(semana[6], 1))} aria-label="Próxima semana">→</button>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1">
            {semana.map((d) => (
              <button key={d} type="button" disabled={d < hoje || d > ultimo} aria-pressed={d === dia} aria-label={diaLongo(d)} onClick={() => irPara(d)}
                className={`min-h-14 rounded-xl text-center disabled:opacity-40 ${d === dia ? "bg-marca text-white" : "bg-white hover:bg-menta"}`}>
                <span className="block text-xs">{SIGLAS[diaSemana(d)]}</span>
                <span className="block font-titulo text-lg font-bold">{Number(d.slice(8))}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 min-h-24" aria-live="polite">
            {horas === undefined && <p className="text-suave">Buscando horários...</p>}
            {horas === null && <p>Não deu para buscar os horários. <button type="button" className="font-semibold text-marca underline" onClick={() => setTentativa(tentativa + 1)}>Tentar de novo</button></p>}
            {horas?.length === 0 && <p className="text-suave">Nenhum horário livre nesse dia. Tente outro.</p>}
            {!!horas?.length && (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {horas.map((h) => (
                  <button key={h} type="button" aria-pressed={h === inicio} onClick={() => setInicio(h)} className={`min-h-11 rounded-lg border-2 font-semibold tabular-nums ${h === inicio ? "border-marca bg-marca text-white" : "border-linha bg-white hover:border-marca"}`}>{hora(h)}</button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {servico && prof && inicio !== null && (
        <section className="cartao">
          <h2 className="subtitulo">Seus dados</h2>
          <p className="mt-1 text-suave">{servico.nome} com {prof.nome}, {diaLongo(dia)}, às {hora(inicio)}.</p>
          <Formulario acao={agendarOnline} className="mt-4 space-y-4">
            {Object.entries({ slug, servicoId, profissionalId, dia, inicioMin: String(inicio), fotoId }).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <Campo rotulo="Nome" name="nome" autoComplete="name" required />
            <Campo rotulo="WhatsApp" name="telefone" type="tel" autoComplete="tel-national" placeholder="(51) 99999-9999" dica="Usado para falar sobre o seu horário e no cartão fidelidade, se houver." required />
            <Texto rotulo="Observação (opcional)" name="observacao" maxLength={300} />
            {sinalPct > 0 && <p>Pedimos um sinal de <strong>{dinheiro(Math.round((servico.precoCent * sinalPct) / 100))}</strong> por Pix. A chave aparece na próxima tela.</p>}
            <button className="botao w-full text-lg">Marcar horário</button>
          </Formulario>
        </section>
      )}
    </div>
  );
}
