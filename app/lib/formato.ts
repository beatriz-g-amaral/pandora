const real = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const dinheiro = (cent: number) => real.format(cent / 100);

/** "1.234,56", "1234.56" ou "80" -> centavos; null se não for um valor válido. */
export function paraCentavos(texto: string): number | null {
  let t = texto.replace(/[R$\s]/g, "");
  if (!t) return 0;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}
export const valorCampo = (cent: number) => (cent / 100).toFixed(2).replace(".", ",");

export const hora = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
export function paraMinutos(texto: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(texto);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}
export function duracao(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m} min`;
}

export const digitos = (s: string) => s.replace(/\D/g, "");
/** Telefone brasileiro só com dígitos e DDD, sem o 55. */
export function normalizarTelefone(s: string): string | null {
  let d = digitos(s);
  if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
  return d.length === 10 || d.length === 11 ? d : null;
}
export const telefone = (d: string) =>
  d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d;
export const linkWhatsapp = (d: string, texto: string) =>
  `https://wa.me/55${d}?text=${encodeURIComponent(texto)}`;
