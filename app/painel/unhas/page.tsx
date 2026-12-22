import { db } from "@/app/lib/db";
import { telefone } from "@/app/lib/formato";
import { exigirNegocio } from "@/app/lib/sessao";
import { Medidor } from "../clientes/[id]/unhas/medidor";

export const metadata = { title: "Medir unhas" };
export default async function MedirUnhas() {
  const n = await exigirNegocio();
  const clientes = await db.cliente.findMany({ where: { negocioId: n.id }, orderBy: { nome: "asc" }, select: { id: true, nome: true, telefone: true } });
  return (
    <>
      <h1 className="titulo">Medir unhas</h1>
      <Medidor clientes={clientes.map((c) => [c.id, `${c.nome}, ${telefone(c.telefone)}`])} />
    </>
  );
}
