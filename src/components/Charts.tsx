const TONE = {
  indigo: "bg-indigo-500",
  teal: "bg-teal-600",
  sky: "bg-sky-500",
  slate: "bg-slate-400",
};

export type Bar = { label: string; value: number; tone?: keyof typeof TONE; hint?: string };

export function BarList({ rows, unit = "", empty = "Sem dados no período." }: { rows: Bar[]; unit?: string; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((s, r) => s + r.value, 0);
  if (!rows.length) return <p className="py-6 text-center text-sm text-slate-500">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate" title={r.label}>{r.label}</span>
            <span className="shrink-0 tabular-nums text-slate-600">
              {r.value}{unit} <span className="text-xs text-slate-400">({total ? Math.round((r.value / total) * 100) : 0}%)</span>
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100" role="presentation">
            <div className={`h-2.5 rounded-full ${TONE[r.tone ?? "sky"]}`} style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
          {r.hint && <div className="mt-0.5 text-xs text-slate-400">{r.hint}</div>}
        </li>
      ))}
    </ul>
  );
}

export function SplitBars({ rows, empty = "Sem dados no período.", legend = true }: {
  rows: { label: string; particular: number; convenio: number }[];
  empty?: string;
  legend?: boolean;
}) {
  const max = Math.max(1, ...rows.map((r) => r.particular + r.convenio));
  if (!rows.length) return <p className="py-6 text-center text-sm text-slate-500">{empty}</p>;
  return (
    <div>
      {legend && <SplitLegend />}
      <ul className="mt-3 space-y-2.5">
        {rows.map((r) => {
          const total = r.particular + r.convenio;
          return (
            <li key={r.label}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate">{r.label}</span>
                <span className="shrink-0 tabular-nums text-xs text-slate-600">
                  <span className="text-teal-700">{r.particular}</span> + <span className="text-indigo-700">{r.convenio}</span> = <strong>{total}</strong>
                </span>
              </div>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100" style={{ width: `${(total / max) * 100}%` }}>
                <div className="bg-teal-600" style={{ width: `${total ? (r.particular / total) * 100 : 0}%` }} title={`Particular: ${r.particular}`} />
                <div className="bg-indigo-500" style={{ width: `${total ? (r.convenio / total) * 100 : 0}%` }} title={`Convênio: ${r.convenio}`} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function SplitLegend() {
  return (
    <div className="flex gap-4 text-xs text-slate-600">
      <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-teal-600" />Particular</span>
      <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" />Convênio</span>
    </div>
  );
}
