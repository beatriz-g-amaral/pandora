// Dias são strings "AAAA-MM-DD"; as contas usam UTC só como calendário.
const utc = (dia: string) => new Date(`${dia}T00:00:00Z`);

export function diaValido(dia: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return false;
  const d = utc(dia);
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dia;
}
export function somarDias(dia: string, n: number) {
  const d = utc(dia);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const diaSemana = (dia: string) => utc(dia).getUTCDay();

/** Dia e minuto atuais no fuso do negócio. */
export function agora(fuso: string, quando = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(quando).map((x) => [x.type, x.value]),
  );
  return { dia: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
/** Minutos entre dois pontos no tempo local (b - a). */
export const minutosEntre = (a: { dia: string; min: number }, b: { dia: string; min: number }) =>
  (utc(b.dia).getTime() - utc(a.dia).getTime()) / 60000 + b.min - a.min;

export const SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", ...o });
export const diaLongo = (dia: string) => fmt({ weekday: "long", day: "numeric", month: "long" }).format(utc(dia));
export const diaCurto = (dia: string) => fmt({ day: "2-digit", month: "2-digit", year: "numeric" }).format(utc(dia));
export const mesLongo = (mes: string) => fmt({ month: "long", year: "numeric" }).format(utc(`${mes}-01`));
export function somarMes(mes: string, n: number) {
  const d = utc(`${mes}-01`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}
