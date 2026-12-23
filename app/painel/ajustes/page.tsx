import { conectarFidelicard, conectarZap3stor, desconectarFidelicard, desconectarZap3stor, escolherCartao, salvarAvisos, salvarPagina, salvarRegras, testarZap3stor, trazerDoFidelicard } from "@/app/acoes/ajustes";
import { sair } from "@/app/acoes/conta";
import { BotaoAcao, Formulario } from "@/app/componentes/formulario";
import { Campo, Escolha, Texto } from "@/app/componentes/ui";
import { ErroFidelicard, fidelicardDisponivel, listarCartoes } from "@/app/lib/fidelicard";
import { telefone } from "@/app/lib/formato";
import { CORES, FUSOS } from "@/app/lib/opcoes";
import { exigirNegocio } from "@/app/lib/sessao";
import { whatsappAutomatico } from "@/app/lib/whatsapp";
import { type Departamento, ErroZap3stor, listarDepartamentos, zap3storDisponivel } from "@/app/lib/zap3stor";

export default async function Ajustes() {
  const n = await exigirNegocio();
  let cartoes: { id: string; nome: string }[] = [];
  let falha = "";
  if (n.fidToken) try { cartoes = await listarCartoes(n.fidToken); } catch (e) { falha = e instanceof ErroFidelicard ? e.message : "Não deu para ler a conexão. Conecte de novo."; }
  let deps: Departamento[] = [];
  let zapErro = n.zapFalha ?? "";
  if (n.zapToken && n.zapEmpresa) try { deps = await listarDepartamentos(n.zapEmpresa, n.zapToken); } catch (e) { zapErro = e instanceof ErroZap3stor ? e.message : "Não deu para ler a conexão. Conecte de novo."; }
  return (
    <>
      <h1 className="titulo">Ajustes</h1>
      <section className="cartao">
        <h2 className="subtitulo">Sua página</h2>
        <Formulario acao={salvarPagina} className="mt-3 grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Nome do negócio" name="nome" defaultValue={n.nome} required /><Campo rotulo="O que você faz" name="segmento" defaultValue={n.segmento} />
          <Campo rotulo="Endereço do link" name="slug" defaultValue={n.slug} dica="Se mudar, o link antigo deixa de funcionar." required /><Campo rotulo="WhatsApp" name="telefone" type="tel" defaultValue={telefone(n.telefone)} />
          <Campo rotulo="Endereço" name="endereco" defaultValue={n.endereco} /><Campo rotulo="Foto ou logo" name="foto" type="file" accept="image/jpeg,image/png,image/webp" />
          <div className="sm:col-span-2"><Texto rotulo="Apresentação" name="descricao" defaultValue={n.descricao} maxLength={300} /></div>
          <fieldset className="sm:col-span-2"><legend className="rotulo">Cor da página</legend><div className="flex flex-wrap gap-3">{CORES.map((c, i) => <input key={c} type="radio" name="cor" value={c} defaultChecked={c === n.cor} aria-label={`Cor ${i + 1}`} className="size-11 cursor-pointer appearance-none rounded-full border-4 border-white ring-1 ring-linha checked:ring-4 checked:ring-tinta" style={{ background: c }} />)}</div></fieldset>
          <button className="botao">Salvar página</button>
        </Formulario>
      </section>
      <section className="cartao">
        <h2 className="subtitulo">Regras de agendamento</h2>
        <Formulario acao={salvarRegras} className="mt-3 grid gap-4 sm:grid-cols-3">
          <Campo rotulo="Antecedência mínima (min)" name="antecedenciaMin" type="number" min={0} defaultValue={n.antecedenciaMin} required /><Campo rotulo="Agenda aberta por (dias)" name="diasAbertos" type="number" min={1} defaultValue={n.diasAbertos} required /><Campo rotulo="Horários a cada (min)" name="intervaloMin" type="number" min={5} step={5} defaultValue={n.intervaloMin} required />
          <Campo rotulo="Sinal (% do preço)" name="sinalPct" type="number" min={0} max={100} defaultValue={n.sinalPct} dica="Zero para não pedir." required /><Campo rotulo="Chave Pix" name="chavePix" defaultValue={n.chavePix} /><Escolha rotulo="Fuso horário" name="fuso" opcoes={FUSOS} defaultValue={n.fuso} />
          <Campo rotulo="Lembrar a cliente antes (horas)" name="lembreteHoras" type="number" min={1} defaultValue={n.lembreteHoras} required />
          <label className="flex min-h-11 items-center gap-2 self-center sm:col-span-2"><input type="checkbox" name="lembreteAtivo" className="size-5 accent-marca" defaultChecked={n.lembreteAtivo} /> Enviar lembrete automático no WhatsApp</label>
          {!whatsappAutomatico(n) && <p className="text-suave sm:col-span-3">O lembrete automático começa quando você conectar o Zap3stor, mais abaixo. Enquanto isso, use o botão Enviar lembrete em cada atendimento.</p>}
          <button className="botao">Salvar regras</button>
        </Formulario>
      </section>
      <section className="cartao">
        <h2 className="subtitulo">Cartão fidelidade (Fidelicard)</h2>
        {!fidelicardDisponivel() ? <p className="mt-2 text-suave">A ligação com o Fidelicard ainda não foi configurada no servidor.</p> : <>
          <p className="mt-1 max-w-[65ch] text-suave">Cada atendimento concluído carimba o cartão da cliente. Se ela ainda não tiver cadastro no cartão, criamos com o nome e o telefone dela.</p>
          {falha && <p className="mt-3 font-medium text-erro">{falha}</p>}
          {n.fidToken && !falha && <div className="mt-4 space-y-4">
            <p className="font-semibold">{n.fidNome ? `Cartão em uso: ${n.fidNome}.` : "Conectado. Escolha um cartão para começar."}</p>
            {cartoes.length > 0 && <Formulario acao={escolherCartao} className="flex flex-wrap items-end gap-3"><Escolha rotulo="Cartão" name="cartao" opcoes={cartoes.map((c) => [c.id, c.nome])} defaultValue={n.fidCartaoId ?? undefined} /><button className="botao-claro">Usar esse cartão</button></Formulario>}
            {n.fidCartaoId && <div><BotaoAcao acao={trazerDoFidelicard} className="botao">Trazer clientes</BotaoAcao><p className="mt-2 max-w-[65ch] text-sm text-suave">Copia para cá quem já tem o cartão. As fichas que você já tem não mudam, e pode repetir quando quiser.</p></div>}
          </div>}
          {(!n.fidToken || falha) && <Formulario acao={conectarFidelicard} className="mt-4 grid gap-4 sm:grid-cols-2"><Campo rotulo="E-mail do Fidelicard" name="email" type="email" required /><Campo rotulo="Senha do Fidelicard" name="senha" type="password" dica="Usada só para conectar. Não guardamos a senha." required /><button className="botao">Conectar</button></Formulario>}
          {n.fidToken && <div className="mt-4"><BotaoAcao acao={desconectarFidelicard} confirmar="Desconectar o Fidelicard?">Desconectar</BotaoAcao></div>}
        </>}
      </section>
      <section className="cartao">
        <h2 className="subtitulo">WhatsApp automático (Zap3stor)</h2>
        {!zap3storDisponivel() ? <p className="mt-2 text-suave">A ligação com o Zap3stor ainda não foi configurada no servidor.</p> : <>
          <p className="mt-1 max-w-[65ch] text-suave">As mensagens saem do seu número e as conversas ficam no seu Zap3stor. Ao conectar, os avisos marcados aqui e o lembrete das regras acima começam a ser enviados às clientes.</p>
          {n.zapToken && <div className="mt-4 space-y-4">
            <p className="font-semibold">Conectado como {n.zapUsuario}, na empresa {n.zapEmpresa}.</p>
            {zapErro && <p className="font-medium text-erro">Último problema: {zapErro}</p>}
            <Formulario acao={salvarAvisos} className="space-y-3">
              {deps.length > 1 && <Escolha rotulo="Departamento das conversas" name="departamento" opcoes={[["", "Escolha"], ...deps.map((d): [string, string] => [String(d.id), d.nome])]} defaultValue={String(n.zapDepId ?? "")} />}
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="avisoCliente" className="size-5 accent-marca" defaultChecked={n.avisoCliente} /> Avisar a cliente quando um horário for marcado</label>
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="avisoEquipe" className="size-5 accent-marca" defaultChecked={n.avisoEquipe} /> Avisar a profissional quando a cliente marcar ou cancelar pelo link</label>
              <button className="botao">Salvar avisos</button>
            </Formulario>
            <div className="flex flex-wrap gap-3"><BotaoAcao acao={testarZap3stor}>Enviar teste para o meu WhatsApp</BotaoAcao><BotaoAcao acao={desconectarZap3stor} confirmar="Desconectar o Zap3stor? As mensagens automáticas param.">Desconectar</BotaoAcao></div>
          </div>}
          {(!n.zapToken || zapErro) && <Formulario acao={conectarZap3stor} className="mt-4 grid gap-4 sm:grid-cols-3">
            <Campo rotulo="Empresa no Zap3stor" name="empresa" defaultValue={n.zapEmpresa ?? ""} autoCapitalize="none" required /><Campo rotulo="Usuário do Zap3stor" name="usuario" autoCapitalize="none" autoComplete="off" required /><Campo rotulo="Senha do Zap3stor" name="senha" type="password" autoComplete="off" required />
            <p className="max-w-[65ch] text-sm text-suave sm:col-span-3">O Zap3stor pede a senha em cada envio, então ela fica guardada aqui, criptografada. O melhor é criar lá um usuário só para o Pandora.</p>
            <button className="botao">Conectar</button>
          </Formulario>}
        </>}
      </section>
      <form action={sair}><button className="botao-claro">Sair da conta</button></form>
    </>
  );
}
