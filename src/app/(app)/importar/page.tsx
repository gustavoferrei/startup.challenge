import { deleteImport } from "@/app/actions/importar";
import { ConfirmButton } from "@/components/ConfirmButton";
import { ImportForm } from "@/components/ImportForm";
import { PageTitle } from "@/components/PageTitle";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export default async function ImportPage() {
  const { clinicId } = await requireUser();
  const imports = await db.csvImport.findMany({ where: { clinicId }, orderBy: { createdAt: "desc" }, take: 30 });

  return (
    <>
      <PageTitle title="Importar agenda">
        Envie a agenda exportada em CSV. O sistema confere cada linha antes de gravar: data válida, fisioterapeuta e
        procedimento cadastrados, faltas e cancelamentos (coluna <em>status</em>) e atendimentos repetidos.
      </PageTitle>

      <details className="card mb-6 p-4 text-sm text-slate-600">
        <summary className="cursor-pointer font-medium text-slate-800">Formato esperado do arquivo</summary>
        <div className="mt-3 space-y-2">
          <p>Primeira linha com os nomes das colunas, separadas por <code>;</code> ou <code>,</code>:</p>
          <pre className="overflow-x-auto rounded-lg bg-slate-50 p-3 font-mono text-xs">
{`data;paciente;fisioterapeuta;procedimento;convenio;status
03/11/2026;Maria Oliveira;Ana Lúcia;Pilates;AMIL (100 à 200);Realizado
03/11/2026;João Pereira;Carla Mendes;RPG;Particular;Faltou`}
          </pre>
          <p>
            Obrigatórias: <strong>data</strong> (dd/mm/aaaa, hora opcional), <strong>paciente</strong>,{" "}
            <strong>fisioterapeuta</strong> (ou profissional) e <strong>procedimento</strong>. Opcionais:{" "}
            <strong>convênio</strong> (vazio ou &quot;Particular&quot; = particular) e <strong>status</strong>.
            Faltou, cancelado e desmarcado não geram repasse.
          </p>
          <p>
            <strong>Cadastro automático:</strong> fisioterapeutas, especialidades e convênios que ainda não existem são
            cadastrados ao validar, junto com o que a agenda mostra (quem atende cada especialidade e por quais convênios).
            Com as colunas opcionais <strong>valor</strong> (valor do atendimento, ex.: 80,00) e{" "}
            <strong>percentual</strong> (% da fisioterapeuta, ex.: 50), os valores pendentes também são preenchidos; sem
            elas, o sistema pede só esses números numa tabela única.
          </p>
          <p>
            Também aceita o relatório <strong>&quot;Agenda de Consultas&quot;</strong> exportado pelo sistema da clínica
            (linhas <code>Período</code>, <code>MÉDICO: NOME - PROCEDIMENTO</code> e <code>HORA;NOME;...;CONVÊNIO</code>).
            Como ele não traz data em cada linha, usa a data de início do período.
          </p>
          <p><a className="btn-link" href="/exemplo-agenda.csv" download>Baixar arquivo de exemplo</a></p>
        </div>
      </details>

      <ImportForm />

      <h2 className="mb-3 mt-10 text-base font-semibold">Importações anteriores</h2>
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr><th>Enviado em</th><th>Arquivo</th><th className="num">Linhas</th><th className="num">Importadas</th><th className="num">Não importadas</th><th></th></tr>
          </thead>
          <tbody>
            {imports.length === 0 && (
              <tr><td colSpan={6} className="py-8 text-center text-slate-500">Nenhuma importação ainda.</td></tr>
            )}
            {imports.map((imp) => (
              <tr key={imp.id}>
                <td className="whitespace-nowrap">{dateTime.format(imp.createdAt)}</td>
                <td>{imp.fileName}</td>
                <td className="num">{imp.totalRows}</td>
                <td className="num">{imp.importedRows}</td>
                <td className="num">{imp.skippedRows}</td>
                <td className="text-right">
                  <form action={deleteImport.bind(null, imp.id)}>
                    <ConfirmButton
                      className="btn-danger"
                      title="Apaga os atendimentos que vieram deste arquivo"
                      message={`Desfazer a importação de "${imp.fileName}"? Os ${imp.importedRows} atendimentos dela serão apagados.`}
                    >
                      Desfazer
                    </ConfirmButton>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
