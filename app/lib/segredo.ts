import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export function segredo() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("Defina AUTH_SECRET com pelo menos 32 caracteres");
  return s;
}
const chave = () => createHash("sha256").update(`cifra:${segredo()}`).digest();

export function cifrar(texto: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(), iv);
  const corpo = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), corpo]).toString("base64");
}
export function decifrar(base64: string) {
  const b = Buffer.from(base64, "base64");
  const d = createDecipheriv("aes-256-gcm", chave(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
