import "server-only";
import type { Prisma } from "@prisma/client";
import { decryptText } from "./crypto";
import { db } from "./db";
import { nameKey } from "./format";

export type ReportFilters = {
  de?: string;
  ate?: string;
  fisio?: string;
  proc?: string;
  tipo?: "particular" | "convenio";
  conv?: string;
  agrupar?: "convenio" | "procedimento";
  q?: string;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function readFilters(params: Record<string, string | string[] | undefined>): ReportFilters {
  const one = (k: string) => {
    const v = params[k];
    return typeof v === "string" && v ? v : undefined;
  };
  const de = one("de");
  const ate = one("ate");
  const tipo = one("tipo");
  const agrupar = one("agrupar");
  return {
    de: de && ISO.test(de) ? de : undefined,
    ate: ate && ISO.test(ate) ? ate : undefined,
    fisio: one("fisio"),
    proc: one("proc"),
    tipo: tipo === "particular" || tipo === "convenio" ? tipo : undefined,
    conv: one("conv"),
    agrupar: agrupar === "procedimento" ? "procedimento" : undefined,
    q: one("q")?.trim() || undefined,
  };
}

export const PRIVATE_WHERE: Prisma.AppointmentWhereInput = {
  OR: [{ convenioId: null }, { convenio: { isPrivate: true } }],
};

export function whereFor(clinicId: string, f: ReportFilters): Prisma.AppointmentWhereInput {
  const date: Prisma.DateTimeFilter = {};
  if (f.de) date.gte = new Date(`${f.de}T00:00:00.000Z`);
  if (f.ate) {
    const end = new Date(`${f.ate}T00:00:00.000Z`);
    end.setUTCDate(end.getUTCDate() + 1);
    date.lt = end;
  }
  const and: Prisma.AppointmentWhereInput[] = [];
  if (f.tipo === "particular") and.push(PRIVATE_WHERE);
  if (f.tipo === "convenio") and.push({ convenio: { isPrivate: false } });
  return {
    clinicId,
    ...(f.de || f.ate ? { date } : {}),
    ...(f.fisio ? { physiotherapistId: f.fisio } : {}),
    ...(f.proc ? { procedureId: f.proc } : {}),
    ...(f.conv ? { convenioId: f.conv } : {}),
    ...(and.length ? { AND: and } : {}),
  };
}

export function toQuery(f: ReportFilters): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `?${s}` : "";
}

export async function whereWithSearch(clinicId: string, f: ReportFilters): Promise<Prisma.AppointmentWhereInput> {
  const where = whereFor(clinicId, f);
  if (!f.q) return where;
  const term = nameKey(f.q);
  const candidates = await db.appointment.findMany({ where, select: { id: true, patientName: true } });
  const ids = candidates.filter((a) => nameKey(decryptText(a.patientName)).includes(term)).map((a) => a.id);
  return { ...where, id: { in: ids } };
}
