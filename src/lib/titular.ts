import "server-only";
import { blindIndex, decryptText } from "./crypto";
import { db } from "./db";
import { formatDate, nameKey } from "./format";

export function findPatient(clinicId: string, name: string) {
  return db.appointment.findMany({
    where: { clinicId, patientKey: blindIndex(nameKey(name), "patient") },
    orderBy: { date: "asc" },
    include: {
      physiotherapist: { select: { name: true } },
      procedure: { select: { name: true } },
      convenio: { select: { name: true } },
    },
  });
}

export async function patientRowsForExport(clinicId: string, name: string) {
  const found = await findPatient(clinicId, name);
  return found.map((a) => ({
    patient: decryptText(a.patientName),
    date: formatDate(a.date),
    specialty: a.procedure.name,
    physio: a.physiotherapist.name,
    convenio: a.convenio?.name ?? "Particular",
    grossCents: a.grossCents,
    valueCents: a.valueCents,
  }));
}
