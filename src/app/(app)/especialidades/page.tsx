import Link from "next/link";
import {
  addConvenio, addProcedure, deleteConvenio, deleteProcedure, saveCoverage, saveValues,
} from "@/app/actions/cadastros";
import { ActionForm } from "@/components/ActionForm";
import { CoverageLegend, Pending } from "@/components/Badges";
import { ConfirmButton } from "@/components/ConfirmButton";
import { CoverageCell, PrivateValueCell } from "@/components/CoverageCell";
import { PageTitle } from "@/components/PageTitle";
import { ensureParticular } from "@/lib/convenios";
import { db } from "@/lib/db";
import { centsToInput, percentToInput } from "@/lib/format";
import { isCoverageStatus, type CoverageOrPending } from "@/lib/rules";
import { requireUser } from "@/lib/session";

export default async function SpecialtiesPage() {
  const { clinicId } = await requireUser();
  const particular = await ensureParticular(clinicId);
  const [procedures, convenios, physios] = await Promise.all([
    db.procedure.findMany({
      where: { clinicId },
      orderBy: { name: "asc" },
      include: { rates: true, coverage: true, _count: { select: { appointments: true } } },
    }),
    db.convenio.findMany({
      where: { clinicId, isPrivate: false },
      orderBy: { name: "asc" },
      include: { _count: { select: { appointments: true } } },
    }),
    db.physiotherapist.findMany({ where: { clinicId, active: true }, orderBy: { name: "asc" } }),
  ]);

  const cell = (proc: (typeof procedures)[number], convId: string) => {
    const c = proc.coverage.find((x) => x.convenioId === convId);
    const status: CoverageOrPending = isCoverageStatus(c?.status) ? c.status : "pendente";
    return { status, value: c?.cents == null ? "" : centsToInput(c.cents) };
  };

  return (
    <>
      <PageTitle title="Especialidades e convênios">
        Para cada especialidade, o que cada plano cobre e quanto paga por atendimento, além do valor no particular. Mais
        abaixo, numa tabela separada, o percentual que cada profissional recebe e quais especialidades ela atende.
        Repasse = valor do atendimento × percentual da profissional.
        O que não for preenchido fica <Pending>pendente</Pending>.
      </PageTitle>

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <ActionForm action={addProcedure} submitLabel="Adicionar especialidade" className="card flex flex-wrap items-end gap-3 p-5">
          <div className="min-w-48 flex-1">
            <label className="label" htmlFor="esp-name">Nova especialidade</label>
            <input className="input" id="esp-name" name="name" required placeholder="Ex.: Fisioterapia Neurológica" />
          </div>
        </ActionForm>
        <ActionForm action={addConvenio} submitLabel="Adicionar plano" className="card flex flex-wrap items-end gap-3 p-5">
          <div className="min-w-48 flex-1">
            <label className="label" htmlFor="conv-name">Novo plano / convênio (como aparece na agenda)</label>
            <input className="input" id="conv-name" name="name" required placeholder="Ex.: AMIL (100 à 200)" />
          </div>
        </ActionForm>
      </div>

      {procedures.length === 0 ? (
        <div className="card p-8 text-center text-sm text-slate-500">Cadastre as especialidades que a clínica atende.</div>
      ) : (
        <>
          <ActionForm action={saveCoverage} submitLabel="Salvar cobertura e valores" className="card mb-8 space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Cobertura e valor por plano e especialidade</h2>
              <CoverageLegend />
            </div>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 bg-slate-50">Especialidade</th>
                    <th className="bg-teal-50 normal-case text-teal-800">Particular</th>
                    {convenios.map((c) => (
                      <th key={c.id}>
                        <div className="flex items-start justify-between gap-2">
                          <span className="normal-case">{c.name}</span>
                          {c._count.appointments === 0 && (
                            <ConfirmButton className="btn-danger text-[11px] normal-case" form={`del-conv-${c.id}`} message={`Excluir o plano "${c.name}"?`}>
                              excluir
                            </ConfirmButton>
                          )}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {procedures.map((proc) => (
                    <tr key={proc.id} className="align-top">
                      <td className="sticky left-0 z-10 min-w-52 bg-white">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-medium">{proc.name}</span>
                          {proc._count.appointments === 0 && (
                            <ConfirmButton className="btn-danger text-[11px]" form={`del-proc-${proc.id}`} message={`Excluir a especialidade "${proc.name}"?`}>
                              excluir
                            </ConfirmButton>
                          )}
                        </div>
                        <textarea
                          className="input mt-1 text-xs"
                          rows={1}
                          name={`alias_${proc.id}`}
                          defaultValue={proc.aliases}
                          placeholder="Outros nomes na agenda"
                          aria-label={`Outros nomes de ${proc.name} na agenda`}
                        />
                      </td>
                      <td className="bg-teal-50/40">
                        <PrivateValueCell
                          convId={particular.id}
                          procId={proc.id}
                          value={cell(proc, particular.id).value}
                          label={`${proc.name} no particular`}
                        />
                      </td>
                      {convenios.map((conv) => {
                        const c = cell(proc, conv.id);
                        return (
                          <td key={conv.id}>
                            <CoverageCell convId={conv.id} procId={proc.id} status={c.status} value={c.value} label={`${proc.name} pelo ${conv.name}`} />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {convenios.length === 0 && <p className="text-sm text-slate-500">Adicione os planos com que a clínica trabalha.</p>}
            <p className="text-xs text-slate-500">
              Valor = quanto o plano (ou o paciente, no particular) paga por atendimento daquela especialidade. Quando o plano
              &quot;não atende&quot; ou atende &quot;somente particular&quot;, o valor do plano não se aplica. &quot;Outros
              nomes na agenda&quot; é como a especialidade aparece no sistema da clínica (ex.: MMII (Pé, Tornozelo, Joelho)).
            </p>
          </ActionForm>

          <ActionForm action={saveValues} submitLabel="Salvar percentuais e especialidades" className="card space-y-4 p-5">
            <div>
              <h2 className="text-base font-semibold">Profissionais: percentual e especialidades</h2>
              <p className="mt-1 text-sm text-slate-500">
                Informe o percentual do valor do atendimento que cada profissional recebe (ex.: 50) e marque as
                especialidades que ela atende. Sem percentual, os atendimentos dela não entram no repasse; sem marcação,
                ela não recebe atendimentos dessa especialidade. Convênios, horários e observações ficam em{" "}
                <Link className="btn-link" href="/fisioterapeutas">Fisioterapeutas</Link>.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 bg-slate-50">Profissional</th>
                    <th className="num">% do atendimento</th>
                    {procedures.map((p) => <th key={p.id} className="min-w-28 text-center normal-case">{p.name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {physios.map((p) => (
                    <tr key={p.id}>
                      <td className="sticky left-0 z-10 bg-white font-medium">
                        <input type="hidden" name="shown" value={p.id} />
                        <Link className="hover:underline" href={`/fisioterapeutas/${p.id}`}>{p.name}</Link>
                      </td>
                      <td className="num">
                        <div className="flex items-center justify-end gap-1">
                          <input
                            className="input w-20 text-right placeholder:text-amber-500"
                            name={`pct_${p.id}`}
                            defaultValue={p.sharePct == null ? "" : percentToInput(p.sharePct)}
                            placeholder="pendente"
                            inputMode="decimal"
                            aria-label={`Percentual de ${p.name}`}
                          />
                          <span className="text-sm text-slate-500">%</span>
                        </div>
                      </td>
                      {procedures.map((proc) => (
                        <td key={proc.id} className="text-center">
                          <input
                            type="checkbox"
                            name={`allow_${p.id}_${proc.id}`}
                            defaultChecked={proc.rates.some((r) => r.physiotherapistId === p.id && r.allowed)}
                            className="h-4 w-4 accent-sky-700"
                            aria-label={`${p.name} atende ${proc.name}`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {physios.length === 0 && (
              <p className="text-sm text-slate-500">
                Nenhuma profissional ativa. <Link className="btn-link" href="/fisioterapeutas">Cadastrar fisioterapeutas</Link>.
              </p>
            )}
          </ActionForm>
        </>
      )}

      {procedures.map((p) => <form key={p.id} id={`del-proc-${p.id}`} action={deleteProcedure.bind(null, p.id)} hidden />)}
      {convenios.map((c) => <form key={c.id} id={`del-conv-${c.id}`} action={deleteConvenio.bind(null, c.id)} hidden />)}
    </>
  );
}
