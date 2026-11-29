"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { audit } from "@/lib/audit";
import { encryptText } from "@/lib/crypto";
import { db } from "@/lib/db";
import { formatCents, formatDate } from "@/lib/format";
import { BCRYPT_COST, passwordProblem } from "@/lib/password";
import { createSession, deleteSession, requireUser } from "@/lib/session";
import { findPatient } from "@/lib/titular";
import type { FormState } from "./auth";

const ANON_NAME = "Paciente anonimizado";
const txt = (v: FormDataEntryValue | null, max = 200) => String(v ?? "").trim().slice(0, max);

export async function saveDpo(_: FormState, formData: FormData): Promise<FormState> {
  const { clinicId, id: userId } = await requireUser();
  const dpoName = txt(formData.get("dpoName"), 120);
  const dpoEmail = txt(formData.get("dpoEmail"), 200).toLowerCase();
  if (dpoEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(dpoEmail)) return { error: "E-mail do encarregado inválido." };
  await db.clinic.update({ where: { id: clinicId }, data: { dpoName, dpoEmail } });
  await audit("dpo_atualizado", { clinicId, userId });
  revalidatePath("/seguranca");
  return { ok: "Dados do encarregado salvos." };
}

export async function changePassword(_: FormState, formData: FormData): Promise<FormState> {
  const sessionUser = await requireUser();
  const user = await db.user.findUniqueOrThrow({ where: { id: sessionUser.id }, include: { clinic: true } });
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  if (!(await bcrypt.compare(current, user.passwordHash))) return { error: "Senha atual incorreta." };
  if (next !== String(formData.get("confirm") ?? "")) return { error: "A confirmação não confere com a nova senha." };
  const weak = passwordProblem(next, [user.name, user.email.split("@")[0], user.clinic.name]);
  if (weak) return { error: weak };

  const updated = await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(next, BCRYPT_COST), sessionVersion: { increment: 1 } },
  });
  await createSession({ userId: user.id, clinicId: user.clinicId, ver: updated.sessionVersion });
  await audit("senha_alterada", { clinicId: user.clinicId, userId: user.id });
  return { ok: "Senha alterada. As sessões abertas em outros dispositivos foram encerradas." };
}

export async function endAllSessions(): Promise<FormState> {
  const { id, clinicId } = await requireUser();
  await db.user.update({ where: { id }, data: { sessionVersion: { increment: 1 } } });
  await audit("sessoes_encerradas", { clinicId, userId: id });
  await deleteSession();
  return { redirectTo: "/login" };
}

export type TitularState =
  | undefined
  | { error: string }
  | {
      name: string;
      count: number;
      rows: { date: string; specialty: string; physio: string; convenio: string; gross: string; repasse: string }[];
      done?: string;
    };

export async function titularLookup(_: TitularState, formData: FormData): Promise<TitularState> {
  const { clinicId, id: userId } = await requireUser();
  const name = txt(formData.get("patient"), 200);
  if (name.length < 3) return { error: "Digite o nome completo do paciente, como está na agenda." };
  const found = await findPatient(clinicId, name);
  await audit("titular_consulta", { clinicId, userId }, `${found.length} registro(s) encontrado(s)`);
  return {
    name,
    count: found.length,
    rows: found.slice(0, 200).map((a) => ({
      date: formatDate(a.date),
      specialty: a.procedure.name,
      physio: a.physiotherapist.name,
      convenio: a.convenio?.name ?? "Particular",
      gross: a.grossCents == null ? "—" : formatCents(a.grossCents),
      repasse: formatCents(a.valueCents),
    })),
  };
}

export async function titularAnonymize(_: TitularState, formData: FormData): Promise<TitularState> {
  const { clinicId, id: userId } = await requireUser();
  const name = txt(formData.get("patient"), 200);
  if (formData.get("confirm") !== "on") return { error: "Marque a confirmação para anonimizar." };
  const found = await findPatient(clinicId, name);
  if (!found.length) return { error: "Nenhum atendimento encontrado para esse nome." };
  await anonymize(found.map((a) => a.id));
  await audit("titular_anonimizacao", { clinicId, userId }, `${found.length} atendimento(s)`);
  revalidatePath("/repasses");
  return { name, count: 0, rows: [], done: `${found.length} atendimento(s) anonimizado(s). O nome não pode mais ser recuperado.` };
}

async function anonymize(ids: string[]) {
  const anonName = encryptText(ANON_NAME);
  await db.$transaction(
    ids.map((id) =>
      db.appointment.update({ where: { id }, data: { patientName: anonName, patientKey: "anon", dedupeKey: `anon:${id}` } }),
    ),
  );
}

export async function retentionAnonymize(_: FormState, formData: FormData): Promise<FormState> {
  const { clinicId, id: userId } = await requireUser();
  const before = txt(formData.get("before"), 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(before)) return { error: "Escolha a data." };
  const cutoff = new Date(`${before}T00:00:00.000Z`);
  if (cutoff > new Date()) return { error: "A data precisa estar no passado." };
  if (formData.get("confirm") !== "on") return { error: "Marque a confirmação para anonimizar." };
  const rows = await db.appointment.findMany({ where: { clinicId, date: { lt: cutoff }, NOT: { patientKey: "anon" } }, select: { id: true } });
  if (!rows.length) return { ok: "Nenhum atendimento com nome de paciente antes dessa data." };
  await anonymize(rows.map((r) => r.id));
  await audit("retencao_anonimizacao", { clinicId, userId }, `${rows.length} atendimento(s) antes de ${before}`);
  revalidatePath("/repasses");
  return { ok: `${rows.length} atendimento(s) anteriores a ${before.split("-").reverse().join("/")} anonimizado(s).` };
}

export async function deleteClinicAccount(_: FormState, formData: FormData): Promise<FormState> {
  const sessionUser = await requireUser();
  const user = await db.user.findUniqueOrThrow({ where: { id: sessionUser.id }, include: { clinic: true } });
  if (!(await bcrypt.compare(String(formData.get("password") ?? ""), user.passwordHash))) return { error: "Senha incorreta." };
  if (txt(formData.get("clinicName"), 200) !== user.clinic.name) {
    return { error: "Digite o nome da clínica exatamente como aparece no topo da tela." };
  }
  const clinicId = user.clinicId;
  await db.$transaction([
    db.appointment.deleteMany({ where: { clinicId } }),
    db.clinic.delete({ where: { id: clinicId } }),
  ]);
  await audit("conta_excluida", {}, `clínica ${clinicId}`);
  await deleteSession();
  return { redirectTo: "/login" };
}
