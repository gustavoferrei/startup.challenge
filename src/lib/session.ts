import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { db } from "./db";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, sessionKey } from "./session-cookie";

type SessionPayload = { userId: string; clinicId: string; ver: number };

export async function encrypt(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(sessionKey());
}

export async function decrypt(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionKey(), { algorithms: ["HS256"] });
    return { userId: String(payload.userId), clinicId: String(payload.clinicId), ver: Number(payload.ver ?? -1) };
  } catch {
    return null;
  }
}

export async function createSession(payload: SessionPayload) {
  const token = await encrypt(payload);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function deleteSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function currentSession() {
  return decrypt((await cookies()).get(SESSION_COOKIE)?.value);
}

export const requireUser = cache(async () => {
  const session = await currentSession();
  if (!session) redirect("/login");
  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, clinicId: true, sessionVersion: true, clinic: { select: { name: true } } },
  });
  if (!user || user.clinicId !== session.clinicId || user.sessionVersion !== session.ver) redirect("/sair");
  return user;
});
