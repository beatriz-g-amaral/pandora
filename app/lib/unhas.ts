export const DEDOS = ["Polegar", "Indicador", "Médio", "Anelar", "Mínimo"] as const;
export const MAOS = [["E", "Mão esquerda"], ["D", "Mão direita"]] as const;
/** Largura em mm por unha. A chave é a mão (E ou D) e o número do dedo, como "E1". */
export type Unhas = Record<string, number>;

export const mm = (v: number) => `${v.toFixed(1).replace(".", ",")} mm`;

/** Lê as medidas salvas e descarta o que não for uma largura plausível. */
export function lerUnhas(texto: string): Unhas {
  const r: Unhas = {};
  try {
    for (const [k, v] of Object.entries(JSON.parse(texto || "{}") ?? {}))
      if (/^[ED][0-4]$/.test(k) && typeof v === "number" && v >= 2 && v <= 40) r[k] = Math.round(v * 10) / 10;
  } catch { /* texto inválido: sem medidas */ }
  return r;
}
