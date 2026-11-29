"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { ensureParticular } from "@/lib/convenios";
import { blindIndex, encryptText } from "@/lib/crypto";
import { nameKey } from "@/lib/format";
import { checkCsv, decodeCsv, extractRows, type Catalog, type CheckedRow, type RowStatus } from "@/lib/csv";
import { pendingValues, planLinks, planNewEntities, type PendingValues } from "@/lib/auto-cadastro";
import { parseMoney, parsePercent } from "@/lib/format";
import { requireUser } from "@/lib/session";

type Split = { count: number; cents: number };

export type ImportState =
  | undefined
  | { kind: "error"; error: string }
  | {
      kind: "preview" | "done";
      fileName: string;
      format: "planilha" | "relatorio";
      counts: Record<RowStatus, number> & { total: number };
      totalCents: number;
      grossCents: number;
      byPhysio: { name: string; count: number; cents: number; particular: Split; convenios: Split }[];
      byConvenio: { name: string; isPrivate: boolean; count: number; cents: number }[];
      problems: CheckedRow[];
      warned: CheckedRow[];
      warningCount: number;
      procedures: { id: string; name: string }[];
      unknownPhysios: string[];
      unknownProcedures: string[];
      unknownConvenios: string[];
      autoCreated: AutoCreated;
      pending: PendingValues;
      message?: string;
    };

type AutoCreated = { physios: string[]; procedures: string[]; convenios: string[]; links: number };

const MAX_PROBLEMS_SHOWN = 500;
const PROBLEM_ORDER: Record<RowStatus, number> = { erro: 0, duplicado: 1, ignorado: 2, ok: 3 };

async function loadCatalog(clinicId: string): Promise<Catalog> {
  const [physios, procedures, rates, convenios, convenioRates, coverage] = await Promise.all([
    db.physiotherapist.findMany({ where: { clinicId }, select: { id: true, name: true, nameKey: true, active: true, acceptsPrivate: true, sharePct: true } }),
    db.procedure.findMany({ where: { clinicId }, select: { id: true, name: true, nameKey: true, defaultCents: true, aliases: true } }),
    db.rate.findMany({ where: { procedure: { clinicId } }, select: { physiotherapistId: true, procedureId: true, allowed: true, cents: true } }),
    db.convenio.findMany({ where: { clinicId }, select: { id: true, name: true, nameKey: true, isPrivate: true, cents: true } }),
    db.convenioRate.findMany({ where: { convenio: { clinicId } }, select: { physiotherapistId: true, convenioId: true, accepts: true, cents: true } }),
    db.coverage.findMany({ where: { convenio: { clinicId } }, select: { convenioId: true, procedureId: true, status: true, cents: true } }),
  ]);
  return { physios, procedures, rates, convenios, convenioRates, coverage };
}

async function autoCadastro(clinicId: string, text: string): Promise<AutoCreated> {
  const extracted = extractRows(text);
  if (!extracted.ok) return { physios: [], procedures: [], convenios: [], links: 0 };
  const raws = extracted.rows.map((r) => r.raw);

  const fresh = planNewEntities(raws, await loadCatalog(clinicId));
  for (const p of fresh.physios) {
    await db.physiotherapist.upsert({
      where: { clinicId_nameKey: { clinicId, nameKey: p.key } }, update: {}, create: { clinicId, name: p.name, nameKey: p.key },
    });
  }
  for (const p of fresh.procedures) {
    await db.procedure.upsert({
      where: { clinicId_nameKey: { clinicId, nameKey: p.key } }, update: {}, create: { clinicId, name: p.name, nameKey: p.key },
    });
  }
  for (const c of fresh.convenios) {
    await db.convenio.upsert({
      where: { clinicId_nameKey: { clinicId, nameKey: c.key } }, update: {}, create: { clinicId, name: c.name, nameKey: c.key },
    });
  }

  const plan = planLinks(raws, await loadCatalog(clinicId));
  const ops = [
    ...plan.rates.map((r) =>
      db.rate.upsert({ where: { physiotherapistId_procedureId: r }, update: { allowed: true }, create: { ...r, allowed: true } }),
    ),
    ...plan.convenioRates.map((r) =>
      db.convenioRate.upsert({ where: { physiotherapistId_convenioId: r }, update: { accepts: true }, create: { ...r, accepts: true } }),
    ),
    ...plan.coverage.map(({ convenioId, procedureId, status, cents }) =>
      db.coverage.upsert({
        where: { convenioId_procedureId: { convenioId, procedureId } },
        update: { ...(status ? { status } : {}), ...(cents !== undefined ? { cents } : {}) },
        create: { convenioId, procedureId, status: status ?? "", cents: cents ?? null },
      }),
    ),
    ...plan.shares.map((s) =>
      db.physiotherapist.updateMany({ where: { clinicId, id: s.physiotherapistId, sharePct: null }, data: { sharePct: s.sharePct } }),
    ),
  ];
  if (plan.acceptsPrivate.length) {
    ops.push(
      db.physiotherapist.updateMany({ where: { clinicId, id: { in: plan.acceptsPrivate }, acceptsPrivate: null }, data: { acceptsPrivate: true } }),
    );
  }
  if (ops.length) await db.$transaction(ops);

  const links = plan.rates.length + plan.convenioRates.length + plan.acceptsPrivate.length + plan.coverage.length + plan.shares.length;
  const created = {
    physios: fresh.physios.map((p) => p.name),
    procedures: fresh.procedures.map((p) => p.name),
    convenios: fresh.convenios.map((c) => c.name),
    links,
  };
  if (created.physios.length + created.procedures.length + created.convenios.length + links > 0) {
    for (const p of ["/painel", "/fisioterapeutas", "/especialidades"]) revalidatePath(p);
  }
  return created;
}

