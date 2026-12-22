import { z } from "zod";
import { normalizarTelefone, paraCentavos, paraMinutos } from "./formato";
import { diaValido } from "./datas";

export type Estado = { erro?: string; ok?: string } | null;
export type Acao = (anterior: Estado, dados: FormData) => Promise<Estado>;

/** Lê o formulário com o esquema; devolve os dados ou a primeira mensagem de erro. */
export function ler<T extends z.ZodType>(esquema: T, f: FormData):
  { dados: z.infer<T>; erro?: undefined } | { dados?: undefined; erro: string } {
  const r = esquema.safeParse(Object.fromEntries(f));
  return r.success ? { dados: r.data } : { erro: r.error.issues[0]?.message ?? "Confira os dados." };
}

const converte = <T>(fn: (s: string) => T | null, msg: string) =>
  z.string({ error: msg }).max(60, msg).transform((s, ctx) => {
    const v = fn(s);
    if (v === null) { ctx.addIssue({ code: "custom", message: msg }); return z.NEVER; }
    return v as T;
  });

export const campo = {
  nome: (oque = "o nome") => z.string({ error: `Informe ${oque}.` }).trim().min(2, `Informe ${oque}.`).max(100, "Texto longo demais."),
  texto: (max = 500) => z.string().trim().max(max, `Use até ${max} caracteres.`).default(""),
  id: z.string({ error: "Escolha uma opção." }).min(1, "Escolha uma opção.").max(40),
  dinheiro: converte(paraCentavos, "Informe um valor válido, como 80,00."),
  hora: converte(paraMinutos, "Informe um horário válido."),
  telefone: converte(normalizarTelefone, "Informe o telefone com DDD."),
  dia: z.string({ error: "Escolha a data." }).refine(diaValido, "Escolha uma data válida."),
  inteiro: (min: number, max: number, nome: string) =>
    z.coerce.number({ error: `${nome}: use um número.` }).int(`${nome}: use um número inteiro.`)
      .min(min, `${nome}: mínimo ${min}.`).max(max, `${nome}: máximo ${max}.`),
  quantidade: z.string().transform((s, ctx) => {
    const n = Number(s.trim().replace(",", ".") || 0);
    if (!Number.isFinite(n) || n < 0 || n > 1e6) { ctx.addIssue({ code: "custom", message: "Informe uma quantidade válida." }); return z.NEVER; }
    return n;
  }),
};
