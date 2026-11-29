import { PrismaClient } from "@prisma/client";
import { blindIndex, encryptText, isEncrypted } from "../src/lib/crypto";
import { nameKey } from "../src/lib/format";

const db = new PrismaClient();

async function main() {
  const rows = await db.appointment.findMany({ select: { id: true, patientName: true, patientKey: true, dedupeKey: true } });
  let changed = 0;
  for (const r of rows) {
    const data: { patientName?: string; patientKey?: string; dedupeKey?: string } = {};
    if (!isEncrypted(r.patientName)) {
      data.patientName = encryptText(r.patientName);
      if (r.patientKey !== "anon") data.patientKey = blindIndex(nameKey(r.patientName), "patient");
    }
    if (r.dedupeKey.includes("|")) data.dedupeKey = blindIndex(r.dedupeKey, "dedupe");
    if (Object.keys(data).length) {
      await db.appointment.update({ where: { id: r.id }, data });
      changed++;
    }
  }
  console.log(`${changed} de ${rows.length} atendimento(s) protegido(s).`);
}

main().finally(() => db.$disconnect());
