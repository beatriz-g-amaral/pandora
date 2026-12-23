// Avisos e lembretes contra um Zap3stor de mentira. Nada sai para a internet.
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

process.env.DATABASE_URL = `file:${path.join(mkdtempSync(path.join(tmpdir(), "pandora-")), "t.db")}`;
process.env.AUTH_SECRET = "segredo-de-teste-com-mais-de-32-letras";
process.env.CRON_SECRET = "cron-de-teste";
process.env.APP_BASE_URL = "https://exemplo.test";
process.env.WHATSAPP_URL = "";
process.env.ZAP3STOR_HOSTS = "";
execFileSync("npx", ["prisma", "db", "push", "--skip-generate"], { env: process.env, stdio: "ignore" });

type Msg = { fone: string; msg: string; dep: unknown };
const enviadas: Msg[] = [];
let modo: "ok" | "senha" | "recusa" | "cai" = "ok";
const conversas: { phone: string; dep_id: unknown }[] = [];
const zap = createServer(async (req, res) => {
  let corpo = "";
  for await (const c of req) corpo += c;
  const ir = (s: number, j: unknown) => { res.statusCode = s; res.end(JSON.stringify(j)); };
  const rota = req.url!.split("/restapi/")[1];
  if (rota === "login") {
    const f = new URLSearchParams(corpo);
    return f.get("password") === "certa" ? ir(200, { user_id: 7, username: f.get("username") }) : ir(400, { error: true, msg: "x" });
  }
  if (modo === "senha" || req.headers.authorization !== `Basic ${Buffer.from("pandora:certa").toString("base64")}`) return ir(401, { error: true });
  if (rota === "departments") return ir(200, { result: [{ id: 1, name: "A" }, { id: 2, name: "B" }, { id: 3, name: "C", disabled: 1 }] });
  if (rota === "newwhatsappchat") return modo === "recusa" ? ir(200, { error: true }) : ir(200, { chat_id: conversas.push(JSON.parse(corpo).chat) });
  if (rota === "addmsgadmin") {
    const f = new URLSearchParams(corpo), c = conversas[Number(f.get("chat_id")) - 1];
    enviadas.push({ fone: c.phone, msg: f.get("msg")!, dep: c.dep_id });
    if (modo === "cai") return req.socket.destroy(); // recebeu, mas a resposta se perdeu
    return ir(200, { error: false });
  }
  ir(404, {});
});

async function main() {
  await new Promise<void>((r) => zap.listen(0, "127.0.0.1", r));
  process.env.ZAP3STOR_URL = `http://127.0.0.1:${(zap.address() as { port: number }).port}`;
  const { db } = await import("../app/lib/db");
  const { marcar } = await import("../app/lib/agenda");
  const { avisarCancelado, avisarMarcado } = await import("../app/lib/avisos");
  const { agora, somarDias } = await import("../app/lib/datas");
  const { entrarNoZap3stor, listarDepartamentos } = await import("../app/lib/zap3stor");
  const { POST } = await import("../app/api/cron/lembretes/route");
  const cron = async () => (await POST(new Request("http://x", { method: "POST", headers: { authorization: "Bearer cron-de-teste" } }))).json();

  await assert.rejects(entrarNoZap3stor("estudio", "pandora", "errada"), /incorretos/);
  const conta = await entrarNoZap3stor("estudio", "pandora", "certa");
  assert.ok(!conta.zapToken.includes(Buffer.from("pandora:certa").toString("base64")));
  assert.deepEqual((await listarDepartamentos("estudio", conta.zapToken)).map((d) => d.id), [1, 2]);

  const criar = async (slug: string, dados: object) => {
    const n = await db.negocio.create({ data: { slug, nome: "Estúdio", email: `${slug}@example.com`, senha: "x", telefone: "51900000001", lembreteHoras: 72, ...dados } });
    const p = await db.profissional.create({ data: { nome: "Ana", telefone: "51900000002", negocioId: n.id, horarios: { create: [0, 1, 2, 3, 4, 5, 6].map((diaSemana) => ({ diaSemana, inicioMin: 0, fimMin: 1439 })) } } });
    const s = await db.servico.create({ data: { nome: "Unha", duracaoMin: 30, precoCent: 1000, negocioId: n.id, profissionais: { connect: { id: p.id } } } });
    let vez = 0;
    return { n, pedir: (dias: number, nome = "Bia Souza") => marcar({ negocio: n, servicoId: s.id, profissionalId: p.id, dia: somarDias(agora(n.fuso).dia, dias), inicioMin: 600 + 30 * vez, nome, telefone: `519888800${10 + vez++}`, online: true }) };
  };
  const tentar = (id: string) => db.agendamento.findUniqueOrThrow({ where: { id } });
  const tirar = () => enviadas.splice(0);

  // Sem conexão, nada sai.
  const sem = await criar("sem", {});
  await avisarMarcado((await sem.pedir(2)).id);
  assert.deepEqual(await cron(), { enviados: 0, falhas: 0 });
  assert.equal(enviadas.length, 0);

  const a = await criar("a", { zapEmpresa: "estudio", zapDepId: 2, ...conta });
  // Dentro do prazo do lembrete: o aviso vale como lembrete. O nome não carrega link.
  const h1 = await a.pedir(2, "golpe.com/x Souza");
  await avisarMarcado(h1.id);
  let m = tirar();
  assert.deepEqual(m.map((x) => x.fone), ["5551988880010", "5551900000002"]);
  assert.match(m[0].msg, /^Oi, golpe! Seu horário em Estúdio está marcado/);
  assert.ok(!m.some((x) => x.msg.includes("golpe.com")));
  assert.equal(m[0].dep, 2);
  assert.deepEqual(await cron(), { enviados: 0, falhas: 0 });
  // Fora do prazo: avisa agora e deixa o lembrete para depois.
  const h2 = await a.pedir(10);
  await avisarMarcado(h2.id);
  assert.equal(tirar().length, 2);
  assert.equal((await tentar(h2.id)).lembreteEm, null);
  await avisarCancelado(h2.id);
  m = tirar();
  assert.deepEqual(m.map((x) => x.fone), ["5551900000002"]);
  assert.match(m[0].msg, /cancelado/);

  // Duas execuções do cron ao mesmo tempo: um lembrete só.
  const h3 = await a.pedir(2);
  await Promise.all([cron(), cron()]);
  assert.equal(tirar().length, 1);
  // Conta recusada: guarda o motivo e volta a tentar depois.
  const h4 = await a.pedir(2);
  modo = "senha";
  assert.deepEqual(await cron(), { enviados: 0, falhas: 1 });
  assert.match((await db.negocio.findUniqueOrThrow({ where: { id: a.n.id } })).zapFalha!, /Conecte de novo/);
  modo = "ok";
  assert.deepEqual(await cron(), { enviados: 1, falhas: 0 });
  assert.equal((await db.negocio.findUniqueOrThrow({ where: { id: a.n.id } })).zapFalha, null);
  tirar();
  // Número recusado: três tentativas e para.
  const h5 = await a.pedir(2);
  modo = "recusa";
  for (let i = 0; i < 4; i++) await cron();
  assert.equal((await tentar(h5.id)).lembreteTentativas, 3);
  // Resposta perdida: não repete.
  const h6 = await a.pedir(2);
  modo = "cai";
  await cron(); await cron();
  assert.equal(tirar().length, 1);
  assert.ok((await tentar(h6.id)).lembreteEm && (await tentar(h3.id)).lembreteEm && (await tentar(h4.id)).lembreteEm);
  console.log("ok: avisos e lembretes pelo Zap3stor");
  await db.$disconnect();
  zap.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
