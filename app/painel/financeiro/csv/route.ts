import { db } from "@/app/lib/db";
import { exigirNegocio } from "@/app/lib/sessao";
import { diaCurto } from "@/app/lib/datas";
import { valorCampo } from "@/app/lib/formato";

export async function GET(req: Request) {
  const n = await exigirNegocio();
  const mes = new URL(req.url).searchParams.get("mes") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return new Response("Mês inválido", { status: 400 });
  const l = await db.lancamento.findMany({ where: { negocioId: n.id, dia: { startsWith: mes } }, orderBy: { dia: "asc" } });
  // Aspas e apóstrofo: impede que um texto digitado vire fórmula na planilha.
  const c = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
  const linhas = [["Data", "Tipo", "Descrição", "Categoria", "Forma", "Valor"].join(";"), ...l.map((x) =>
    [diaCurto(x.dia), x.tipo === "ENTRADA" ? "Entrada" : "Saída", c(x.descricao), c(x.categoria), c(x.forma), (x.tipo === "SAIDA" ? "-" : "") + valorCampo(x.valorCent)].join(";"))];
  return new Response("\ufeff" + linhas.join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="financeiro-${mes}.csv"` } });
}
