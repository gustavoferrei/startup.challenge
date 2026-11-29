import { audit } from "@/lib/audit";
import { csvFile } from "@/lib/csv-safe";
import { requireUser } from "@/lib/session";
import { patientRowsForExport } from "@/lib/titular";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) {
    return new Response("Origem não permitida", { status: 403 });
  }

  const { clinicId, id: userId } = await requireUser();
  const form = await request.formData();
  const name = String(form.get("patient") ?? "").trim().slice(0, 200);
  if (name.length < 3) return new Response("Informe o nome do paciente", { status: 400 });

  const rows = await patientRowsForExport(clinicId, name);
  const money = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));
  const body = csvFile([
    ["paciente", "data", "especialidade", "fisioterapeuta", "convenio", "valor_atendimento", "repasse_profissional"],
    ...rows.map((r) => [r.patient, r.date, r.specialty, r.physio, r.convenio, money(r.grossCents), money(r.valueCents)]),
  ]);
  await audit("titular_exportacao", { clinicId, userId }, `${rows.length} registro(s)`);

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="dados-do-titular-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