async function analyse(clinicId: string, file: File) {
  await ensureParticular(clinicId);
  const text = decodeCsv(await file.arrayBuffer());
  const autoCreated = await autoCadastro(clinicId, text);
  const [catalog, existing] = await Promise.all([
    loadCatalog(clinicId),
    db.appointment.findMany({ where: { clinicId }, select: { dedupeKey: true } }),
  ]);
  const result = checkCsv(text, catalog, new Set(existing.map((a) => a.dedupeKey)), {
    hashKey: (k) => blindIndex(k, "dedupe"),
  });
  const pending = result.ok ? pendingValues(result.rows.map((r) => r.raw), catalog) : { values: [], shares: [] };
  return { result, autoCreated, pending };
}

export async function processImport(_: ImportState, formData: FormData): Promise<ImportState> {
  const { clinicId, id: userId } = await requireUser();
  const file = formData.get("file");
  const intent = formData.get("intent") === "commit" ? "commit" : "preview";

  if (!(file instanceof File) || file.size === 0) return { kind: "error", error: "Escolha um arquivo CSV." };
  if (!/\.(csv|txt)$/i.test(file.name)) return { kind: "error", error: "O arquivo precisa ser .csv (no Excel: Salvar como → CSV)." };

  const { result, autoCreated, pending } = await analyse(clinicId, file);
  const createdCount = autoCreated.physios.length + autoCreated.procedures.length + autoCreated.convenios.length;
  if (createdCount + autoCreated.links > 0) {
    await audit("cadastro_automatico", { clinicId, userId }, `${createdCount} cadastro(s) e ${autoCreated.links} vínculo(s) a partir da agenda`);
  }
  const procedureList = await db.procedure.findMany({ where: { clinicId }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  if (!result.ok) return { kind: "error", error: result.error };

  const { rows } = result;
  const okRows = rows.filter((r) => r.status === "ok");
  const counts = { total: rows.length, ok: 0, erro: 0, ignorado: 0, duplicado: 0 };
  for (const r of rows) counts[r.status]++;

  const physioTotals = new Map<string, { name: string; count: number; cents: number; particular: Split; convenios: Split }>();
  const convTotals = new Map<string, { name: string; isPrivate: boolean; count: number; cents: number }>();
  for (const r of okRows) {
    const t = physioTotals.get(r.physiotherapistId!) ?? {
      name: r.physiotherapistName!, count: 0, cents: 0, particular: { count: 0, cents: 0 }, convenios: { count: 0, cents: 0 },
    };
    t.count++;
    t.cents += r.valueCents!;
    const part = r.isPrivate ? t.particular : t.convenios;
    part.count++;
    part.cents += r.valueCents!;
    physioTotals.set(r.physiotherapistId!, t);

    const c = convTotals.get(r.convenioId!) ?? { name: r.convenioName!, isPrivate: !!r.isPrivate, count: 0, cents: 0 };
    c.count++;
    c.cents += r.valueCents!;
    convTotals.set(r.convenioId!, c);
  }

  let message: string | undefined;
  if (intent === "commit") {
    if (!okRows.length) return { kind: "error", error: "Nenhuma linha válida para importar." };
    await db.$transaction(async (tx) => {
      const imp = await tx.csvImport.create({
        data: { clinicId, fileName: file.name, totalRows: rows.length, importedRows: okRows.length, skippedRows: rows.length - okRows.length },
      });
      await tx.appointment.createMany({
        data: okRows.map((r) => ({
          clinicId,
          importId: imp.id,
          date: new Date(r.date!),
          patientName: encryptText(r.patientName!),
          patientKey: patientKey(r.patientName!),
          physiotherapistId: r.physiotherapistId!,
          procedureId: r.procedureId!,
          convenioId: r.convenioId!,
          grossCents: r.grossCents,
          sharePct: r.sharePct,
          valueCents: r.valueCents!,
          dedupeKey: r.dedupeKey!,
        })),
      });
    });
    for (const p of ["/importar", "/repasses", "/painel"]) revalidatePath(p);
    await audit("importacao", { clinicId, userId }, `${okRows.length} atendimento(s) de ${rows.length} linha(s)`);
    message = `${okRows.length} atendimento(s) importado(s).`;
  }

  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "pt-BR");
  return {
    kind: intent === "commit" ? "done" : "preview",
    fileName: file.name,
    format: result.format,
    counts,
    totalCents: okRows.reduce((s, r) => s + r.valueCents!, 0),
    grossCents: okRows.reduce((s, r) => s + (r.grossCents ?? 0), 0),
    byPhysio: [...physioTotals.values()].sort(byName),
    byConvenio: [...convTotals.values()].sort((a, b) => Number(b.isPrivate) - Number(a.isPrivate) || byName(a, b)),
    problems: rows
      .filter((r) => r.status !== "ok")
      .sort((a, b) => PROBLEM_ORDER[a.status] - PROBLEM_ORDER[b.status] || a.line - b.line)
      .slice(0, MAX_PROBLEMS_SHOWN),
    warned: okRows.filter((r) => r.warnings.length).slice(0, MAX_PROBLEMS_SHOWN),
    warningCount: okRows.filter((r) => r.warnings.length).length,
    procedures: procedureList,
    unknownPhysios: result.unknownPhysios,
    unknownProcedures: result.unknownProcedures,
    unknownConvenios: result.unknownConvenios,
    autoCreated,
    pending,
    message,
  };
}

export async function deleteImport(id: string) {
  const { clinicId, id: userId } = await requireUser();
  const { count } = await db.csvImport.deleteMany({ where: { id, clinicId } });
  if (count) await audit("importacao_desfeita", { clinicId, userId }, `importação ${id}`);
  revalidatePath("/importar");
  revalidatePath("/repasses");
}

export async function saveImportValues(formData: FormData): Promise<{ error?: string }> {
  const { clinicId } = await requireUser();
  const [convs, procs, physios] = await Promise.all([
    db.convenio.findMany({ where: { clinicId }, select: { id: true, name: true } }),
    db.procedure.findMany({ where: { clinicId }, select: { id: true, name: true } }),
    db.physiotherapist.findMany({ where: { clinicId }, select: { id: true, name: true } }),
  ]);
  const convById = new Map(convs.map((c) => [c.id, c]));
  const procById = new Map(procs.map((p) => [p.id, p]));
  const physioById = new Map(physios.map((p) => [p.id, p]));
  const errors: string[] = [];
  const ops = [];
  for (const [field, rawValue] of formData.entries()) {
    const value = String(rawValue).trim().slice(0, 30);
    if (!value) continue;
    const val = field.match(/^val_([^_]+)_([^_]+)$/);
    if (val) {
      const conv = convById.get(val[1]);
      const proc = procById.get(val[2]);
      if (!conv || !proc) continue;
      const cents = parseMoney(value);
      if (cents === null) {
        errors.push(`${proc.name} / ${conv.name}`);
        continue;
      }
      const pair = { convenioId: conv.id, procedureId: proc.id };
      ops.push(db.coverage.upsert({ where: { convenioId_procedureId: pair }, update: { cents }, create: { ...pair, status: "", cents } }));
      continue;
    }
    const pct = field.match(/^pct_(.+)$/);
    const physio = pct ? physioById.get(pct[1]) : undefined;
    if (!physio) continue;
    const sharePct = parsePercent(value);
    if (sharePct === null) {
      errors.push(`% de ${physio.name}`);
      continue;
    }
    ops.push(db.physiotherapist.update({ where: { id: physio.id }, data: { sharePct } }));
  }
  if (errors.length) return { error: `Valores inválidos em: ${errors.join(", ")}. Nada foi salvo.` };
  if (ops.length) await db.$transaction(ops);
  for (const p of ["/painel", "/fisioterapeutas", "/especialidades", "/importar"]) revalidatePath(p);
  return {};
}

function patientKey(name: string) {
  return blindIndex(nameKey(name), "patient");
}
