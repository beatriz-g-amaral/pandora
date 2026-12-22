import Link from "next/link";
import { MARCA } from "@/app/lib/marca";

const FUNCOES = [
  ["Agendamento pelo seu link", "A cliente escolhe o serviço, a profissional e um horário que está mesmo livre."],
  ["Equipe com agendas separadas", "Cada pessoa com seu expediente, suas folgas e sua comissão calculada."],
  ["Financeiro e metas", "Entradas, gastos e lucro do mês, com sinal e pagamento dividido."],
  ["Pacotes e fidelidade", "Venda pacotes de sessões e carimbe o cartão do Fidelicard a cada visita."],
  ["Materiais", "Cada atendimento desconta o estoque e mostra quanto custou."],
  ["Medidor de unha", "Uma foto com uma moeda ao lado vira a medida de cada unha, salva na ficha da cliente."],
  ["Galeria de trabalhos", "Mostre suas fotos e deixe a cliente marcar o modelo que quer."],
  ["Lembretes no WhatsApp", "A mensagem sai com um toque, ou sozinha quando o envio automático está ligado."],
];
const EXEMPLO = [["09:00", "Corte", "Ana"], ["10:30", "Sobrancelha", "Lia"], ["13:00", "Massagem", "Ana"], ["15:30", "", ""]];

export default function Inicio() {
  return (
    <>
      <div className="ceu">
      <header className="mx-auto flex max-w-6xl items-center justify-between p-4 sm:px-8">
        <span className="marca text-4xl">{MARCA}</span>
        <Link href="/entrar" className="botao-claro">Entrar</Link>
      </header>
        <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-14 pt-6 sm:px-8 md:grid-cols-[1.1fr_1fr] lg:pb-20">
          <div>
            <h1 className="marca text-5xl sm:text-7xl">Sua cliente marca sozinha. Você só atende.</h1>
            <p className="mt-5 max-w-[52ch] text-lg text-white/85">Agenda online, clientes, equipe e dinheiro no mesmo lugar, para qualquer trabalho com hora marcada.</p>
            <Link href="/cadastro" className="mt-7 inline-flex min-h-12 items-center rounded-lg bg-sol px-5 py-2 text-lg font-semibold text-tinta hover:bg-white">Criar minha agenda</Link>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/lua.webp" alt="" width={900} height={793} className="mx-auto w-full max-w-md bg-[radial-gradient(closest-side,var(--color-tinta)_70%,transparent)] md:max-w-none" />
        </section>
      </div>
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 sm:px-8 md:grid-cols-2">
          <div><h2 className="marca text-4xl sm:text-5xl">O dia inteiro em uma tela</h2><p className="mt-4 max-w-[52ch] text-lg text-suave">Quem vem, para quê e com quem. O horário que sobra aparece sozinho no seu link.</p></div>
          <div className="rounded-3xl bg-marca p-5 text-white sm:p-7" aria-label="Exemplo de agenda do dia">
            <p className="font-titulo text-xl font-bold">Terça-feira</p>
            <ul className="mt-4 space-y-2">
              {EXEMPLO.map(([h, s, q]) => (
                <li key={h} className={`flex items-center gap-4 rounded-xl px-4 py-3 ${s ? "bg-white text-tinta" : "bg-sol text-tinta"}`}>
                  <span className="font-titulo text-lg font-bold tabular-nums">{h}</span>
                  <span className="flex-1 font-medium">{s || "Horário livre"}</span>
                  <span className="text-sm">{q}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="bg-white">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-8">
            <h2 className="marca text-4xl sm:text-5xl">O que vem junto</h2>
            <dl className="mt-8 grid gap-x-10 gap-y-7 sm:grid-cols-2">
              {FUNCOES.map(([t, d]) => (
                <div key={t} className="border-t-2 border-sol pt-3"><dt className="font-titulo text-lg font-bold">{t}</dt><dd className="mt-1 text-suave">{d}</dd></div>
              ))}
            </dl>
          </div>
        </section>
      </main>
    </>
  );
}
