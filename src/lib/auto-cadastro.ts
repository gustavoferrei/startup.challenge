import { PRIVATE_NAMES, SKIP_STATUS, type Catalog, type RawRow } from "./csv";
import { nameKey, parseMoney, parsePercent, tidyName } from "./format";

const usable = (rows: RawRow[]) => rows.filter((r) => !(r.status && SKIP_STATUS.includes(nameKey(r.status))));
const isPrivateName = (convenio: string) => PRIVATE_NAMES.includes(nameKey(convenio));

export function planNewEntities(rows: RawRow[], catalog: Catalog) {
  const physios = new Set(catalog.physios.map((p) => p.nameKey));
  const procs = new Set<string>();
  for (const p of catalog.procedures) {
    procs.add(p.nameKey);
    for (const a of p.aliases.split(/\r?\n/)) if (a.trim()) procs.add(nameKey(a));
  }
  const convs = new Set(catalog.convenios.map((c) => c.nameKey));
  const out = { physios: new Map<string, string>(), procedures: new Map<string, string>(), convenios: new Map<string, string>() };

  for (const r of usable(rows)) {
    const pk = nameKey(r.fisioterapeuta);
    if (pk && !physios.has(pk) && !out.physios.has(pk)) out.physios.set(pk, tidyName(r.fisioterapeuta));
    const sk = nameKey(r.procedimento);
    if (sk && !procs.has(sk) && !out.procedures.has(sk)) out.procedures.set(sk, tidyName(r.procedimento));
    const ck = nameKey(r.convenio);
    if (!isPrivateName(r.convenio) && !convs.has(ck) && !out.convenios.has(ck)) out.convenios.set(ck, r.convenio.trim().replace(/\s+/g, " "));
  }
  return {
    physios: [...out.physios].map(([key, name]) => ({ key, name })),
    procedures: [...out.procedures].map(([key, name]) => ({ key, name })),
    convenios: [...out.convenios].map(([key, name]) => ({ key, name })),
  };
}

type Resolved = {
  physio: Catalog["physios"][number];
  proc: Catalog["procedures"][number];
  conv: Catalog["convenios"][number];
  raw: RawRow;
};

function resolve(rows: RawRow[], catalog: Catalog): Resolved[] {
  const physioByKey = new Map(catalog.physios.map((p) => [p.nameKey, p]));
  const procByKey = new Map<string, Catalog["procedures"][number]>();
  for (const p of catalog.procedures) {
    procByKey.set(p.nameKey, p);
    for (const a of p.aliases.split(/\r?\n/)) if (a.trim()) procByKey.set(nameKey(a), p);
  }
  const convByKey = new Map(catalog.convenios.filter((c) => !c.isPrivate).map((c) => [c.nameKey, c]));
  const privateConv = catalog.convenios.find((c) => c.isPrivate);
  const out: Resolved[] = [];
  for (const raw of usable(rows)) {
    const physio = physioByKey.get(nameKey(raw.fisioterapeuta));
    const proc = procByKey.get(nameKey(raw.procedimento));
    const conv = isPrivateName(raw.convenio) ? privateConv : convByKey.get(nameKey(raw.convenio));
    if (physio && proc && conv) out.push({ physio, proc, conv, raw });
  }
  return out;
}

export type LinkPlan = {
  rates: { physiotherapistId: string; procedureId: string }[];
  convenioRates: { physiotherapistId: string; convenioId: string }[];
  acceptsPrivate: string[];
  coverage: { convenioId: string; procedureId: string; status?: "coberto"; cents?: number }[];
  shares: { physiotherapistId: string; sharePct: number }[];
};

