// Link de nova senha: guarda só o hash, vence, vale uma vez e derruba sessões.
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";

process.env.DATABASE_URL = `file:${path.join(mkdtempSync(path.join(tmpdir(), "pandora-")), "t.db")}`;
process.env.APP_BASE_URL = "https://exemplo.test";
execFileSync("npx", ["prisma", "db", "push", "--skip-generate"], { env: process.env, stdio: "ignore" });

async function main() {
  const { db } = await import("../app/lib/db");
  const { criarLinkDeSenha, linkValido, trocarSenha } = await import("../app/lib/senha");
  const { id } = await db.negocio.create({ data: { slug: "t", nome: "T", email: "t@example.com", senha: "x" } });
  const pedir = async () => (await criarLinkDeSenha("t@example.com"))!.split("token=")[1];
  assert.equal(await criarLinkDeSenha("nao@example.com"), null);
  const velho = await pedir(), t = await pedir();
  assert.equal(await linkValido(velho), false);
  assert.equal(await linkValido(""), false);
  assert.equal(await linkValido(t), true);
  assert.notEqual((await db.negocio.findUniqueOrThrow({ where: { id } })).resetHash, t);
  const r = await Promise.all([trocarSenha(t, "senha-nova-1"), trocarSenha(t, "senha-nova-2")]);
  assert.equal(r.filter(Boolean).length, 1);
  const n = await db.negocio.findUniqueOrThrow({ where: { id } });
  assert.equal(n.sessaoVersao, 1);
  assert.ok(await bcrypt.compare(r[0] ? "senha-nova-1" : "senha-nova-2", n.senha));
  const vencido = await pedir();
  await db.negocio.update({ where: { id }, data: { resetExpira: new Date(Date.now() - 1000) } });
  assert.equal(await trocarSenha(vencido, "senha-nova-3"), null);
  console.log("ok: link de nova senha");
  await db.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
