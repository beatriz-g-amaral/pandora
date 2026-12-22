import { enviarFoto, removerFoto } from "@/app/acoes/cadastros";
import { BotaoAcao, Formulario } from "@/app/componentes/formulario";
import { Campo, Escolha, Vazio } from "@/app/componentes/ui";
import { db } from "@/app/lib/db";
import { exigirNegocio } from "@/app/lib/sessao";

export default async function Galeria() {
  const n = await exigirNegocio();
  const [fotos, servicos] = await Promise.all([
    db.foto.findMany({ where: { negocioId: n.id }, orderBy: { criadoEm: "desc" }, include: { servico: true } }),
    db.servico.findMany({ where: { negocioId: n.id, ativo: true }, orderBy: { nome: "asc" } }),
  ]);
  return (
    <>
      <h1 className="titulo">Galeria</h1>
      <p className="max-w-[65ch] text-suave">As fotos aparecem no seu link. A cliente pode escolher uma como modelo ao marcar.</p>
      <Formulario acao={enviarFoto} limpar className="cartao grid gap-4 sm:grid-cols-3">
        <Campo rotulo="Foto" name="foto" type="file" accept="image/jpeg,image/png,image/webp" required /><Campo rotulo="Legenda" name="legenda" maxLength={80} />
        <Escolha rotulo="Serviço" name="servicoId" vazio="Nenhum" opcoes={servicos.map((s) => [s.id, s.nome])} /><button className="botao">Publicar foto</button>
      </Formulario>
      {!fotos.length && <Vazio>Nenhuma foto publicada.</Vazio>}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">{fotos.map((f) => (
        <li key={f.id} className="cartao overflow-hidden p-0!">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={f.url} alt={f.legenda || "Foto de um trabalho"} className="aspect-square w-full object-cover" />
          <div className="p-3"><p className="truncate font-medium">{f.legenda || "Sem legenda"}</p>{f.servico && <p className="truncate text-sm text-suave">{f.servico.nome}</p>}<BotaoAcao acao={removerFoto} dados={{ id: f.id }} confirmar="Remover essa foto?" className="mt-1 min-h-11 text-sm font-medium text-erro underline">Remover</BotaoAcao></div>
        </li>
      ))}</ul>
    </>
  );
}
