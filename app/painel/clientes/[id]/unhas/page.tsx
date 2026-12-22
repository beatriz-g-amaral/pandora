import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/app/lib/db";
import { exigirNegocio } from "@/app/lib/sessao";
import { lerUnhas } from "@/app/lib/unhas";
import { Medidor } from "./medidor";

export const metadata = { title: "Medir unhas" };
export default async function Unhas({ params }: { params: Promise<{ id: string }> }) {
  const n = await exigirNegocio();
  const c = await db.cliente.findFirst({ where: { id: (await params).id, negocioId: n.id }, select: { id: true, nome: true, unhas: true } });
  if (!c) notFound();
  return (
    <>
      <div>
        <Link href={`/painel/clientes/${c.id}`} className="font-semibold underline">Voltar para a ficha</Link>
        <h1 className="titulo mt-2">Medir unhas de {c.nome}</h1>
      </div>
      <Medidor clienteId={c.id} salvas={lerUnhas(c.unhas)} />
    </>
  );
}
