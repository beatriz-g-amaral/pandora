"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
import type { Acao } from "@/app/lib/estado";

type Props = { acao: Acao; children: React.ReactNode; className?: string; limpar?: boolean; confirmar?: string };

/** Formulário com aviso de erro/sucesso. Em caso de erro, o que foi digitado continua lá. */
export function Formulario({ acao, children, className, limpar, confirmar }: Props) {
  const [estado, enviar, pendente] = useActionState(acao, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (estado?.ok && limpar) ref.current?.reset(); }, [estado, limpar]);
  return (
    <form ref={ref} onSubmit={(e) => {
      e.preventDefault();
      if (pendente || (confirmar && !window.confirm(confirmar))) return;
      const dados = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
      startTransition(() => enviar(dados));
    }}>
      <fieldset disabled={pendente} className={`min-w-0 ${className ?? ""}`}>{children}</fieldset>
      <div aria-live="polite" className="empty:hidden">
        {estado?.erro && <p className="mt-2 text-sm font-medium text-erro">{estado.erro}</p>}
        {estado?.ok && !pendente && <p className="mt-2 text-sm font-medium text-marca">{estado.ok}</p>}
      </div>
    </form>
  );
}

/** Botão único que dispara uma ação com campos escondidos. */
export function BotaoAcao({ acao, dados = {}, children, className = "botao-claro", confirmar }:
  { acao: Acao; dados?: Record<string, string>; children: React.ReactNode; className?: string; confirmar?: string }) {
  return (
    <Formulario acao={acao} confirmar={confirmar}>
      {Object.entries(dados).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button className={className}>{children}</button>
    </Formulario>
  );
}

export function Copiar({ texto }: { texto: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button ref={ref} type="button" className="botao-claro" onClick={async () => {
      await navigator.clipboard.writeText(texto);
      if (ref.current) ref.current.textContent = "Copiado";
    }}>Copiar</button>
  );
}
