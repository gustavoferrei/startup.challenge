export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-session" : "session";

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

export function sessionKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("Defina SESSION_SECRET no arquivo .env (pelo menos 32 caracteres).");
  }
  return new TextEncoder().encode(secret);
}
