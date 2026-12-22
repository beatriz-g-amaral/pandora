export type Faixa = { inicioMin: number; fimMin: number };
export type Expediente = Faixa & { pausaInicio: number | null; pausaFim: number | null };

export const cruza = (a: Faixa, b: Faixa) => a.inicioMin < b.fimMin && b.inicioMin < a.fimMin;

/** O horário cabe no expediente, fora da pausa e sem bater em nada ocupado? */
export function cabe(f: Faixa, exp: Expediente | null, ocupado: Faixa[]) {
  if (!exp || f.inicioMin < exp.inicioMin || f.fimMin > exp.fimMin) return false;
  if (exp.pausaInicio != null && exp.pausaFim != null &&
      cruza(f, { inicioMin: exp.pausaInicio, fimMin: exp.pausaFim })) return false;
  return !ocupado.some((o) => cruza(f, o));
}

/** Inícios livres no dia. `aPartirDe` corta o que já passou ou está em cima da hora. */
export function horariosLivres(
  exp: Expediente | null, ocupado: Faixa[], duracaoMin: number, intervaloMin: number, aPartirDe = 0,
): number[] {
  if (!exp || duracaoMin <= 0 || intervaloMin <= 0) return [];
  const livres: number[] = [];
  for (let i = exp.inicioMin; i + duracaoMin <= exp.fimMin; i += intervaloMin) {
    if (i >= aPartirDe && cabe({ inicioMin: i, fimMin: i + duracaoMin }, exp, ocupado)) livres.push(i);
  }
  return livres;
}
