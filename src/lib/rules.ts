export type CoverageStatus = "coberto" | "particular" | "nao_atende" | "confirmar";
export type CoverageOrPending = CoverageStatus | "pendente";

export const COVERAGE_STATUSES: CoverageStatus[] = ["coberto", "particular", "nao_atende", "confirmar"];

export const COVERAGE_INFO: Record<CoverageOrPending, { label: string; short: string; cls: string; dot: string }> = {
  coberto: { label: "Atende pelo convênio", short: "Convênio", cls: "bg-indigo-50 text-indigo-700 ring-indigo-200", dot: "bg-indigo-500" },
  particular: { label: "Atende somente particular", short: "Só particular", cls: "bg-teal-50 text-teal-800 ring-teal-200", dot: "bg-teal-600" },
  nao_atende: { label: "Não atende", short: "Não atende", cls: "bg-rose-50 text-rose-700 ring-rose-200", dot: "bg-rose-500" },
  confirmar: { label: "Necessita de confirmação", short: "Confirmar", cls: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  pendente: { label: "Pendente (não cadastrado)", short: "Pendente", cls: "bg-slate-100 text-slate-500 ring-slate-200", dot: "bg-slate-300" },
};

export function isCoverageStatus(v: unknown): v is CoverageStatus {
  return typeof v === "string" && (COVERAGE_STATUSES as string[]).includes(v);
}

export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export type Slot = { weekday: number; start: string; end: string };

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export function isValidTime(v: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

export function isWithinSlots(slots: Slot[], when: Date) {
  const day = when.getUTCDay();
  const minutes = when.getUTCHours() * 60 + when.getUTCMinutes();
  return slots.some((s) => s.weekday === day && toMinutes(s.start) <= minutes && minutes < toMinutes(s.end));
}

export function describeSlots(slots: Slot[]) {
  return [...slots]
    .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start))
    .map((s) => `${WEEKDAYS_SHORT[s.weekday]} ${s.start}–${s.end}`)
    .join(", ");
}
