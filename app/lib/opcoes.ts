// Cores da página pública: todas com contraste suficiente para texto branco.
export const CORES = ["#131213", "#6b5836", "#6e1f33", "#432f63", "#1f3a5f", "#2c4a3e", "#55524f"] as const;
export const FUSOS: [string, string][] = [
  ["America/Sao_Paulo", "Brasília"], ["America/Manaus", "Manaus / Cuiabá"],
  ["America/Rio_Branco", "Rio Branco"], ["America/Noronha", "Fernando de Noronha"],
];
export const FORMAS = ["Pix", "Dinheiro", "Crédito", "Débito"];
export const STATUS = {
  AGENDADO: "Agendado", CONFIRMADO: "Confirmado", CONCLUIDO: "Concluído", CANCELADO: "Cancelado", FALTOU: "Faltou",
} as const;
