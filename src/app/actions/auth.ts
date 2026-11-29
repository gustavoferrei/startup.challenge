"use server";

import bcrypt from "bcryptjs";
import { audit, clientIp } from "@/lib/audit";
import { ensureParticular } from "@/lib/convenios";
import { db } from "@/lib/db";
import { TERMS_VERSION } from "@/lib/legal";
import { BCRYPT_COST, isLocked, LOCK_WINDOW_MS, passwordProblem } from "@/lib/password";
import { createSession, currentSession, deleteSession } from "@/lib/session";

export type FormState = { error?: string; ok?: string; redirectTo?: string } | undefined;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
let dummyHash: string | null = null;
const getDummyHash = async () => (dummyHash ??= await bcrypt.hash("usuario-inexistente", BCRYPT_COST));

export async function signup(_: FormState, formData: FormData): Promise<FormState> {
  const clinicName = String(formData.get("clinicName") ?? "").trim().slice(0, 120);
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(formData.get("password") ?? "");

  if (!clinicName || !name) return { error: "Preencha o nome da clínica e o seu nome." };
  if (!EMAIL_RE.test(email)) return { error: "E-mail inválido." };
  const weak = passwordProblem(password, [name, email.split("@")[0], clinicName]);
  if (weak) return { error: weak };
  if (formData.get("terms") !== "on") {
    return { error: "Para criar a conta é preciso aceitar os Termos de Uso e a Política de Privacidade." };
  }
  if (await db.user.findUnique({ where: { email } })) return { error: "Já existe uma conta com esse e-mail." };

  const user = await db.user.create({
    data: {
      name,
      email,
      passwordHash: await bcrypt.hash(password, BCRYPT_COST),
      termsVersion: TERMS_VERSION,
      termsAcceptedAt: new Date(),
      clinic: { create: { name: clinicName } },
    },
  });
  await ensureParticular(user.clinicId);
  await audit("conta_criada", { clinicId: user.clinicId, userId: user.id }, `Termos aceitos: versão ${TERMS_VERSION}`);
  await createSession({ userId: user.id, clinicId: user.clinicId, ver: user.sessionVersion });
  return { redirectTo: "/fisioterapeutas" };
}

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(formData.get("password") ?? "").slice(0, 200);
  const ip = await clientIp();
  const since = new Date(Date.now() - LOCK_WINDOW_MS);

  const [failsEmail, failsIp] = await Promise.all([
    db.loginAttempt.count({ where: { key: `email:${email}`, createdAt: { gte: since } } }),
    ip ? db.loginAttempt.count({ where: { key: `ip:${ip}`, createdAt: { gte: since } } }) : Promise.resolve(0),
  ]);
  if (isLocked(failsEmail, failsIp)) {
    await audit("login_bloqueado", {}, `e-mail ${maskEmail(email)}`);
    return { error: "Muitas tentativas com senha errada. Aguarde 15 minutos e tente de novo." };
  }

  const user = await db.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !ok) {
    await db.loginAttempt.createMany({ data: [{ key: `email:${email}` }, ...(ip ? [{ key: `ip:${ip}` }] : [])] });
    await audit("login_falha", { clinicId: user?.clinicId, userId: user?.id }, `e-mail ${maskEmail(email)}`);
    return { error: "E-mail ou senha incorretos." };
  }

  await db.loginAttempt.deleteMany({ where: { key: `email:${email}` } });
  await db.loginAttempt.deleteMany({ where: { createdAt: { lt: since } } });
  await audit("login", { clinicId: user.clinicId, userId: user.id });
  await createSession({ userId: user.id, clinicId: user.clinicId, ver: user.sessionVersion });
  return { redirectTo: "/painel" };
}

export async function logout(): Promise<FormState> {
  const s = await currentSession();
  if (s) await audit("logout", { clinicId: s.clinicId, userId: s.userId });
  await deleteSession();
  return { redirectTo: "/login" };
}

function maskEmail(email: string) {
  const [user, domain] = email.split("@");
  return `${(user ?? "").slice(0, 2)}***@${domain ?? ""}`;
}
