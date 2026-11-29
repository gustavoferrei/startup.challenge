import { COVERAGE_INFO, type CoverageOrPending } from "@/lib/rules";

export function Pill({ children, tone = "slate", title }: {
  children: React.ReactNode;
  tone?: "indigo" | "teal" | "rose" | "amber" | "slate" | "sky";
  title?: string;
}) {
  const cls = {
    indigo: "bg-indigo-50 text-indigo-700 ring-indigo-200",
    teal: "bg-teal-50 text-teal-800 ring-teal-200",
    rose: "bg-rose-50 text-rose-700 ring-rose-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    slate: "bg-slate-100 text-slate-500 ring-slate-200",
    sky: "bg-sky-50 text-sky-800 ring-sky-200",
  }[tone];
  return (
    <span title={title} className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs ring-1 ring-inset ${cls}`}>
      {children}
    </span>
  );
}

export function CoveragePill({ status, short = true }: { status: CoverageOrPending; short?: boolean }) {
  const info = COVERAGE_INFO[status];
  return (
    <span title={info.label} className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs ring-1 ring-inset ${info.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${info.dot}`} />
      {short ? info.short : info.label}
    </span>
  );
}

export function Pending({ children = "pendente" }: { children?: React.ReactNode }) {
  return <span className="text-xs italic text-amber-700">{children}</span>;
}

export function CoverageLegend() {
  return (
    <div className="flex flex-wrap gap-2 text-xs">
      {(["coberto", "particular", "nao_atende", "confirmar", "pendente"] as const).map((s) => (
        <CoveragePill key={s} status={s} short={false} />
      ))}
    </div>
  );
}
