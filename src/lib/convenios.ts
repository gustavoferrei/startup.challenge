import "server-only";
import { db } from "./db";

export const PRIVATE_NAME = "Particular";

export async function ensureParticular(clinicId: string) {
  return db.convenio.upsert({
    where: { clinicId_nameKey: { clinicId, nameKey: "particular" } },
    update: { isPrivate: true },
    create: { clinicId, name: PRIVATE_NAME, nameKey: "particular", isPrivate: true },
  });
}
