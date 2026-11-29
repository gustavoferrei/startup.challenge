"use client";

import { useActionState, useState } from "react";
import { titularAnonymize, titularLookup, type TitularState } from "@/app/actions/privacidade";

export function TitularTool() {
  const [found, lookup, searching] = useActionState<TitularState, FormData>(titularLookup, undefined);
  const [anon, anonymize, anonymizing] = useActionState<TitularState, FormData>(titularAnonymize, undefined);
  const [name, setName] = useState("");
  const result = found && "rows" in found ? found : null;

  return (
    <div className="space-y-4">
      <form action={lookup} className="flex flex-wrap items-end gap-3">
        <div className="min-w-64 flex-1">
          <label className="label" htmlFor="patient">Nome completo do paciente</label>
          <input
            className="input"
            id="patient"
            name="patient"
            required
            minLength={3}
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Como aparece na agenda"
          />
        </div>
        <button className="btn-secondary" disabled={searching}>{searching ? "Procurando..." : "Procurar"}</button>
      </form>
      {found && "error" in found && <p className="text-sm text-red-600">{found.error}</p>}

      {result && (
        <div className="space-y-4 rounded-lg border border-slate-200 p-4">
          <p className="text-sm">
            <strong>{result.count}</strong> atendimento(s) encontrado(s) para esse nome.
            {result.count > result.rows.length && ` Mostrando os ${result.rows.length} primeiros.`}
          </p>
          {result.rows.length > 0 && (
            <>
              <div className="max-h-64 overflow-auto">
                <table className="table">
                  <thead><tr><th>Data</th><th>Especialidade</th><th>Fisioterapeuta</th><th>Convênio</th><th className="num">Valor</th></tr></thead>
                  <tbody>
                    {result.rows.map((r, i) => (
                      <tr key={i}><td>{r.date}</td><td>{r.specialty}</td><td>{r.physio}</td><td>{r.convenio}</td><td className="num">{r.gross}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-start gap-6">
                <form method="post" action="/seguranca/titular">
                  <input type="hidden" name="patient" value={result.name} />
                  <button className="btn-secondary">Exportar dados do paciente (CSV)</button>
                  <p className="mt-1 max-w-xs text-xs text-slate-500">Para atender pedido de acesso ou portabilidade.</p>
                </form>
                <form action={anonymize} className="max-w-sm space-y-2">
                  <input type="hidden" name="patient" value={result.name} />
                  <label className="flex items-start gap-2 text-sm text-slate-700">
                    <input type="checkbox" name="confirm" required className="mt-0.5 h-4 w-4 accent-rose-600" />
                    Entendo que o nome será apagado de forma definitiva desses atendimentos. Os valores continuam no repasse.
                  </label>
                  <button className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60" disabled={anonymizing}>
                    {anonymizing ? "Anonimizando..." : "Anonimizar paciente"}
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      )}
      {anon && "error" in anon && <p className="text-sm text-red-600">{anon.error}</p>}
      {anon && "done" in anon && anon.done && <p className="text-sm text-teal-700">{anon.done}</p>}
    </div>
  );
}
