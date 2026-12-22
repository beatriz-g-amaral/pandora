import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { agora, minutosEntre, somarDias } from "@/app/lib/datas";
import { db } from "@/app/lib/db";
import { enviarWhatsapp, textoLembrete, whatsappAutomatico } from "@/app/lib/whatsapp";

/** Chamar a cada 10 ou 15 minutos pelo cron do servidor, com Authorization: Bearer $CRON_SECRET. */
export async function POST(req: Request) {
  const certo = Buffer.from(`Bearer ${process.env.CRON_SECRET}`);
  const veio = Buffer.from(req.headers.get("authorization") ?? "");
  if (!process.env.CRON_SECRET || certo.length !== veio.length || !timingSafeEqual(certo, veio))
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  if (!whatsappAutomatico()) return NextResponse.json({ enviados: 0, aviso: "WHATSAPP_URL não configurado" });

  let enviados = 0, falhas = 0;
  const negocios = await db.negocio.findMany({ where: { lembreteAtivo: true } });
  for (const n of negocios) {
    const a = agora(n.fuso);
    const lista = await db.agendamento.findMany({
      where: { negocioId: n.id, lembreteEm: null, status: { in: ["AGENDADO", "CONFIRMADO"] },
        dia: { gte: a.dia, lte: somarDias(a.dia, Math.ceil(n.lembreteHoras / 24) + 1) } },
      include: { cliente: true, servico: true, negocio: true },
    });
    for (const g of lista) {
      const falta = minutosEntre(a, { dia: g.dia, min: g.inicioMin });
      if (falta <= 0 || falta > n.lembreteHoras * 60) continue;
      // Marca antes de enviar, para duas execuções juntas não mandarem em dobro.
      const { count } = await db.agendamento.updateMany({ where: { id: g.id, lembreteEm: null }, data: { lembreteEm: new Date() } });
      if (!count) continue;
      if (await enviarWhatsapp(g.cliente.telefone, textoLembrete(g))) enviados++;
      else { falhas++; await db.agendamento.update({ where: { id: g.id }, data: { lembreteEm: null } }); }
    }
  }
  return NextResponse.json({ enviados, falhas });
}
