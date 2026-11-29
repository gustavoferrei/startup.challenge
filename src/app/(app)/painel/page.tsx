import Link from "next/link";
import { BarList, SplitBars, SplitLegend } from "@/components/Charts";
import { db } from "@/lib/db";
import { formatCents, nameKey } from "@/lib/format";
import { readFilters, toQuery, whereFor } from "@/lib/report";
import { isCoverageStatus } from "@/lib/rules";
import { requireUser } from "@/lib/session";

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export default async function DashboardPage({ searchParams }: PageProps<"/painel">) {
  const { clinicId } = await requireUser();
  const filters = readFilters(await searchParams);
  const where = whereFor(clinicId, filters);

  const [appointments, physios, procedures, convenios] = await Promise.all([
    db.appointment.findMany({
      where,
      select: { date: true, physiotherapistId: true, procedureId: true, convenioId: true, valueCents: true, grossCents: true },
    }),
    db.physiotherapist.findMany({
      where: { clinicId },
      orderBy: { name: "asc" },
      include: {
        _count: { select: { rates: { where: { allowed: true } }, availability: true, convenioRates: { where: { accepts: true } } } },
      },
    }),
    db.procedure.findMany({ where: { clinicId }, orderBy: { name: "asc" } }),
    db.convenio.findMany({ where: { clinicId }, orderBy: [{ isPrivate: "desc" }, { name: "asc" }], include: { coverage: true } }),
  ]);

  const physioName = new Map(physios.map((p) => [p.id, p.name]));
  const procName = new Map(procedures.map((p) => [p.id, p.name]));
  const convById = new Map(convenios.map((c) => [c.id, c]));
  const isPrivate = (id: string | null) => !id || !!convById.get(id)?.isPrivate;

  const count = <K,>(key: (a: (typeof appointments)[number]) => K) => {
    const m = new Map<K, number>();
    for (const a of appointments) m.set(key(a), (m.get(key(a)) ?? 0) + 1);
    return m;
  };
  const total = appointments.length;
  const privateCount = appointments.filter((a) => isPrivate(a.convenioId)).length;
  const convCount = total - privateCount;
  const totalCents = appointments.reduce((s, a) => s + a.valueCents, 0);
  const grossTotal = appointments.reduce((s, a) => s + (a.grossCents ?? 0), 0);

  const bySpecialty = [...count((a) => a.procedureId)]
    .map(([id, value]) => ({ label: procName.get(id) ?? "?", value, tone: "sky" as const }))
    .sort((a, b) => b.value - a.value);

  const byConvenio = [...count((a) => (isPrivate(a.convenioId) ? "__particular" : a.convenioId!))]
    .map(([id, value]) => ({
      label: id === "__particular" ? "Particular" : convById.get(id)?.name ?? "?",
      value,
      tone: id === "__particular" ? ("teal" as const) : ("indigo" as const),
    }))
    .sort((a, b) => b.value - a.value);

  const perPhysio = new Map<string, { particular: number; convenio: number }>();
  for (const a of appointments) {
    const t = perPhysio.get(a.physiotherapistId) ?? { particular: 0, convenio: 0 };
    if (isPrivate(a.convenioId)) t.particular++;
    else t.convenio++;
    perPhysio.set(a.physiotherapistId, t);
  }
  const byPhysio = [...perPhysio]
    .map(([id, t]) => ({ label: physioName.get(id) ?? "?", ...t }))
    .sort((a, b) => b.particular + b.convenio - (a.particular + a.convenio));

  const perMonth = new Map<string, { particular: number; convenio: number }>();
  for (const a of appointments) {
    const key = `${a.date.getUTCFullYear()}-${String(a.date.getUTCMonth() + 1).padStart(2, "0")}`;
    const t = perMonth.get(key) ?? { particular: 0, convenio: 0 };
    if (isPrivate(a.convenioId)) t.particular++;
    else t.convenio++;
    perMonth.set(key, t);
  }
  const byMonth = [...perMonth]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, t]) => ({ label: `${MONTHS[Number(key.slice(5)) - 1]}/${key.slice(0, 4)}`, ...t }));

  const activePhysios = physios.filter((p) => p.active);
  const nonPrivate = convenios.filter((c) => !c.isPrivate);
  const pendencies = [
    { label: "fisioterapeuta(s) sem especialidade marcada", n: activePhysios.filter((p) => p._count.rates === 0).length, href: "/fisioterapeutas" },
    { label: "fisioterapeuta(s) com atendimento particular pendente", n: activePhysios.filter((p) => p.acceptsPrivate === null).length, href: "/fisioterapeutas" },
    { label: "fisioterapeuta(s) sem percentual de repasse", n: activePhysios.filter((p) => p.sharePct == null).length, href: "/especialidades" },
    { label: "fisioterapeuta(s) sem horários cadastrados", n: activePhysios.filter((p) => p._count.availability === 0).length, href: "/fisioterapeutas" },
    {
      label: "cobertura(s) plano × especialidade pendentes",
      n: nonPrivate.reduce((s, c) => s + procedures.filter((p) => !isCoverageStatus(c.coverage.find((x) => x.procedureId === p.id)?.status)).length, 0),
      href: "/especialidades",
    },
    {
      label: "valor(es) por plano × especialidade pendentes",
      n: convenios.reduce((s, c) => s + procedures.filter((p) => {
        const cov = c.coverage.find((x) => x.procedureId === p.id);
        const accepted = c.isPrivate || cov?.status === "coberto" || cov?.status === "confirmar";
        return accepted && cov?.cents == null;
      }).length, 0),
      href: "/especialidades",
    },
  ].filter((x) => x.n > 0);

  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Painel</h1>
          <p className="mt-1 text-sm text-slate-500">Visão geral dos atendimentos importados.</p>
        </div>
        <div className="flex gap-2">
          <Link className="btn" href="/importar">Importar agenda</Link>
        </div>
      </div>

      <form className="card mb-6 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_1.3fr_1.3fr_auto]">
        <div>
          <label className="label" htmlFor="de">De</label>
          <input className="input" type="date" id="de" name="de" defaultValue={filters.de} />
        </div>
        <div>
          <label className="label" htmlFor="ate">Até</label>
          <input className="input" type="date" id="ate" name="ate" defaultValue={filters.ate} />
        </div>
        <div>
          <label className="label" htmlFor="fisio">Profissional</label>
          <select className="input" id="fisio" name="fisio" defaultValue={filters.fisio ?? ""}>
            <option value="">Todas</option>
            {physios.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="proc">Especialidade</label>
          <select className="input" id="proc" name="proc" defaultValue={filters.proc ?? ""}>
            <option value="">Todas</option>
            {procedures.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="conv">Convênio</label>
          <select className="input" id="conv" name="conv" defaultValue={filters.conv ?? ""}>
            <option value="">Todos</option>
            {convenios.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="flex items-end gap-3">
          <button className="btn">Filtrar</button>
          <Link className="btn-link pb-2" href="/painel">Limpar</Link>
        </div>
      </form>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Atendimentos" value={String(total)} />
        <Kpi label="Particulares" value={String(privateCount)} sub={`${pct(privateCount)}% do total`} tone="text-teal-700" />
        <Kpi label="Por convênio" value={String(convCount)} sub={`${pct(convCount)}% do total`} tone="text-indigo-700" />
        <Kpi label="Repasse no período" value={formatCents(totalCents)} sub={<>de {formatCents(grossTotal)} em atendimentos · <Link className="btn-link text-xs" href={`/repasses${toQuery(filters)}`}>ver repasses</Link></>} />
      </div>

      {pendencies.length > 0 && (
        <div className="card mb-6 border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="mb-1 font-semibold">Pendências de cadastro</div>
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {pendencies.map((p) => (
              <li key={p.label}><Link className="hover:underline" href={p.href}><strong>{p.n}</strong> {p.label}</Link></li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Particular × convênio">
          <div className="mb-2"><SplitLegend /></div>
          <div className="flex h-6 overflow-hidden rounded-lg bg-slate-100">
            <div className="flex items-center justify-center bg-teal-600 text-xs text-white" style={{ width: `${pct(privateCount)}%` }}>
              {pct(privateCount) >= 10 && `${pct(privateCount)}%`}
            </div>
            <div className="flex items-center justify-center bg-indigo-500 text-xs text-white" style={{ width: `${pct(convCount)}%` }}>
              {pct(convCount) >= 10 && `${pct(convCount)}%`}
            </div>
          </div>
          <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">Por mês</h3>
          <SplitBars rows={byMonth} legend={false} />
        </Panel>

        <Panel title="Procedimentos mais realizados">
          <ol className="space-y-1.5">
            {bySpecialty.slice(0, 5).map((s, i) => (
              <li key={s.label} className="flex items-center gap-3 text-sm">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-100 text-xs font-semibold text-sky-800">{i + 1}</span>
                <span className="flex-1 truncate">{s.label}</span>
                <span className="tabular-nums text-slate-600">{s.value}</span>
              </li>
            ))}
            {!bySpecialty.length && <p className="py-6 text-center text-sm text-slate-500">Sem dados no período.</p>}
          </ol>
        </Panel>

        <Panel title="Atendimentos por especialidade">
          <BarList rows={bySpecialty} />
        </Panel>

        <Panel title="Atendimentos por convênio">
          <BarList rows={byConvenio} />
        </Panel>

        <Panel title="Distribuição por profissional" className="lg:col-span-2">
          <SplitBars rows={byPhysio} />
          {byPhysio.length > 0 && (
            <table className="table mt-5">
              <thead>
                <tr><th>Fisioterapeuta</th><th className="num">Particular</th><th className="num">Convênio</th><th className="num">Total</th><th className="num">% dos atendimentos</th></tr>
              </thead>
              <tbody>
                {[...byPhysio].sort((a, b) => nameKey(a.label).localeCompare(nameKey(b.label))).map((p) => (
                  <tr key={p.label}>
                    <td>{p.label}</td>
                    <td className="num text-teal-700">{p.particular}</td>
                    <td className="num text-indigo-700">{p.convenio}</td>
                    <td className="num font-semibold">{p.particular + p.convenio}</td>
                    <td className="num">{pct(p.particular + p.convenio)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      </div>
    </>
  );
}

function Kpi({ label, value, sub, tone = "" }: { label: string; value: string; sub?: React.ReactNode; tone?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${tone}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

function Panel({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      <h2 className="mb-4 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}
