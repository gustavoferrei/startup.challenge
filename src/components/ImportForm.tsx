"use client";

import Link from "next/link";
import { startTransition, useActionState, useRef, useState } from "react";
import { processImport, saveImportValues, type ImportState } from "@/app/actions/importar";
import { addMissingConvenios, addMissingPhysios, addProcedureAlias } from "@/app/actions/cadastros";
import type { RowStatus } from "@/lib/csv";
import { formatCents } from "@/lib/format";

const STATUS_STYLE: Record<RowStatus, string> = {
  ok: "bg-teal-50 text-teal-800",
  erro: "bg-red-50 text-red-700",
  ignorado: "bg-slate-100 text-slate-600",
  duplicado: "bg-amber-50 text-amber-800",
};

export function ImportForm() {
  const [state, dispatch, pending] = useActionState(processImport, undefined);
  const formRef = useRef<HTMLFormElement>(null);

  function send(intent: "preview" | "commit") {
    const form = formRef.current;
    if (!form) return;
    const fd = new FormData(form);
    fd.set("intent", intent);
    startTransition(() => dispatch(fd));
  }

  async function createMissing(physios: string[], convenios: string[]) {
    if (physios.length) await addMissingPhysios(physios);
    if (convenios.length) await addMissingConvenios(convenios);
    send("preview");
  }

  const preview = state && state.kind !== "error" ? state : null;

  return (
    <div className="space-y-6">
      <form
        ref={formRef}
        onSubmit={(e) => {
          e.preventDefault();
          send("preview");
        }}
        className="card flex flex-wrap items-end gap-4 p-5"
      >
        <div className="min-w-64 flex-1">
          <label className="label" htmlFor="file">Arquivo da agenda (.csv)</label>
          <input
            id="file"
            name="file"
            type="file"
            accept=".csv,text/csv"
            required
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-slate-200"
          />
        </div>
        <button className="btn-secondary" disabled={pending}>{pending ? "Processando..." : "Validar arquivo"}</button>
        {preview?.kind === "preview" && preview.counts.ok > 0 && (
          <button type="button" className="btn" disabled={pending} onClick={() => send("commit")}>
            Importar {preview.counts.ok} atendimento(s)
          </button>
        )}
      </form>

      {state?.kind === "error" && <div className="card border-red-200 bg-red-50 p-4 text-sm text-red-700">{state.error}</div>}

      {preview && (
        <>
          {preview.kind === "done" && (
            <div className="card flex flex-wrap items-center justify-between gap-3 border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
              <span><strong>{preview.message}</strong> As linhas com problema não foram importadas.</span>
              <Link className="btn" href="/repasses">Ver repasses</Link>
            </div>
          )}

          <p className="text-xs text-slate-500">
            Formato reconhecido:{" "}
            {preview.format === "relatorio"
              ? "relatório \"Agenda de Consultas\" (fisioterapeuta e procedimento da linha MÉDICO; data do início do período)"
              : "planilha com cabeçalho"}
          </p>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Stat label="Linhas no arquivo" value={preview.counts.total} />
            <Stat label="Válidas" value={preview.counts.ok} tone="text-teal-700" />
            <Stat label="Com erro" value={preview.counts.erro} tone="text-red-600" />
            <Stat label="Duplicadas" value={preview.counts.duplicado} tone="text-amber-700" />
            <Stat label="Faltas/cancelamentos" value={preview.counts.ignorado} tone="text-slate-500" />
          </div>

          <AutoCreatedNotice created={preview.autoCreated} />

          {preview.kind === "preview" && (preview.pending.values.length > 0 || preview.pending.shares.length > 0) && (
            <PendingValuesForm
              key={JSON.stringify(preview.pending)}
              pending={preview.pending}
              disabled={pending}
              onSaved={() => send("preview")}
            />
          )}

          {(preview.unknownPhysios.length > 0 || preview.unknownConvenios.length > 0 || preview.unknownProcedures.length > 0) && (
            <div className="card space-y-3 border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              {preview.unknownPhysios.length > 0 && (
                <div>Fisioterapeutas que não estão no cadastro: <strong>{preview.unknownPhysios.join(", ")}</strong></div>
              )}
              {preview.unknownConvenios.length > 0 && (
                <div>
                  Convênios que não estão no cadastro: <strong>{preview.unknownConvenios.join(", ")}</strong>.
                  Serão criados com a cobertura pendente (preencha depois em{" "}
                  <Link className="btn-link" href="/especialidades">Especialidades e convênios</Link>).
                </div>
              )}
              {preview.kind === "preview" && (preview.unknownPhysios.length > 0 || preview.unknownConvenios.length > 0) && (
                <button
                  className="btn-secondary"
                  disabled={pending}
                  onClick={() => createMissing(preview.unknownPhysios, preview.unknownConvenios)}
                >
                  Cadastrar e validar de novo
                </button>
              )}
              {preview.unknownProcedures.length > 0 && (
                <div className="space-y-2">
                  <div>
                    Nomes de especialidade que o sistema não reconhece. Diga a qual especialidade cada um corresponde
                    (o vínculo fica salvo para as próximas agendas) ou{" "}
                    <Link className="btn-link" href="/especialidades">cadastre uma especialidade nova</Link>:
                  </div>
                  {preview.unknownProcedures.map((name) => (
                    <AliasPicker
                      key={name}
                      name={name}
                      procedures={preview.procedures}
                      disabled={pending || preview.kind !== "preview"}
                      onLink={async (procId) => {
                        await addProcedureAlias(name, procId);
                        send("preview");
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {preview.byPhysio.length > 0 && (
            <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
              <div className="card overflow-x-auto">
                <div className="px-4 pt-4 text-sm font-semibold">
                  Repasse {preview.kind === "done" ? "importado" : "a importar"}: {formatCents(preview.totalCents)}
                  <span className="ml-2 font-normal text-slate-500">de {formatCents(preview.grossCents)} em atendimentos</span>
                </div>
                <table className="table mt-2">
                  <thead>
                    <tr><th>Fisioterapeuta</th><th className="num">Particular</th><th className="num">Convênios</th><th className="num">Total</th></tr>
                  </thead>
                  <tbody>
                    {preview.byPhysio.map((p) => (
                      <tr key={p.name}>
                        <td>{p.name}</td>
                        <td className="num">{p.particular.count} · {formatCents(p.particular.cents)}</td>
                        <td className="num">{p.convenios.count} · {formatCents(p.convenios.cents)}</td>
                        <td className="num font-semibold">{formatCents(p.cents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="card overflow-x-auto">
                <div className="px-4 pt-4 text-sm font-semibold">Por convênio</div>
                <table className="table mt-2">
                  <thead><tr><th>Convênio</th><th className="num">Atend.</th><th className="num">Repasse</th></tr></thead>
                  <tbody>
                    {preview.byConvenio.map((c) => (
                      <tr key={c.name}>
                        <td className={c.isPrivate ? "font-medium text-teal-800" : ""}>{c.name}</td>
                        <td className="num">{c.count}</td>
                        <td className="num">{formatCents(c.cents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {preview.problems.length > 0 && (
            <div className="card overflow-x-auto">
              <div className="px-4 pt-4 text-sm font-semibold">Linhas que não serão importadas</div>
              <table className="table mt-2">
                <thead>
                  <tr><th>Linha</th><th>Situação</th><th>Data</th><th>Paciente</th><th>Fisioterapeuta</th><th>Procedimento</th><th>Convênio</th><th>Motivo</th></tr>
                </thead>
                <tbody>
                  {preview.problems.map((r) => (
                    <tr key={r.line}>
                      <td className="tabular-nums text-slate-500">{r.line}</td>
                      <td><span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[r.status]}`}>{r.status}</span></td>
                      <td className="whitespace-nowrap">{r.raw.data}</td>
                      <td>{r.raw.paciente}</td>
                      <td>{r.raw.fisioterapeuta}</td>
                      <td>{r.raw.procedimento}</td>
                      <td>{r.raw.convenio || "Particular"}</td>
                      <td className="text-slate-600">{r.messages.join("; ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {preview.warned.length > 0 && (
            <div className="card overflow-x-auto">
              <div className="px-4 pt-4 text-sm font-semibold">
                Linhas válidas com aviso ({preview.warningCount}): {preview.kind === "done" ? "foram importadas" : "serão importadas"}, mas
                há cadastro pendente ou cobertura a confirmar
              </div>
              <table className="table mt-2">
                <thead><tr><th>Linha</th><th>Data</th><th>Paciente</th><th>Fisioterapeuta</th><th>Especialidade</th><th>Convênio</th><th>Aviso</th></tr></thead>
                <tbody>
                  {preview.warned.map((r) => (
                    <tr key={r.line}>
                      <td className="tabular-nums text-slate-500">{r.line}</td>
                      <td className="whitespace-nowrap">{r.raw.data}</td>
                      <td>{r.patientName}</td>
                      <td>{r.physiotherapistName}</td>
                      <td>{r.procedureName}</td>
                      <td>{r.convenioName}</td>
                      <td className="text-amber-800">{r.warnings.join("; ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

type Preview = Extract<NonNullable<ImportState>, { kind: "preview" | "done" }>;

function AutoCreatedNotice({ created }: { created: Preview["autoCreated"] }) {
  const groups = [
    { label: "Fisioterapeutas", names: created.physios },
    { label: "Especialidades", names: created.procedures },
    { label: "Convênios", names: created.convenios },
  ].filter((g) => g.names.length);
  if (!groups.length && !created.links) return null;
  return (
    <div className="card space-y-1 border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
      <div className="font-semibold">Cadastrado automaticamente a partir da agenda</div>
      {groups.map((g) => (
        <div key={g.label}>{g.label}: <strong>{g.names.join(", ")}</strong></div>
      ))}
      {created.links > 0 && (
        <div>
          {created.links} vínculo(s) completado(s) com o que a agenda mostra: especialidades que cada fisioterapeuta atende,
          convênios por que atende e cobertura de cada convênio.
        </div>
      )}
      <div className="text-teal-800">
        Revise quando quiser em <Link className="btn-link" href="/fisioterapeutas">Fisioterapeutas</Link> e{" "}
        <Link className="btn-link" href="/especialidades">Especialidades e convênios</Link>.
      </div>
    </div>
  );
}

function PendingValuesForm({ pending, disabled, onSaved }: {
  pending: Preview["pending"];
  disabled: boolean;
  onSaved: () => void;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <form
      className="card space-y-4 border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError("");
        const res = await saveImportValues(new FormData(e.currentTarget));
        setSaving(false);
        if (res.error) setError(res.error);
        else onSaved();
      }}
    >
      <div>
        <div className="font-semibold">Falta só o que a agenda não informa</div>
        <div>
          Preencha os valores abaixo uma vez: ficam salvos para as próximas agendas. Campo vazio continua pendente.
          Dica: com as colunas <code>valor</code> e <code>percentual</code> no CSV, este passo é pulado.
        </div>
      </div>

      {pending.values.length > 0 && (
        <div className="overflow-x-auto rounded-lg bg-white">
          <table className="table">
            <thead>
              <tr><th>Convênio</th><th>Especialidade</th><th className="num">Atend.</th><th>Valor por atendimento (R$)</th></tr>
            </thead>
            <tbody>
              {pending.values.map((v) => (
                <tr key={`${v.convenioId}_${v.procedureId}`}>
                  <td>{v.convenioName}</td>
                  <td>{v.procedureName}</td>
                  <td className="num">{v.rows}</td>
                  <td>
                    <input
                      className="input w-32"
                      name={`val_${v.convenioId}_${v.procedureId}`}
                      inputMode="decimal"
                      placeholder="80,00"
                      aria-label={`Valor de ${v.procedureName} pelo ${v.convenioName}`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pending.shares.length > 0 && (
        <div className="overflow-x-auto rounded-lg bg-white">
          <table className="table">
            <thead>
              <tr><th>Fisioterapeuta</th><th className="num">Atend.</th><th>% que ela recebe</th></tr>
            </thead>
            <tbody>
              {pending.shares.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td className="num">{s.rows}</td>
                  <td>
                    <input
                      className="input w-24"
                      name={`pct_${s.id}`}
                      inputMode="decimal"
                      placeholder="50"
                      aria-label={`Percentual de ${s.name}`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {error && <div className="text-red-700">{error}</div>}
      <button className="btn" disabled={disabled || saving}>{saving ? "Salvando..." : "Salvar e validar de novo"}</button>
    </form>
  );
}

function AliasPicker({ name, procedures, disabled, onLink }: {
  name: string;
  procedures: { id: string; name: string }[];
  disabled: boolean;
  onLink: (procedureId: string) => void;
}) {
  const [procId, setProcId] = useState("");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded bg-white px-2 py-1 font-mono text-xs">{name}</span>
      <span>é</span>
      <select className="input w-auto" value={procId} onChange={(e) => setProcId(e.target.value)} aria-label={`Especialidade de ${name}`}>
        <option value="">escolha a especialidade…</option>
        {procedures.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <button className="btn-secondary" disabled={disabled || !procId} onClick={() => onLink(procId)}>Vincular e validar de novo</button>
    </div>
  );
}

function Stat({ label, value, tone = "" }: { label: string; value: number; tone?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${tone}`}>{value}</div>
    </div>
  );
}
