import Image from "next/image";
import Link from "next/link";

export const metadata = {
  title: "FisioRepasse: repasse das fisioterapeutas a partir da agenda",
  description:
    "Projeto acadêmico de extensão: sistema que calcula quanto pagar a cada fisioterapeuta a partir da agenda da clínica.",
};

export default function Home() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Image src="/logo-fisiorepasse.png" alt="FisioRepasse" width={720} height={374} priority unoptimized className="h-auto w-36" />
          <nav className="flex items-center gap-3">
            <Link className="btn-link hidden sm:inline" href="#video">Vídeo</Link>
            <Link className="btn-link hidden sm:inline" href="#como-funciona">Como funciona</Link>
            <Link className="btn-link hidden sm:inline" href="#sobre">Sobre o projeto</Link>
            <Link className="btn" href="/login">Entrar</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-5xl px-4 py-14 sm:py-20">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Projeto acadêmico de extensão · MVP</p>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold leading-tight sm:text-5xl">
            O repasse das fisioterapeutas, calculado a partir da agenda da clínica.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600">
            Em clínicas de fisioterapia, cada profissional recebe uma parte de cada atendimento, e cada plano de saúde paga
            um valor diferente por especialidade. Fechar esse cálculo em planilha toma horas e gera erros. O FisioRepasse
            lê a agenda exportada, confere cada atendimento e mostra quanto pagar a cada fisioterapeuta.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link className="btn px-5 py-2.5" href="/login">Entrar no sistema</Link>
            <Link className="btn-secondary px-5 py-2.5" href="/cadastro">Criar conta da clínica</Link>
          </div>
        </section>

        <section id="video" className="mx-auto max-w-5xl px-4 pb-14">
          <h2 className="text-2xl font-semibold">Veja em 2 minutos</h2>
          <p className="mt-1 text-sm text-slate-600">
            Da importação da agenda ao repasse calculado, com dados fictícios de demonstração.
          </p>
          <video
            className="mt-6 w-full rounded-xl border border-slate-200 bg-white shadow-sm"
            controls
            preload="none"
            playsInline
            poster="/video-capa.jpg"
            width={1280}
            height={720}
          >
            <source src="/video-demo.mp4" type="video/mp4" />
            Seu navegador não reproduz vídeo. <a href="/video-demo.mp4">Baixar o vídeo</a>.
          </video>
        </section>

        <section id="como-funciona" className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-5xl px-4 py-14">
            <h2 className="text-2xl font-semibold">Como funciona</h2>
            <ol className="mt-8 grid gap-6 sm:grid-cols-3">
              {[
                ["Envie a agenda", "Exporte a agenda do mês em CSV, do sistema da clínica ou de uma planilha, e envie no FisioRepasse."],
                ["Confira a validação", "O sistema monta o cadastro sozinho e aponta faltas, cancelamentos, repetições e atendimentos que o plano não cobre."],
                ["Pague cada profissional", "Veja o repasse de cada fisioterapeuta, separado por particular e convênio, e exporte o relatório."],
              ].map(([title, text], i) => (
                <li key={title} className="card p-5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-50 text-sm font-semibold text-teal-800">{i + 1}</span>
                  <h3 className="mt-3 font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-14">
          <h2 className="text-2xl font-semibold">O que o sistema faz</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {[
              ["Cadastro automático", "Fisioterapeutas, especialidades e convênios que aparecem na agenda são cadastrados ao validar. A clínica informa só os valores e percentuais, uma vez."],
              ["Valor por plano e especialidade", "Cada convênio paga um valor por especialidade, e cada fisioterapeuta recebe o seu percentual: repasse = valor × %."],
              ["Nada é presumido", "Cobertura ou valor pendente aparece como pendência, em vez de virar um pagamento errado."],
              ["Privacidade (LGPD)", "Nomes de pacientes guardados criptografados, registro de atividades e ferramentas para os direitos do titular."],
            ].map(([title, text]) => (
              <div key={title} className="card p-5">
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="sobre" className="border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-5xl px-4 py-14">
            <h2 className="text-2xl font-semibold">Sobre o projeto</h2>
            <div className="mt-4 max-w-3xl space-y-3 text-sm leading-6 text-slate-600">
              <p>
                O FisioRepasse é um projeto acadêmico de extensão universitária, desenvolvido junto a uma clínica de
                fisioterapia parceira. Esta versão é um MVP (produto mínimo viável) em avaliação.
              </p>
              <p>
                O sistema nunca pede dados bancários ou de cartão; o login serve só para separar os dados de cada clínica.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-5xl px-4 py-8 text-center text-xs text-slate-400">
        FisioRepasse · projeto acadêmico ·{" "}
        <Link className="hover:underline" href="/privacidade">Política de Privacidade</Link> ·{" "}
        <Link className="hover:underline" href="/termos">Termos de Uso</Link> ·{" "}
        <Link className="hover:underline" href="/login">Entrar</Link>
      </footer>
    </div>
  );
}
