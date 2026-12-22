// Duas clientes disputando o mesmo horário: só uma pode ganhar. Usa um banco temporário.
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

process.env.DATABASE_URL = `file:${path.join(mkdtempSync(path.join(tmpdir(), "horinha-")), "t.db")}`;
execFileSync("npx", ["prisma", "db", "push", "--skip-generate"], { env: process.env, stdio: "ignore" });

async function main() {
  const { db } = await import("../app/lib/db");
  const { marcar } = await import("../app/lib/agenda");
  const { agora, somarDias } = await import("../app/lib/datas");
  const n = await db.negocio.create({ data: { slug: "t", nome: "T", email: "t@example.com", senha: "x" } });
  const p = await db.profissional.create({ data: { nome: "P", negocioId: n.id, horarios: { create: [0, 1, 2, 3, 4, 5, 6].map((diaSemana) => ({ diaSemana, inicioMin: 540, fimMin: 1080 })) } } });
  const s = await db.servico.create({ data: { nome: "S", duracaoMin: 60, precoCent: 1000, negocioId: n.id, profissionais: { connect: { id: p.id } } } });
  const dia = somarDias(agora(n.fuso).dia, 2);
  const pedir = (i: number, inicioMin: number) => marcar({ negocio: n, servicoId: s.id, profissionalId: p.id, dia, inicioMin, nome: `C${i}`, telefone: `519999900${10 + i}`, online: true });
  const r = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => pedir(i, i % 2 ? 600 : 630)));
  const ok = r.filter((x) => x.status === "fulfilled").length;
  assert.equal(ok, 1);
  assert.equal(await db.agendamento.count(), 1);
  await assert.rejects(pedir(20, 607), /ocupado/); // fora da grade de horários
  await assert.rejects(pedir(21, 480), /ocupado/); // antes de abrir
  await pedir(22, 720);
  console.log("ok: 8 pedidos simultâneos, 1 marcado", r.filter((x) => x.status === "rejected").map((x) => (x as PromiseRejectedResult).reason.message.slice(0, 60))[0]);
  await db.$disconnect();
}
main();
