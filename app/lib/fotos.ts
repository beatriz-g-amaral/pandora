import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import sharp from "sharp";

export const pastaFotos = () => path.resolve(process.env.FOTOS_DIR ?? "./data/fotos");

/** Reprocessa a imagem (tira metadados e limita o tamanho). Devolve a URL, ou null se não for imagem. */
export async function salvarFoto(arquivo: FormDataEntryValue | null, lado: number) {
  if (!(arquivo instanceof File) || !arquivo.size || arquivo.size > 9 * 1024 * 1024) return null;
  let saida: Buffer;
  try {
    saida = await sharp(Buffer.from(await arquivo.arrayBuffer()), { limitInputPixels: 60_000_000 })
      .rotate().resize(lado, lado, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch {
    return null;
  }
  const nome = `${nanoid()}.webp`;
  await mkdir(pastaFotos(), { recursive: true });
  await writeFile(path.join(pastaFotos(), nome), saida);
  return `/fotos/${nome}`;
}
export async function apagarFoto(url: string) {
  await unlink(path.join(pastaFotos(), path.basename(url))).catch(() => {});
}
