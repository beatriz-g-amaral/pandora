"use client";
import { useState } from "react";
import { concluir } from "@/app/acoes/agenda";
import { Formulario } from "@/app/componentes/formulario";
import { Campo, Escolha } from "@/app/componentes/ui";
import { dinheiro, paraCentavos, valorCampo } from "@/app/lib/formato";
import { FORMAS } from "@/app/lib/opcoes";

export function Concluir({ id, precoCent, sinalCent, pacotes }: { id: string; precoCent: number; sinalCent: number; pacotes: [string, string][] }) {
  const [pacote, setPacote] = useState("");
  const [total, setTotal] = useState(valorCampo(precoCent));
  const [dividir, setDividir] = useState(false);
  const [segundo, setSegundo] = useState("");
  const falta = Math.max(0, (paraCentavos(total) ?? 0) - sinalCent);
  const v2 = dividir ? paraCentavos(segundo) ?? 0 : 0;
  const v1 = Math.max(0, falta - v2);
  const formas = FORMAS.map((f) => [f, f] as const);
  return (
    <Formulario acao={concluir} className="mt-3 space-y-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="valor1" value={valorCampo(v1)} />
      {pacotes.length > 0 && <Escolha rotulo="Pacote" name="pacoteClienteId" vazio="Não usar pacote" opcoes={pacotes} value={pacote} onChange={(e) => setPacote(e.target.value)} />}
      <div className={pacote ? "hidden" : "space-y-3"}>
        <Campo rotulo="Valor total" name="total" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} />
        {sinalCent > 0 && <p className="text-suave">Sinal já recebido: {dinheiro(sinalCent)}</p>}
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-marca" checked={dividir} onChange={(e) => setDividir(e.target.checked)} /> Dividir em duas formas</label>
        <Escolha rotulo={`Receber ${dinheiro(v1)} em`} name="forma1" opcoes={formas} />
        <div className={dividir ? "grid grid-cols-2 gap-3" : "hidden"}>
          <Campo rotulo="Segundo valor" name="valor2" inputMode="decimal" value={dividir ? segundo : ""} onChange={(e) => setSegundo(e.target.value)} />
          <Escolha rotulo="em" name="forma2" opcoes={formas} defaultValue="Dinheiro" />
        </div>
      </div>
      <button className="botao w-full">{pacote ? "Concluir usando o pacote" : "Concluir atendimento"}</button>
    </Formulario>
  );
}
