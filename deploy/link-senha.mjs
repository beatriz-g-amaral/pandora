// Gera um link de nova senha para entregar à dona da conta. Rodar na pasta do projeto:
//   node --env-file=.env deploy/link-senha.mjs email@dela.com
// Mesmo formato de app/lib/senha.ts.
import { createHash, randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const email = (process.argv[2] ?? "").trim().toLowerCase();
const token = randomBytes(32).toString("base64url");
const db = new PrismaClient();
const { count } = await db.negocio.updateMany({ where: { email }, data: {
  resetHash: createHash("sha256").update(token).digest("hex"), resetExpira: new Date(Date.now() + 60 * 60_000) } });
console.log(count ? `Vale 1 hora, uma vez só:\n${process.env.APP_BASE_URL.replace(/\/$/, "")}/nova-senha?token=${token}` : "Nenhuma conta com esse e-mail.");
await db.$disconnect();
