export const BCRYPT_COST = 12;

export const LOCK_WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILS_PER_EMAIL = 5;
export const MAX_FAILS_PER_IP = 20;

const COMMON = ["12345678", "123456789", "1234567890", "senha123", "password", "qwerty123", "fisioterapia", "clinica123"];

export function passwordProblem(password: string, context: string[] = []): string | null {
  if (password.length < 10) return "A senha precisa ter pelo menos 10 caracteres.";
  if (password.length > 128) return "A senha pode ter no máximo 128 caracteres.";
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) return "Use letras e números na senha.";
  const lower = password.toLowerCase();
  if (COMMON.some((c) => lower.includes(c))) return "Essa senha é muito comum. Escolha outra.";
  if (context.some((c) => c.length >= 4 && lower.includes(c.toLowerCase()))) {
    return "A senha não pode conter seu nome, e-mail ou o nome da clínica.";
  }
  return null;
}

export function isLocked(failsForEmail: number, failsForIp: number) {
  return failsForEmail >= MAX_FAILS_PER_EMAIL || failsForIp >= MAX_FAILS_PER_IP;
}
