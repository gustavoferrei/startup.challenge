"use client";

import { useState } from "react";
import { COVERAGE_INFO, COVERAGE_STATUSES, type CoverageOrPending } from "@/lib/rules";

export function CoverageCell({ convId, procId, status, value, label }: {
  convId: string;
  procId: string;
  status: CoverageOrPending;
  value: string;
  label: string;
}) {
  const [s, setS] = useState<CoverageOrPending>(status);
  const noValue = s === "nao_atende" || s === "particular";
  return (
    <div className="min-w-44 space-y-1">
      <select
        name={`cov_${convId}_${procId}`}
        value={s === "pendente" ? "" : s}
        onChange={(e) => setS((e.target.value || "pendente") as CoverageOrPending)}
        aria-label={`Cobertura: ${label}`}
        className={`w-full rounded-lg px-2 py-1.5 text-xs font-medium ring-1 ring-inset outline-none focus:ring-2 ${COVERAGE_INFO[s].cls}`}
      >
        <option value="">Pendente</option>
        {COVERAGE_STATUSES.map((v) => <option key={v} value={v}>{COVERAGE_INFO[v].label}</option>)}
      </select>
      <div className={`flex items-center gap-1 ${noValue ? "opacity-40" : ""}`}>
        <span className="text-xs text-slate-500">R$</span>
        <input
          className="input py-1 text-right text-sm placeholder:text-amber-500"
          name={`val_${convId}_${procId}`}
          defaultValue={value}
          placeholder={noValue ? "—" : "pendente"}
          readOnly={noValue}
          tabIndex={noValue ? -1 : undefined}
          inputMode="decimal"
          aria-label={`Valor: ${label}`}
        />
      </div>
    </div>
  );
}

export function PrivateValueCell({ convId, procId, value, label }: { convId: string; procId: string; value: string; label: string }) {
  return (
    <div className="flex min-w-32 items-center gap-1">
      <span className="text-xs text-slate-500">R$</span>
      <input
        className="input py-1 text-right text-sm placeholder:text-amber-500"
        name={`val_${convId}_${procId}`}
        defaultValue={value}
        placeholder="pendente"
        inputMode="decimal"
        aria-label={`Valor: ${label}`}
      />
    </div>
  );
}
