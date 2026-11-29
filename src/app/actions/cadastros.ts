"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { nameKey, parseMoney, parsePercent, tidyName } from "@/lib/format";
import { isCoverageStatus, isValidTime } from "@/lib/rules";
import { requireUser } from "@/lib/session";
import type { FormState } from "./auth";

const clean = (v: FormDataEntryValue | null) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
const text = (v: FormDataEntryValue | null) => String(v ?? "").trim().slice(0, 2000);
const limitNames = (names: unknown) => (Array.isArray(names) ? names : []).slice(0, 50).map((n) => String(n).slice(0, 120));

function revalidateAll() {
  for (const p of ["/painel", "/fisioterapeutas", "/especialidades", "/importar"]) revalidatePath(p);
}

export async function addConvenio(_: FormState, formData: FormData): Promise<FormState> {
  const { clinicId } = await requireUser();
  const name = clean(formData.get("name"));
  if (!name) return { error: "Informe o nome do convênio." };
  const key = nameKey(name);
  if (await db.convenio.findUnique({ where: { clinicId_nameKey: { clinicId, nameKey: key } } })) {
    return { error: `"${name}" já está cadastrado.` };
  }
  await db.convenio.create({ data: { clinicId, name, nameKey: key } });
  revalidateAll();
  return { ok: `${name} cadastrado. A cobertura dele fica pendente até você preencher a tabela.` };
}

export async function addMissingConvenios(names: string[]) {
  const { clinicId } = await requireUser();
  for (const raw of limitNames(names)) {
    const name = clean(raw);
    if (!name) continue;
    const key = nameKey(name);
    await db.convenio.upsert({
      where: { clinicId_nameKey: { clinicId, nameKey: key } },
      update: {},
      create: { clinicId, name, nameKey: key },
    });
  }
  revalidateAll();
}

export async function deleteConvenio(id: string) {
  const { clinicId } = await requireUser();
  const used = await db.appointment.count({ where: { convenioId: id, clinicId } });
  if (used) return;
  await db.convenio.deleteMany({ where: { id, clinicId, isPrivate: false } });
  revalidateAll();
}

export async function saveCoverage(_: FormState, formData: FormData): Promise<FormState> {
  const { clinicId } = await requireUser();
  const [convs, procs] = await Promise.all([
    db.convenio.findMany({ where: { clinicId } }),
    db.procedure.findMany({ where: { clinicId } }),
  ]);
  const errors: string[] = [];
  const ops = [];
  for (const conv of convs) {
    for (const proc of procs) {
      const covField = formData.get(`cov_${conv.id}_${proc.id}`);
      const valField = formData.get(`val_${conv.id}_${proc.id}`);
      if (covField === null && valField === null) continue;
      const status = conv.isPrivate ? "" : String(covField ?? "");
      const pair = { convenioId: conv.id, procedureId: proc.id };
      const valueApplies = status !== "nao_atende" && status !== "particular";
      const t = valueApplies ? text(valField) : "";
      const cents = t ? parseMoney(t) : null;
      if (t && cents === null) {
        errors.push(`${proc.name} / ${conv.name}`);
        continue;
      }
      if (!isCoverageStatus(status) && cents == null) {
        ops.push(db.coverage.deleteMany({ where: pair }));
        continue;
      }
      const data = { status: isCoverageStatus(status) ? status : "", cents };
      ops.push(db.coverage.upsert({ where: { convenioId_procedureId: pair }, update: data, create: { ...pair, ...data } }));
    }
  }
  if (errors.length) return { error: `Valores inválidos em: ${errors.join(", ")}. Nada foi salvo.` };
  for (const proc of procs) {
    const aliasField = formData.get(`alias_${proc.id}`);
    if (aliasField === null) continue;
    const aliases = String(aliasField).split(/\r?\n|;/).map((a) => a.trim()).filter(Boolean).join("\n");
    ops.push(db.procedure.update({ where: { id: proc.id }, data: { aliases } }));
  }
  for (const conv of convs) {
    const notes = formData.get(`cnotes_${conv.id}`);
    if (notes !== null) ops.push(db.convenio.update({ where: { id: conv.id }, data: { notes: text(notes) } }));
  }
  await db.$transaction(ops);
  revalidateAll();
  return { ok: "Cobertura e valores salvos. Os valores valem para as próximas importações." };
}

