import Link from "next/link";
import { notFound } from "next/navigation";
import { deletePhysio, updatePhysio } from "@/app/actions/cadastros";
import { ActionButton } from "@/components/ActionButton";
import { PhysioForm } from "@/components/PhysioForm";
import { db } from "@/lib/db";
import { percentToInput } from "@/lib/format";
import { requireUser } from "@/lib/session";

export default async function PhysioPage({ params, searchParams }: PageProps<"/fisioterapeutas/[id]">) {
  const { clinicId } = await requireUser();
  const { id } = await params;
  const isNew = (await searchParams).nova === "1";
  const physio = await db.physiotherapist.findFirst({
    where: { id, clinicId },
    include: { rates: true, convenioRates: true, availability: true, _count: { select: { appointments: true } } },
  });
  if (!physio) notFound();

  const [procedures, convenios] = await Promise.all([
    db.procedure.findMany({ where: { clinicId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.convenio.findMany({ where: { clinicId, isPrivate: false }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <>
      <div className="mb-4 text-sm"><Link className="btn-link" href="/fisioterapeutas">← Fisioterapeutas</Link></div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{physio.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {physio._count.appointments} atendimento(s) importado(s).
            {isNew && " Cadastro criado. Marque as especialidades, convênios e horários dela."}
          </p>
        </div>
        {physio._count.appointments === 0 ? (
          <ActionButton action={deletePhysio.bind(null, physio.id)} className="btn-danger" confirmMessage={`Remover ${physio.name} do sistema?`}>
            Remover fisioterapeuta
          </ActionButton>
        ) : (
          <p className="max-w-xs text-xs text-slate-500">
            Quem já tem atendimentos não pode ser removida, para não perder o histórico. Desmarque &quot;Ativa&quot; para ela deixar de
            receber atendimentos.
          </p>
        )}
      </div>

      <PhysioForm
        action={updatePhysio.bind(null, physio.id)}
        procedures={procedures}
        convenios={convenios}
        initial={{
          name: physio.name,
          active: physio.active,
          acceptsPrivate: physio.acceptsPrivate,
          sharePct: physio.sharePct == null ? "" : percentToInput(physio.sharePct),
          notes: physio.notes,
          procedureIds: physio.rates.filter((r) => r.allowed).map((r) => r.procedureId),
          convenioIds: physio.convenioRates.filter((r) => r.accepts).map((r) => r.convenioId),
          slots: physio.availability
            .map((a) => ({ weekday: a.weekday, start: a.start, end: a.end }))
            .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start)),
        }}
      />
    </>
  );
}
