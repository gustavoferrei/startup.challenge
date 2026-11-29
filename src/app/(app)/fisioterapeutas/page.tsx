import Link from "next/link";
import { addPhysio } from "@/app/actions/cadastros";
import { ActionForm } from "@/components/ActionForm";
import { Pending, Pill } from "@/components/Badges";
import { PageTitle } from "@/components/PageTitle";
import { db } from "@/lib/db";
import { formatPercent, nameKey } from "@/lib/format";
import { describeSlots } from "@/lib/rules";
import { requireUser } from "@/lib/session";

export default async function PhysiosPage({ searchParams }: PageProps<"/fisioterapeutas">) {
  const { clinicId } = await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const esp = typeof sp.esp === "string" ? sp.esp : "";
  const conv = typeof sp.conv === "string" ? sp.conv : "";

  const [all, procedures, convenios] = await Promise.all([
    db.physiotherapist.findMany({
      where: { clinicId },
      orderBy: { name: "asc" },
      include: {
        rates: { where: { allowed: true }, include: { procedure: { select: { name: true } } } },
        convenioRates: { where: { accepts: true, convenio: { isPrivate: false } }, include: { convenio: { select: { name: true } } } },
        availability: true,
        _count: { select: { appointments: true } },
      },
    }),
    db.procedure.findMany({ where: { clinicId }, orderBy: { name: "asc" } }),
    db.convenio.findMany({ where: { clinicId, isPrivate: false }, orderBy: { name: "asc" } }),
  ]);

  const physios = all.filter((p) => {
    if (q && !nameKey(p.name).includes(nameKey(q))) return false;
    if (esp && !p.rates.some((r) => r.procedureId === esp)) return false;
    if (conv === "particular" && p.acceptsPrivate !== true) return false;
    if (conv && conv !== "particular" && !p.convenioRates.some((r) => r.convenioId === conv)) return false;
    return true;
  });

  return (
    <>
      <PageTitle title="Fisioterapeutas">
        Cadastro de cada profissional: percentual de repasse, especialidades que realiza, convênios que atende, se atende particular, horários e
        observações. O que não for informado fica <Pending /> e não é presumido. Nomes são comparados com a agenda sem
        diferenciar maiúsculas e acentos.
      </PageTitle>

      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_2fr]">
        <ActionForm action={addPhysio} submitLabel="Adicionar e completar cadastro" className="card space-y-4 p-5">
          <div>
            <label className="label" htmlFor="name">Nova fisioterapeuta</label>
            <input className="input" id="name" name="name" required placeholder="Ex.: Ana Lúcia Souza" />
          </div>
        </ActionForm>

        <form className="card grid gap-4 p-5 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <label className="label" htmlFor="q">Pesquisar</label>
            <input className="input" id="q" name="q" type="search" defaultValue={q} placeholder="Nome da fisioterapeuta" />
          </div>
          <div>
            <label className="label" htmlFor="esp">Especialidade</label>
            <select className="input" id="esp" name="esp" defaultValue={esp}>
              <option value="">Todas</option>
              {procedures.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="conv">Atende</label>
            <select className="input" id="conv" name="conv" defaultValue={conv}>
              <option value="">Qualquer modalidade</option>
              <option value="particular">Particular</option>
              {convenios.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="flex items-end gap-3">
            <button className="btn">Filtrar</button>
            <Link className="btn-link" href="/fisioterapeutas">Limpar</Link>
          </div>
        </form>
      </div>

      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Nome</th>
              <th className="num">% repasse</th>
              <th>Especialidades</th>
              <th>Convênios</th>
              <th>Particular</th>
              <th>Horários</th>
              <th>Observações</th>
              <th className="num">Atend.</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {physios.length === 0 && (
              <tr><td colSpan={9} className="py-8 text-center text-slate-500">Nenhuma fisioterapeuta encontrada.</td></tr>
            )}
            {physios.map((p) => (
              <tr key={p.id} className={p.active ? "" : "opacity-60"}>
                <td className="font-medium">
                  <Link className="hover:underline" href={`/fisioterapeutas/${p.id}`}>{p.name}</Link>
                  {!p.active && <div><Pill>Inativa</Pill></div>}
                </td>
                <td className="num">{p.sharePct == null ? <Pending /> : formatPercent(p.sharePct)}</td>
                <td>
                  <div className="flex max-w-xs flex-wrap gap-1">
                    {p.rates.length ? p.rates.map((r) => <Pill key={r.id} tone="sky">{r.procedure.name}</Pill>) : <Pending />}
                  </div>
                </td>
                <td>
                  <div className="flex max-w-xs flex-wrap gap-1">
                    {p.convenioRates.length ? p.convenioRates.map((r) => <Pill key={r.id} tone="indigo">{r.convenio.name}</Pill>) : <Pending />}
                  </div>
                </td>
                <td>
                  {p.acceptsPrivate === true ? <Pill tone="teal">Sim</Pill> : p.acceptsPrivate === false ? <Pill tone="rose">Não</Pill> : <Pending />}
                </td>
                <td className="text-xs text-slate-600">{p.availability.length ? describeSlots(p.availability) : <Pending />}</td>
                <td className="max-w-xs truncate text-xs text-slate-600" title={p.notes}>{p.notes || "—"}</td>
                <td className="num">{p._count.appointments}</td>
                <td className="text-right"><Link className="btn-link" href={`/fisioterapeutas/${p.id}`}>Editar</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
