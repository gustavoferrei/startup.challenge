import Link from "next/link";
import { PageTitle } from "@/components/PageTitle";
import { db } from "@/lib/db";
import { formatCents, formatDate, formatPercent, toISODate } from "@/lib/format";
import { decryptText } from "@/lib/crypto";
import { readFilters, toQuery, whereWithSearch } from "@/lib/report";
import { requireUser } from "@/lib/session";

const DETAIL_LIMIT = 300;

type Split = { count: number; cents: number };
const empty = (): Split => ({ count: 0, cents: 0 });
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "pt-BR");

function monthRange(offset: number) {
  const now = new Date();
  const start = new Date(Date.UTC(now.getFullYear(), now.getMonth() + offset, 1));
  const end = new Date(Date.UTC(now.getFullYear(), now.getMonth() + offset + 1, 0));
  return { de: toISODate(start), ate: toISODate(end) };
}

export default async function ReportPage({ searchParams }: PageProps<"/repasses">) {
  const { clinicId } = await requireUser();
  const filters = readFilters(await searchParams);
  const where = await whereWithSearch(clinicId, filters);
  const groupBy = filters.agrupar ?? "convenio";

  const [physios, procedures, convenios, byConv, byProc, rows, totalCount, grossSum] = await Promise.all([
    db.physiotherapist.findMany({ where: { clinicId }, orderBy: { name: "asc" } }),
    db.procedure.findMany({ where: { clinicId }, orderBy: { name: "asc" } }),
    db.convenio.findMany({ where: { clinicId }, orderBy: [{ isPrivate: "desc" }, { name: "asc" }] }),
    db.appointment.groupBy({ by: ["physiotherapistId", "convenioId"], where, _count: true, _sum: { valueCents: true } }),
    groupBy === "procedimento"
      ? db.appointment.groupBy({ by: ["physiotherapistId", "procedureId"], where, _count: true, _sum: { valueCents: true } })
      : Promise.resolve([]),
    db.appointment.findMany({
      where,
      orderBy: [{ date: "asc" }],
      take: DETAIL_LIMIT,
      include: {
        physiotherapist: { select: { name: true } },
        procedure: { select: { name: true } },
        convenio: { select: { name: true, isPrivate: true } },
      },
    }),
    db.appointment.count({ where }),
    db.appointment.aggregate({ where, _sum: { grossCents: true } }),
  ]);

  const physioName = new Map(physios.map((p) => [p.id, p.name]));
  const procName = new Map(procedures.map((p) => [p.id, p.name]));
  const convById = new Map(convenios.map((c) => [c.id, c]));
  const isPrivate = (convenioId: string | null) => !convenioId || !!convById.get(convenioId)?.isPrivate;
  const convName = (convenioId: string | null) => (convenioId ? convById.get(convenioId)?.name ?? "?" : "Particular");

  const summaryMap = new Map<string, { id: string; name: string; particular: Split; convenios: Split; total: Split }>();
  for (const g of byConv) {
    const s = summaryMap.get(g.physiotherapistId) ?? {
      id: g.physiotherapistId, name: physioName.get(g.physiotherapistId) ?? "?", particular: empty(), convenios: empty(), total: empty(),
    };
    const cents = g._sum.valueCents ?? 0;
    for (const part of [isPrivate(g.convenioId) ? s.particular : s.convenios, s.total]) {
      part.count += g._count;
      part.cents += cents;
    }
    summaryMap.set(g.physiotherapistId, s);
  }
  const summary = [...summaryMap.values()].sort(byName);
  const totals = { particular: empty(), convenios: empty(), total: empty() };
  for (const s of summary) {
    for (const k of ["particular", "convenios", "total"] as const) {
      totals[k].count += s[k].count;
      totals[k].cents += s[k].cents;
    }
  }

  const breakdown = summary.map((s) => ({
    ...s,
    items:
      groupBy === "procedimento"
        ? byProc
            .filter((g) => g.physiotherapistId === s.id)
            .map((g) => ({ name: procName.get(g.procedureId) ?? "?", private: false, count: g._count, cents: g._sum.valueCents ?? 0 }))
            .sort(byName)
        : byConv
            .filter((g) => g.physiotherapistId === s.id)
            .map((g) => ({ name: convName(g.convenioId), private: isPrivate(g.convenioId), count: g._count, cents: g._sum.valueCents ?? 0 }))
            .sort((a, b) => Number(b.private) - Number(a.private) || byName(a, b)),
  }));

  const thisMonth = monthRange(0);
  const lastMonth = monthRange(-1);
  const split = (s: Split) => (s.count ? `${s.count} · ${formatCents(s.cents)}` : "—");

  return (
    <>
      <PageTitle title="Repasses">
        Quanto pagar a cada fisioterapeuta, conforme os atendimentos importados, com o particular separado dos convênios.
      </PageTitle>

      <form className="card mb-6 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        {filters.agrupar && <input type="hidden" name="agrupar" value={filters.agrupar} />}
        <div>
          <label className="label" htmlFor="de">De</label>
          <input className="input" type="date" id="de" name="de" defaultValue={filters.de} />
        </div>
        <div>
          <label className="label" htmlFor="ate">Até</label>
          <input className="input" type="date" id="ate" name="ate" defaultValue={filters.ate} />
        </div>
        <div>
          <label className="label" htmlFor="fisio">Fisioterapeuta</label>
          <select className="input" id="fisio" name="fisio" defaultValue={filters.fisio ?? ""}>
            <option value="">Todas</option>
            {physios.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="proc">Especialidade</label>
          <select className="input" id="proc" name="proc" defaultValue={filters.proc ?? ""}>
            <option value="">Todos</option>
            {procedures.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="tipo">Tipo de atendimento</label>
          <select className="input" id="tipo" name="tipo" defaultValue={filters.tipo ?? ""}>
            <option value="">Particular e convênios</option>
            <option value="particular">Só particular</option>
            <option value="convenio">Só convênios</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="conv">Convênio</label>
          <select className="input" id="conv" name="conv" defaultValue={filters.conv ?? ""}>
            <option value="">Todos</option>
            {convenios.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="q">Paciente</label>
          <div className="flex gap-2">
            <input className="input" type="search" id="q" name="q" defaultValue={filters.q} placeholder="Pesquisar pelo nome do paciente" />
            <button className="btn">Filtrar</button>
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-sm sm:col-span-2 lg:col-span-4">
          <Link className="btn-link" href={`/repasses${toQuery({ ...filters, ...thisMonth })}`}>Este mês</Link>
          <Link className="btn-link" href={`/repasses${toQuery({ ...filters, ...lastMonth })}`}>Mês passado</Link>
          <Link className="btn-link" href="/repasses">Limpar filtros</Link>
        </div>
      </form>

      {totalCount === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-500">
          Nenhum atendimento encontrado com esses filtros.{" "}
          <Link className="btn-link" href="/importar">Importar agenda</Link>
        </div>
      ) : (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card label="Total a pagar" value={formatCents(totals.total.cents)} tone="text-teal-800" sub={`${totals.total.count} atendimentos`} />
            <Card label="Particular" value={formatCents(totals.particular.cents)} sub={`${totals.particular.count} atendimentos`} />
            <Card label="Convênios" value={formatCents(totals.convenios.cents)} tone="text-indigo-700" sub={`${totals.convenios.count} atendimentos`} />
            <Card label="Valor dos atendimentos" value={formatCents(grossSum._sum.grossCents ?? 0)} sub="o que planos e pacientes pagam" />
          </div>

          <div className="card mb-6 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
              <h2 className="text-sm font-semibold">Repasse por fisioterapeuta</h2>
              <a className="btn-secondary" href={`/repasses/exportar${toQuery(filters)}`}>Exportar CSV</a>
            </div>
            <table className="table mt-3">
              <thead>
                <tr>
                  <th>Fisioterapeuta</th>
                  <th className="num">Particular</th>
                  <th className="num">Convênios</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((s) => (
                  <tr key={s.id}>
                    <td className="font-medium">{s.name}</td>
                    <td className="num">{split(s.particular)}</td>
                    <td className="num">{split(s.convenios)}</td>
                    <td className="num font-semibold text-teal-800">{formatCents(s.total.cents)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <td className="px-3 py-3">Total geral</td>
                  <td className="num px-3 py-3">{split(totals.particular)}</td>
                  <td className="num px-3 py-3">{split(totals.convenios)}</td>
                  <td className="num px-3 py-3 text-teal-800">{formatCents(totals.total.cents)}</td>
                </tr>
              </tfoot>
            </table>
            <p className="px-4 pb-3 text-xs text-slate-400">Cada célula: atendimentos · valor.</p>
          </div>

          <div className="card mb-6 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
              <h2 className="text-sm font-semibold">Detalhe por fisioterapeuta</h2>
              <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-sm">
                {(["convenio", "procedimento"] as const).map((g) => (
                  <Link
                    key={g}
                    href={`/repasses${toQuery({ ...filters, agrupar: g === "convenio" ? undefined : g })}`}
                    className={`rounded-md px-3 py-1 ${groupBy === g ? "bg-white font-medium shadow-sm" : "text-slate-600"}`}
                  >
                    Por {g === "convenio" ? "convênio" : "procedimento"}
                  </Link>
                ))}
              </div>
            </div>
            <table className="table mt-3">
              <thead>
                <tr>
                  <th>Fisioterapeuta</th>
                  <th>{groupBy === "convenio" ? "Convênio" : "Procedimento"}</th>
                  <th className="num">Atendimentos</th>
                  <th className="num">Valor</th>
                </tr>
              </thead>
              {breakdown.map((p) => (
                <tbody key={p.id}>
                  {p.items.map((it, i) => (
                    <tr key={it.name}>
                      <td className="font-medium">{i === 0 ? p.name : ""}</td>
                      <td className={it.private ? "text-teal-800" : "text-slate-600"}>{it.name}</td>
                      <td className="num">{it.count}</td>
                      <td className="num">{formatCents(it.cents)}</td>
                    </tr>
                  ))}
                  <tr className="bg-teal-50/60 font-semibold">
                    <td></td>
                    <td>Total {p.name}</td>
                    <td className="num">{p.total.count}</td>
                    <td className="num text-teal-800">{formatCents(p.total.cents)}</td>
                  </tr>
                </tbody>
              ))}
            </table>
          </div>

          <div className="card overflow-x-auto">
            <h2 className="px-4 pt-4 text-sm font-semibold">Atendimentos</h2>
            {totalCount > DETAIL_LIMIT && (
              <p className="px-4 pt-1 text-xs text-slate-500">
                Mostrando os primeiros {DETAIL_LIMIT} de {totalCount}. Use os filtros ou exporte o CSV para ver todos.
              </p>
            )}
            <table className="table mt-3">
              <thead>
                <tr><th>Data</th><th>Paciente</th><th>Fisioterapeuta</th><th>Especialidade</th><th>Convênio</th><th className="num">Valor do atend.</th><th className="num">%</th><th className="num">Repasse</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const priv = !r.convenio || r.convenio.isPrivate;
                  return (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap tabular-nums">{formatDate(r.date)}</td>
                      <td>{decryptText(r.patientName)}</td>
                      <td>{r.physiotherapist.name}</td>
                      <td>{r.procedure.name}</td>
                      <td>
                        <span className={`rounded-full px-2 py-0.5 text-xs ${priv ? "bg-teal-50 text-teal-800" : "bg-indigo-50 text-indigo-700"}`}>
                          {r.convenio?.name ?? "Particular"}
                        </span>
                      </td>
                      <td className="num text-slate-500">{r.grossCents == null ? "—" : formatCents(r.grossCents)}</td>
                      <td className="num text-slate-500">{r.sharePct == null ? "—" : formatPercent(r.sharePct)}</td>
                      <td className="num font-medium">{formatCents(r.valueCents)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

function Card({ label, value, sub, tone = "" }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${tone}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}