export async function addPhysio(_: FormState, formData: FormData): Promise<FormState> {
  const { clinicId } = await requireUser();
  const name = clean(formData.get("name"));
  if (!name) return { error: "Informe o nome." };
  const key = nameKey(name);
  if (await db.physiotherapist.findUnique({ where: { clinicId_nameKey: { clinicId, nameKey: key } } })) {
    return { error: `"${name}" já está cadastrada.` };
  }
  const physio = await db.physiotherapist.create({ data: { clinicId, name, nameKey: key } });
  revalidateAll();
  return { redirectTo: `/fisioterapeutas/${physio.id}?nova=1` };
}

export async function addMissingPhysios(names: string[]) {
  const { clinicId } = await requireUser();
  for (const raw of limitNames(names)) {
    const name = tidyName(raw);
    if (!name) continue;
    const key = nameKey(name);
    await db.physiotherapist.upsert({
      where: { clinicId_nameKey: { clinicId, nameKey: key } },
      update: {},
      create: { clinicId, name, nameKey: key },
    });
  }
  revalidateAll();
}

export async function updatePhysio(id: string, _: FormState, formData: FormData): Promise<FormState> {
  const { clinicId } = await requireUser();
  const physio = await db.physiotherapist.findFirst({ where: { id, clinicId } });
  if (!physio) return { error: "Fisioterapeuta não encontrada." };

  const name = clean(formData.get("name"));
  if (!name) return { error: "Informe o nome." };
  const key = nameKey(name);
  const clash = await db.physiotherapist.findUnique({ where: { clinicId_nameKey: { clinicId, nameKey: key } } });
  if (clash && clash.id !== id) return { error: `Já existe outra fisioterapeuta chamada "${clash.name}".` };

  const priv = String(formData.get("acceptsPrivate") ?? "pendente");
  const acceptsPrivate = priv === "sim" ? true : priv === "nao" ? false : null;

  const pctText = text(formData.get("sharePct"));
  const sharePct = pctText ? parsePercent(pctText) : null;
  if (pctText && sharePct === null) return { error: "Percentual inválido: use um número de 0 a 100, ex.: 50 ou 37,5." };

  const weekdays = formData.getAll("slot_weekday").map(String);
  const starts = formData.getAll("slot_start").map(String);
  const ends = formData.getAll("slot_end").map(String);
  const slots: { weekday: number; start: string; end: string }[] = [];
  for (let i = 0; i < weekdays.length; i++) {
    const weekday = Number(weekdays[i]);
    const start = starts[i] ?? "";
    const end = ends[i] ?? "";
    if (!start && !end) continue;
    if (!(weekday >= 0 && weekday <= 6) || !isValidTime(start) || !isValidTime(end) || start >= end) {
      return { error: `Horário ${i + 1} inválido: use início e fim no formato HH:MM, com o fim depois do início.` };
    }
    slots.push({ weekday, start, end });
  }

  const [procs, convs, rates, convRates] = await Promise.all([
    db.procedure.findMany({ where: { clinicId } }),
    db.convenio.findMany({ where: { clinicId, isPrivate: false } }),
    db.rate.findMany({ where: { physiotherapistId: id } }),
    db.convenioRate.findMany({ where: { physiotherapistId: id } }),
  ]);
  const rateByProc = new Map(rates.map((r) => [r.procedureId, r]));
  const convRateByConv = new Map(convRates.map((r) => [r.convenioId, r]));

  const ops = [];
  ops.push(db.physiotherapist.update({
    where: { id },
    data: { name, nameKey: key, active: formData.has("active"), acceptsPrivate, sharePct, notes: text(formData.get("notes")) },
  }));

  for (const proc of procs) {
    const on = formData.has(`proc_${proc.id}`);
    const current = rateByProc.get(proc.id);
    if (on && !current?.allowed) {
      ops.push(db.rate.upsert({
        where: { physiotherapistId_procedureId: { physiotherapistId: id, procedureId: proc.id } },
        update: { allowed: true },
        create: { physiotherapistId: id, procedureId: proc.id, allowed: true },
      }));
    } else if (!on && current) {
      ops.push(db.rate.delete({ where: { id: current.id } }));
    }
  }

  for (const conv of convs) {
    const on = formData.has(`conv_${conv.id}`);
    const current = convRateByConv.get(conv.id);
    if (on && !current?.accepts) {
      ops.push(db.convenioRate.upsert({
        where: { physiotherapistId_convenioId: { physiotherapistId: id, convenioId: conv.id } },
        update: { accepts: true },
        create: { physiotherapistId: id, convenioId: conv.id, accepts: true },
      }));
    } else if (!on && current?.accepts) {
      if (current.cents != null) ops.push(db.convenioRate.update({ where: { id: current.id }, data: { accepts: false } }));
      else ops.push(db.convenioRate.delete({ where: { id: current.id } }));
    }
  }

  ops.push(db.availability.deleteMany({ where: { physiotherapistId: id } }));
  if (slots.length) ops.push(db.availability.createMany({ data: slots.map((s) => ({ ...s, physiotherapistId: id })) }));

  await db.$transaction(ops);
  revalidateAll();
  revalidatePath(`/fisioterapeutas/${id}`);
  return { ok: "Cadastro salvo." };
}

