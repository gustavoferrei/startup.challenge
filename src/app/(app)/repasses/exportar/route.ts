import { audit } from "@/lib/audit";
import { decryptText } from "@/lib/crypto";
import { csvFile } from "@/lib/csv-safe";
import { db } from "@/lib/db";
import { formatDate, percentToInput } from "@/lib/format";
import { readFilters, whereWithSearch } from "@/lib/report";
import { requireUser } from "@/lib/session";

export async function GET(request: Request) {
  const { clinicId, id: userId } = await requireUser();
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const where = await whereWithSearch(clinicId, readFilters(params));

  const rows = await db.appointment.findMany({
    where,
    orderBy: [{ physiotherapist: { name: "asc" } }, { date: "asc" }],
    include: {
      physiotherapist: { select: { name: true } },
      procedure: { select: { name: true } },
      convenio: { select: { name: true, isPrivate: true } },
    },
  });

  const money = (c: number) => (c / 100).toFixed(2).replace(".", ",");
  const out: (string | number)[][] = [
    ["fisioterapeuta", "data", "paciente", "especialidade", "tipo", "convenio", "valor_atendimento", "percentual", "repasse"],
  ];
  const totals = new Map<string, { part: number; partCents: number; conv: number; convCents: number }>();
  for (const r of rows) {
    const priv = !r.convenio || r.convenio.isPrivate;
    out.push([
      r.physiotherapist.name, formatDate(r.date), decryptText(r.patientName), r.procedure.name,
      priv ? "Particular" : "Convênio", r.convenio?.name ?? "Particular",
      r.grossCents == null ? "" : money(r.grossCents), r.sharePct == null ? "" : percentToInput(r.sharePct), money(r.valueCents),
    ]);
    const t = totals.get(r.physiotherapist.name) ?? { part: 0, partCents: 0, conv: 0, convCents: 0 };
    if (priv) {
      t.part++;
      t.partCents += r.valueCents;
    } else {
      t.conv++;
      t.convCents += r.valueCents;
    }
    totals.set(r.physiotherapist.name, t);
  }
  out.push([]);
  out.push(["RESUMO", "atend. particular", "repasse particular", "atend. convênios", "repasse convênios", "repasse total"]);
  for (const [name, t] of totals) {
    out.push([name, t.part, money(t.partCents), t.conv, money(t.convCents), money(t.partCents + t.convCents)]);
  }

  await audit("exportacao_repasses", { clinicId, userId }, `${rows.length} atendimento(s)`);

  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csvFile(out), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="repasses-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