export function planLinks(rows: RawRow[], catalog: Catalog): LinkPlan {
  const withRates = new Set(catalog.rates.filter((r) => r.allowed).map((r) => r.physiotherapistId));
  const privateIds = new Set(catalog.convenios.filter((c) => c.isPrivate).map((c) => c.id));
  const withConvenios = new Set(
    catalog.convenioRates.filter((r) => r.accepts && !privateIds.has(r.convenioId)).map((r) => r.physiotherapistId),
  );
  const coverageByPair = new Map(catalog.coverage.map((c) => [`${c.convenioId}|${c.procedureId}`, c]));

  const rates = new Map<string, LinkPlan["rates"][number]>();
  const convRates = new Map<string, LinkPlan["convenioRates"][number]>();
  const acceptsPrivate = new Set<string>();
  const coverage = new Map<string, LinkPlan["coverage"][number]>();
  const shares = new Map<string, number>();

  for (const { physio, proc, conv, raw } of resolve(rows, catalog)) {
    if (!withRates.has(physio.id)) rates.set(`${physio.id}|${proc.id}`, { physiotherapistId: physio.id, procedureId: proc.id });

    if (conv.isPrivate) {
      if (physio.acceptsPrivate === null) acceptsPrivate.add(physio.id);
    } else if (!withConvenios.has(physio.id)) {
      convRates.set(`${physio.id}|${conv.id}`, { physiotherapistId: physio.id, convenioId: conv.id });
    }

    const pair = `${conv.id}|${proc.id}`;
    const current = coverageByPair.get(pair);
    const plan = coverage.get(pair) ?? { convenioId: conv.id, procedureId: proc.id };
    if (!conv.isPrivate && !current?.status) plan.status = "coberto";
    const cents = raw.valor ? parseMoney(raw.valor) : null;
    const blocked = current?.status === "nao_atende" || current?.status === "particular";
    if (current?.cents == null && plan.cents === undefined && cents != null && !blocked) plan.cents = cents;
    if (plan.status || plan.cents !== undefined) coverage.set(pair, plan);

    const pct = raw.percentual ? parsePercent(raw.percentual) : null;
    if (physio.sharePct == null && pct != null && !shares.has(physio.id)) shares.set(physio.id, pct);
  }

  return {
    rates: [...rates.values()],
    convenioRates: [...convRates.values()],
    acceptsPrivate: [...acceptsPrivate],
    coverage: [...coverage.values()],
    shares: [...shares].map(([physiotherapistId, sharePct]) => ({ physiotherapistId, sharePct })),
  };
}

export type PendingValues = {
  values: { convenioId: string; convenioName: string; procedureId: string; procedureName: string; rows: number }[];
  shares: { id: string; name: string; rows: number }[];
};

export function pendingValues(rows: RawRow[], catalog: Catalog): PendingValues {
  const coverageByPair = new Map(catalog.coverage.map((c) => [`${c.convenioId}|${c.procedureId}`, c]));
  const values = new Map<string, PendingValues["values"][number]>();
  const shares = new Map<string, PendingValues["shares"][number]>();
  for (const { physio, proc, conv } of resolve(rows, catalog)) {
    const cov = coverageByPair.get(`${conv.id}|${proc.id}`);
    const blocked = !conv.isPrivate && (cov?.status === "nao_atende" || cov?.status === "particular");
    if (cov?.cents == null && !blocked) {
      const key = `${conv.id}|${proc.id}`;
      const v = values.get(key) ?? { convenioId: conv.id, convenioName: conv.name, procedureId: proc.id, procedureName: proc.name, rows: 0 };
      v.rows++;
      values.set(key, v);
    }
    if (physio.sharePct == null) {
      const s = shares.get(physio.id) ?? { id: physio.id, name: physio.name, rows: 0 };
      s.rows++;
      shares.set(physio.id, s);
    }
  }
  const pt = (a: string, b: string) => a.localeCompare(b, "pt-BR");
  return {
    values: [...values.values()].sort(
      (a, b) => Number(isPrivateName(b.convenioName)) - Number(isPrivateName(a.convenioName)) || pt(a.convenioName, b.convenioName) || pt(a.procedureName, b.procedureName),
    ),
    shares: [...shares.values()].sort((a, b) => pt(a.name, b.name)),
  };
}
