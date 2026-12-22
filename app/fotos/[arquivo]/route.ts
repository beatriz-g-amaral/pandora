import { readFile } from "node:fs/promises";
import path from "node:path";
import { pastaFotos } from "@/app/lib/fotos";

export async function GET(_: Request, { params }: { params: Promise<{ arquivo: string }> }) {
  const { arquivo } = await params;
  if (!/^[\w-]+\.webp$/.test(arquivo)) return new Response(null, { status: 404 });
  try {
    const b = await readFile(path.join(pastaFotos(), arquivo));
    return new Response(new Uint8Array(b), { headers: { "content-type": "image/webp", "cache-control": "public, max-age=31536000, immutable" } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