export async function togglePhysio(id: string) {
  const { clinicId } = await requireUser();
  const p = await db.physiotherapist.findFirst({ where: { id, clinicId } });
  if (!p) return;
  await db.physiotherapist.update({ where: { id }, data: { active: !p.active } });
  revalidateAll();
}

export async function deletePhysio(id: string): Promise<FormState> {
  const { clinicId, id: userId } = await requireUser();
  const used = await db.appointment.count({ where: { physiotherapistId: id, clinicId } });
  if (used) return { error: "Ela já tem atendimentos: desative em vez de remover." };
  const { count } = await db.physiotherapist.deleteMany({ where: { id, clinicId } });
  if (count) await audit("fisioterapeuta_removida", { clinicId, userId }, `fisioterapeuta ${id}`);
  return { redirectTo: "/fisioterapeutas" };
}

export async function addProcedure(_: FormState, formData: FormData): Promise<FormState> {
  const { clinicId } = await requireUser();
  const name = clean(formData.get("name"));
  const valueText = text(formData.get("value"));
  const cents = valueText ? parseMoney(valueText) : null;
  if (!name) return { error: "Informe o nome da especialidade." };
  if (valueText && cents === null) return { error: "Valor inválido. Exemplo: 80,00" };
  const key = nameKey(name);
  if (await db.procedure.findUnique({ where: { clinicId_nameKey: { clinicId, nameKey: key } } })) {
    return { error: `"${name}" já está cadastrada.` };
  }
  await db.procedure.create({ data: { clinicId, name, nameKey: key, defaultCents: cents } });
  revalidateAll();
  return { ok: `${name} cadastrada.${cents == null ? " Valor fica pendente." : ""}` };
}

export async function addProcedureAlias(alias: string, procedureId: string) {
  const { clinicId } = await requireUser();
  alias = String(alias).slice(0, 120);
  const proc = await db.procedure.findFirst({ where: { id: String(procedureId), clinicId } });
  if (!proc || !alias.trim()) return;
  const list = proc.aliases.split(/\r?\n/).filter(Boolean);
  if (!list.some((a) => nameKey(a) === nameKey(alias))) list.push(tidyName(alias));
  await db.procedure.update({ where: { id: proc.id }, data: { aliases: list.join("\n") } });
  revalidateAll();
}

export async function deleteProcedure(id: string) {
  const { clinicId } = await requireUser();
  const used = await db.appointment.count({ where: { procedureId: id, clinicId } });
  if (used) return;
  await db.procedure.deleteMany({ where: { id, clinicId } });
  revalidateAll();
}

export async function saveValues(_: FormState, formData: FormData): Promise<FormState> {
  const { clinicId } = await requireUser();
  const shown = new Set(formData.getAll("shown").map(String));
  const [procs, physios] = await Promise.all([
    db.procedure.findMany({ where: { clinicId } }),
    db.physiotherapist.findMany({ where: { clinicId, id: { in: [...shown] } } }),
  ]);

  const errors: string[] = [];
  const ops = [];
  for (const physio of physios) {
    const t = text(formData.get(`pct_${physio.id}`));
    const sharePct = t ? parsePercent(t) : null;
    if (t && sharePct === null) errors.push(physio.name);
    else ops.push(db.physiotherapist.update({ where: { id: physio.id }, data: { sharePct } }));
  }
  if (errors.length) return { error: `Percentual inválido para: ${errors.join(", ")}. Use um número de 0 a 100, ex.: 50 ou 37,5.` };
  for (const physio of physios) {
    for (const proc of procs) {
      const pair = { physiotherapistId: physio.id, procedureId: proc.id };
      if (formData.has(`allow_${physio.id}_${proc.id}`)) {
        ops.push(db.rate.upsert({
          where: { physiotherapistId_procedureId: pair },
          update: { allowed: true },
          create: { ...pair, allowed: true },
        }));
      } else {
        ops.push(db.rate.deleteMany({ where: pair }));
      }
    }
  }
  await db.$transaction(ops);
  revalidateAll();
  return { ok: "Profissionais salvas." };
}
