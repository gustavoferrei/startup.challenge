"use client";

import { startTransition, useActionState, useState } from "react";
import type { FormState } from "@/app/actions/auth";
import { WEEKDAYS, type Slot } from "@/lib/rules";

type Option = { id: string; name: string };

export function PhysioForm({ action, procedures, convenios, initial }: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  procedures: Option[];
  convenios: Option[];
  initial: {
    name: string;
    active: boolean;
    acceptsPrivate: boolean | null;
    sharePct: string;
    notes: string;
    procedureIds: string[];
    convenioIds: string[];
    slots: Slot[];
  };
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [slots, setSlots] = useState<Slot[]>(initial.slots);
  const priv = initial.acceptsPrivate === true ? "sim" : initial.acceptsPrivate === false ? "nao" : "pendente";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      className="space-y-6"
    >
      <section className="card grid gap-4 p-5 sm:grid-cols-[2fr_1fr_1.2fr]">
        <div>
          <label className="label" htmlFor="name">Nome (como aparece na agenda)</label>
          <input className="input" id="name" name="name" required defaultValue={initial.name} />
        </div>
        <div>
          <label className="label" htmlFor="sharePct">% do valor do atendimento</label>
          <div className="flex items-center gap-2">
            <input
              className="input w-24 text-right placeholder:text-amber-500"
              id="sharePct"
              name="sharePct"
              inputMode="decimal"
              defaultValue={initial.sharePct}
              placeholder="pendente"
            />
            <span className="text-sm text-slate-500">%</span>
          </div>
        </div>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={initial.active} className="h-4 w-4 accent-teal-700" />
          Ativa (recebe atendimentos)
        </label>
      </section>

      <section className="card p-5">
        <h2 className="mb-1 text-sm font-semibold">Especialidades que realiza</h2>
        <p className="mb-3 text-xs text-slate-500">Marque só as que ela realiza. Atendimentos de especialidades desmarcadas viram erro na importação.</p>
        {procedures.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhuma especialidade cadastrada.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {procedures.map((p) => (
              <label key={p.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm has-[:checked]:border-sky-300 has-[:checked]:bg-sky-50">
                <input type="checkbox" name={`proc_${p.id}`} defaultChecked={initial.procedureIds.includes(p.id)} className="h-4 w-4 accent-sky-700" />
                {p.name}
              </label>
            ))}
          </div>
        )}
      </section>

      <section className="card grid gap-6 p-5 lg:grid-cols-[2fr_1fr]">
        <div>
          <h2 className="mb-1 text-sm font-semibold">Convênios pelos quais atende</h2>
          <p className="mb-3 text-xs text-slate-500">Sem nenhum marcado, os convênios dela ficam pendentes.</p>
          {convenios.length === 0 ? (
            <p className="text-sm text-slate-500">Nenhum convênio cadastrado.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {convenios.map((c) => (
                <label key={c.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm has-[:checked]:border-indigo-300 has-[:checked]:bg-indigo-50">
                  <input type="checkbox" name={`conv_${c.id}`} defaultChecked={initial.convenioIds.includes(c.id)} className="h-4 w-4 accent-indigo-700" />
                  {c.name}
                </label>
              ))}
            </div>
          )}
        </div>
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Atendimento particular</legend>
          <div className="mt-3 space-y-2 text-sm">
            {[
              ["sim", "Sim, atende particular"],
              ["nao", "Não atende particular"],
              ["pendente", "Pendente (não informado)"],
            ].map(([value, label]) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="acceptsPrivate" value={value} defaultChecked={priv === value} className="h-4 w-4 accent-teal-700" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="card p-5">
        <h2 className="mb-1 text-sm font-semibold">Disponibilidade de horários</h2>
        <p className="mb-3 text-xs text-slate-500">Um horário por linha. Sem horários, a disponibilidade dela fica pendente.</p>
        <div className="space-y-2">
          {slots.map((s, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <select
                className="input w-36"
                name="slot_weekday"
                value={s.weekday}
                onChange={(e) => setSlots(slots.map((x, j) => (j === i ? { ...x, weekday: Number(e.target.value) } : x)))}
                aria-label={`Dia do horário ${i + 1}`}
              >
                {WEEKDAYS.map((d, n) => <option key={n} value={n}>{d}</option>)}
              </select>
              <input
                className="input w-28" type="time" name="slot_start" value={s.start} required
                onChange={(e) => setSlots(slots.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))}
                aria-label={`Início do horário ${i + 1}`}
              />
              <span className="text-sm text-slate-500">até</span>
              <input
                className="input w-28" type="time" name="slot_end" value={s.end} required
                onChange={(e) => setSlots(slots.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))}
                aria-label={`Fim do horário ${i + 1}`}
              />
              <button type="button" className="btn-danger" onClick={() => setSlots(slots.filter((_, j) => j !== i))}>Remover</button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="btn-secondary mt-3"
          onClick={() => setSlots([...slots, { weekday: 1, start: "08:00", end: "12:00" }])}
        >
          + Adicionar horário
        </button>
      </section>

      <section className="card p-5">
        <label className="label" htmlFor="notes">Observações específicas</label>
        <textarea className="input" id="notes" name="notes" rows={3} defaultValue={initial.notes} placeholder="Ex.: só atende adultos; não atende às sextas no feriado…" />
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={pending}>{pending ? "Salvando..." : "Salvar cadastro"}</button>
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p className="text-sm text-teal-700">{state.ok}</p>}
      </div>
    </form>
  );
}
