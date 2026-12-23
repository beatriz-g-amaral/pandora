// Cópia diária do banco e das fotos; guarda 14 dias. Rodar na pasta do projeto:
//   node --env-file=.env deploy/backup.mjs
// O VACUUM INTO gera uma cópia íntegra mesmo com o site no ar.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const banco = process.env.DATABASE_URL.replace(/^file:/, "");
const destino = path.join(path.dirname(banco), "backup");
const dia = new Date().toLocaleDateString("sv-SE");
const db = new PrismaClient();

(async () => {
  if (!path.isAbsolute(banco)) throw new Error("DATABASE_URL precisa ter o caminho completo do banco.");
  fs.mkdirSync(destino, { recursive: true, mode: 0o700 });
  const copia = path.join(destino, `pandora-${dia}.db`), nova = `${copia}.novo`;
  fs.rmSync(nova, { force: true });
  await db.$executeRawUnsafe(`VACUUM INTO '${nova.replaceAll("'", "''")}'`);
  fs.renameSync(nova, copia);
  const fotos = process.env.FOTOS_DIR;
  if (fotos && fs.existsSync(fotos)) execFileSync("tar", ["-czf", path.join(destino, `fotos-${dia}.tar.gz`), "-C", path.dirname(fotos), path.basename(fotos)]);
  const limite = Date.now() - 14 * 86_400_000;
  for (const f of fs.readdirSync(destino))
    if (/^(pandora-.*\.db|fotos-.*\.tar\.gz)$/.test(f) && fs.statSync(path.join(destino, f)).mtimeMs < limite) fs.rmSync(path.join(destino, f));
  console.log(`${new Date().toISOString()} cópia ok: ${copia}`);
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => db.$disconnect());
