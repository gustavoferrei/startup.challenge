export function nameKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function tidyName(value: string): string {
  const name = value.trim().replace(/\s+/g, " ");
  if (name !== name.toUpperCase() || !/[A-ZÀ-Ý]/.test(name)) return name;
  const small = new Set(["da", "de", "do", "das", "dos", "e"]);
  return name
    .toLowerCase()
    .split(" ")
    .map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatCents(cents: number): string {
  return brl.format(cents / 100);
}

export function parseMoney(input: string): number | null {
  let s = input.replace(/R\$/i, "").replace(/\s/g, "").trim();
  if (!s) return null;
  if (s.includes(",")) {
    s = s.replace(/\./g, "").replace(",", ".");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

export function parsePercent(input: string): number | null {
  const s = input.replace("%", "").replace(/\s/g, "").replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(s)) return null;
  const bp = Math.round(Number(s) * 100);
  return bp > 10000 ? null : bp;
}

export function percentToInput(bp: number): string {
  return String(bp / 100).replace(".", ",");
}

export function formatPercent(bp: number): string {
  return `${percentToInput(bp)}%`;
}

export function applyShare(grossCents: number, bp: number): number {
  return Math.round((grossCents * bp) / 10000);
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function parseDate(input: string): Date | null {
  const s = input.trim();
  let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})(?:[ T](\d{1,2}):(\d{2})(?::\d{2})?)?$/);
  let day: number, month: number, year: number, hour = 0, minute = 0;
  if (m) {
    day = +m[1];
    month = +m[2];
    year = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    if (m[4]) { hour = +m[4]; minute = +m[5]; }
  } else {
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::\d{2})?)?$/);
    if (!m) return null;
    year = +m[1];
    month = +m[2];
    day = +m[3];
    if (m[4]) { hour = +m[4]; minute = +m[5]; }
  }
  if (hour > 23 || minute > 59) return null;
  const d = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return d;
}

export function formatDate(d: Date): string {
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const base = `${dd}/${mm}/${d.getUTCFullYear()}`;
  if (d.getUTCHours() || d.getUTCMinutes()) {
    return `${base} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  }
  return base;
}

export function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
