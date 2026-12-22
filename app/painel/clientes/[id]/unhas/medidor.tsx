"use client";
import Link from "next/link";
import { useEffect, useReducer, useRef, useState } from "react";
import { salvarUnhas } from "@/app/acoes/cadastros";
import { Formulario } from "@/app/componentes/formulario";
import { Escolha } from "@/app/componentes/ui";
import { DEDOS, MAOS, mm, type Unhas } from "@/app/lib/unhas";
import { Motor } from "./motor";

const MOEDAS = [[27, "R$ 1 (27 mm)"], [23, "50 centavos (23 mm)"], [25, "25 centavos (25 mm)"], [20, "10 centavos (20 mm)"], [22, "5 centavos (22 mm)"]] as const;

export function Medidor({ clienteId, salvas = {}, clientes = [] }: { clienteId?: string; salvas?: Unhas; clientes?: [string, string][] }) {
  const [m] = useState(() => new Motor(salvas));
  const [, redesenhar] = useReducer((x: number) => x + 1, 0);
  const [erro, setErro] = useState("");
  const [desfazer, setDesfazer] = useState<(() => void) | null>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => { m.avisar = redesenhar; return m.ligar(cv.current!); }, [m]);

  function abrir(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    const url = URL.createObjectURL(f), im = new Image();
    im.onload = () => {
      const k = document.createElement("canvas"), s = Math.min(1, 3000 / Math.max(im.naturalWidth, im.naturalHeight));
      k.width = im.naturalWidth * s; k.height = im.naturalHeight * s; k.getContext("2d")!.drawImage(im, 0, 0, k.width, k.height);
      URL.revokeObjectURL(url); setErro(""); setDesfazer(null); m.usarFoto(k);
    };
    im.onerror = () => { URL.revokeObjectURL(url); setErro("Não deu para abrir essa foto. Tente outra em JPG ou PNG."); };
    im.src = url;
  }

  const mao = m.sel[0], dedo = Number(m.sel[1]), medidas = m.medidas, marca = m.marcas[m.sel], temFoto = !!m.foto;
  const passo = !temFoto ? "Comece pela foto da mão com uma moeda ao lado."
    : m.modo === "moeda" ? "Arraste o círculo até a moeda e puxe a borda até encaixar certinho."
    : m.pontos === 2 ? `${DEDOS[dedo]}: ajuste as bolinhas na parte mais larga da unha.`
    : m.pontos === 1 ? `${DEDOS[dedo]}: agora toque na outra borda.`
    : `${DEDOS[dedo]}: toque em uma borda da unha, na parte mais larga.`;
  const aviso = erro || (m.modo === "unha" && m.pontos === 2 && marca && (marca.mm < 4 || marca.mm > 25) ? "Essa largura parece estranha. Confira o círculo e o tipo da moeda."
    : m.modo === "unha" && m.moedaPequena ? "A moeda está pequena nesta foto e a medida pode variar mais. Use mais zoom ao fotografar." : "");
  const foto = (texto: string, classe: string) => (
    <label className={`${classe} relative focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-sol`}>{texto}
      <input type="file" accept="image/*" onChange={abrir} className="absolute inset-0 size-full opacity-0" /></label>
  );

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
      <div className="relative h-[56vh] min-h-80 overflow-hidden rounded-2xl bg-tinta">
        <canvas ref={cv} tabIndex={temFoto ? 0 : -1} className="block size-full cursor-crosshair touch-none" aria-label="Foto para medir. Arraste os marcadores, ou use as setas do teclado para mover o último que você tocou." />
        {!temFoto && (
          <div className="ceu absolute inset-0 flex flex-col items-start justify-end gap-4 overflow-y-auto p-5 sm:p-7">
            <ul className="max-w-[46ch] list-disc space-y-1 pl-5">
              <li>Mão reta e moeda ao lado, na altura das unhas.</li>
              <li>Foto bem de cima, um pouco afastada e com zoom.</li>
              <li>O polegar fica de lado: faça outra foto para ele.</li>
            </ul>
            {foto("Tirar ou escolher foto", "inline-flex min-h-12 items-center rounded-lg bg-sol px-5 font-semibold text-tinta")}
          </div>
        )}
        {temFoto && (
          <div className="absolute bottom-3 right-3 flex gap-2">
            <button type="button" className="botao-claro" aria-label="Diminuir zoom" onClick={() => m.zoom(1 / 1.5)}>−</button>
            <button type="button" className="botao-claro" onClick={() => m.encaixar()}>Inteira</button>
            <button type="button" className="botao-claro" aria-label="Aumentar zoom" onClick={() => m.zoom(1.5)}>+</button>
          </div>
        )}
      </div>

      <div className="space-y-4">
        <p role="status" className="min-h-14 text-lg font-semibold leading-snug">{passo}</p>
        {aviso && <p role="alert" className="rounded-lg bg-menta px-4 py-3">{aviso}</p>}
        {temFoto && (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <label><span className="rotulo">Moeda da foto</span>
                <select className="entrada" value={m.moedaMm} onChange={(e) => m.trocarMoeda(Number(e.target.value))}>{MOEDAS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
              {m.modo === "unha" && <button type="button" className="botao-claro" onClick={() => m.ajustarMoeda()}>Ajustar círculo</button>}
              {foto("Outra foto", "botao-claro")}
            </div>
            {m.modo === "moeda" && <button type="button" className="botao w-full" onClick={() => m.confirmarMoeda()}>O círculo está na borda da moeda</button>}
          </>
        )}
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Mão">
          {MAOS.map(([k, nome]) => <button key={k} type="button" aria-pressed={k === mao} className={`min-h-11 rounded-lg border-2 px-2 font-semibold ${k === mao ? "border-tinta bg-tinta text-white" : "border-linha bg-white"}`} onClick={() => (m.moedaOk ? m.escolher(k + dedo) : (m.sel = k + dedo, redesenhar()))}>{nome}</button>)}
        </div>
        <ul className="space-y-1.5">
          {DEDOS.map((nome, i) => {
            const ativa = temFoto && m.modo === "unha" && i === dedo, v = medidas[mao + i];
            return (
              <li key={nome}><button type="button" disabled={!m.moedaOk} aria-pressed={ativa} onClick={() => m.escolher(mao + i)}
                className={`flex min-h-12 w-full items-center justify-between rounded-lg border-2 px-4 ${ativa ? "border-tinta bg-sol" : "border-linha bg-white"}`}>
                <span className="font-medium">{nome}</span><span className={v ? "text-lg font-bold tabular-nums" : "text-suave"}>{v ? mm(v) : "sem medida"}</span></button></li>
            );
          })}
        </ul>
        {temFoto && m.modo === "unha" && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="botao-claro" onClick={() => m.escolher(mao + (dedo + 1) % 5)}>Próximo dedo</button>
            <button type="button" className="botao-claro" disabled={!marca} onClick={() => m.remarcar()}>Remarcar este dedo</button>
          </div>
        )}
        {clienteId || clientes.length ? (
          <Formulario acao={salvarUnhas} className="space-y-3">
            {clienteId ? <input type="hidden" name="id" value={clienteId} />
              : <><input type="hidden" name="juntar" value="1" /><Escolha rotulo="Salvar na ficha de" name="id" vazio="Escolha a cliente" opcoes={clientes} defaultValue="" required /></>}
            <input type="hidden" name="unhas" value={JSON.stringify(medidas)} />
            <button className="botao w-full" disabled={!clienteId && !Object.keys(medidas).length}>Salvar na ficha</button>
          </Formulario>
        ) : <p>Para guardar as medidas, <Link href="/painel/clientes" className="font-semibold underline">cadastre a cliente</Link> antes de medir.</p>}
        {desfazer ? <button type="button" className="font-semibold underline" onClick={() => { desfazer(); setDesfazer(null); }}>Desfazer: trazer as medidas de volta</button>
          : Object.keys(medidas).length > 0 && <button type="button" className="font-semibold underline" onClick={() => { const volta = m.apagar(); setDesfazer(() => volta); }}>Limpar todas as medidas</button>}
        <p className="text-sm text-suave">A largura é em linha reta, vista de cima: uma unha curva mede mais com a fita. A foto não é enviada nem guardada, só as medidas.</p>
      </div>
    </div>
  );
}
