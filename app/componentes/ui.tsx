import type { Status } from "@prisma/client";
import { STATUS } from "@/app/lib/opcoes";

export function Campo({ rotulo, dica, className, ...p }: { rotulo: string; dica?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="rotulo">{rotulo}</span>
      <input className="entrada" autoComplete="off" {...p} />
      {dica && <span className="mt-1 block text-sm text-suave">{dica}</span>}
    </label>
  );
}
export function Escolha({ rotulo, opcoes, vazio, className, ...p }:
  { rotulo: string; opcoes: (readonly [string, string])[]; vazio?: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="rotulo">{rotulo}</span>
      <select className="entrada" {...p}>
        {vazio != null && <option value="">{vazio}</option>}
        {opcoes.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );
}
export function Texto({ rotulo, ...p }: { rotulo: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <label className="block"><span className="rotulo">{rotulo}</span><textarea className="entrada" rows={3} {...p} /></label>;
}
const CORES: Record<Status, string> = {
  AGENDADO: "bg-sol text-tinta", CONFIRMADO: "bg-menta text-marca-escura", CONCLUIDO: "bg-marca text-white",
  CANCELADO: "bg-[#e3e1de] text-suave", FALTOU: "bg-[#f9dedc] text-erro",
};
export const Selo = ({ status }: { status: Status }) =>
  <span className={`inline-block shrink-0 rounded-md px-2 py-0.5 text-sm font-semibold ${CORES[status]}`}>{STATUS[status]}</span>;
export const Vazio = ({ children }: { children: React.ReactNode }) => <p className="py-3 text-suave">{children}</p>;
export function Abrir({ titulo, children, aberto }: { titulo: string; children: React.ReactNode; aberto?: boolean }) {
  return (
    <details className="cartao" open={aberto}>
      <summary className="font-semibold">{titulo}</summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}
export function Numero({ rotulo, valor, sub }: { rotulo: string; valor: string; sub?: string }) {
  return (
    <div className="cartao">
      <p className="text-sm text-suave">{rotulo}</p>
      <p className="font-titulo text-2xl font-bold tabular-nums">{valor}</p>
      {sub && <p className="text-sm text-suave">{sub}</p>}
    </div>
  );
}
export function Meta({ feito, meta }: { feito: number; meta: number }) {
  const pct = meta ? Math.min(100, Math.round((feito / meta) * 100)) : 0;
  return (
    <div role="progressbar" aria-label="Progresso da meta do mês" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-3 overflow-hidden rounded-full bg-menta">
      <div className="h-full rounded-full bg-marca" style={{ width: `${pct}%` }} />
    </div>
  );
}
