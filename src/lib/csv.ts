import Papa from "papaparse";
import { applyShare, nameKey, parseDate } from "./format";

export const MAX_ROWS = 20000;

type Column = "data" | "hora" | "paciente" | "fisioterapeuta" | "procedimento" | "convenio" | "status" | "valor" | "percentual";

const COLUMN_ALIASES: Record<Column, string[]> = {
  data: ["data", "data do atendimento", "data atendimento", "dia", "date"],
  hora: ["hora", "horario"],
  paciente: ["paciente", "nome do paciente", "nome paciente", "cliente", "nome"],
  fisioterapeuta: ["fisioterapeuta", "profissional", "fisio", "terapeuta", "medico"],
  procedimento: ["procedimento", "servico", "atendimento", "tipo", "tipo de atendimento"],
  convenio: ["convenio", "plano", "plano de saude", "convenio/plano"],
  status: ["status", "situacao", "presenca"],
  valor: ["valor", "valor do atendimento", "valor atendimento", "valor pago", "valor do plano", "preco"],
  percentual: ["percentual", "% repasse", "repasse %", "percentual de repasse", "% da fisioterapeuta", "% profissional", "porcentagem", "%"],
};
const REQUIRED: Column[] = ["data", "paciente", "fisioterapeuta", "procedimento"];

export const SKIP_STATUS = [
  "faltou", "falta", "nao compareceu", "ausente",
  "cancelado", "cancelada", "desmarcado", "desmarcada", "remarcado", "remarcada",
];

export const PRIVATE_NAMES = ["", "particular", "privado", "sem convenio", "nenhum", "-"];

const PROFESSIONAL_LABELS = ["medico:", "medica:", "profissional:", "fisioterapeuta:"];

export type Catalog = {
  physios: { id: string; name: string; nameKey: string; active: boolean; acceptsPrivate: boolean | null; sharePct: number | null }[];
  procedures: { id: string; name: string; nameKey: string; defaultCents: number | null; aliases: string }[];
  rates: { physiotherapistId: string; procedureId: string; allowed: boolean; cents: number | null }[];
  convenios: { id: string; name: string; nameKey: string; isPrivate: boolean; cents: number | null }[];
  convenioRates: { physiotherapistId: string; convenioId: string; accepts: boolean; cents: number | null }[];
  coverage: { convenioId: string; procedureId: string; status: string; cents: number | null }[];
};

export type RowStatus = "ok" | "erro" | "ignorado" | "duplicado";

export type RawRow = {
  data: string;
  paciente: string;
  fisioterapeuta: string;
  procedimento: string;
  convenio: string;
  status: string;
  valor?: string;
  percentual?: string;
};

export type CheckedRow = {
  line: number;
  raw: RawRow;
  status: RowStatus;
  messages: string[];
  warnings: string[];
  date?: string;
  patientName?: string;
  physiotherapistId?: string;
  physiotherapistName?: string;
  procedureId?: string;
  procedureName?: string;
  convenioId?: string;
  convenioName?: string;
  isPrivate?: boolean;
  grossCents?: number;
  sharePct?: number;
  valueCents?: number;
  dedupeKey?: string;
};

export type CsvCheck =
  | { ok: false; error: string }
  | {
      ok: true;
      format: "planilha" | "relatorio";
      rows: CheckedRow[];
      unknownPhysios: string[];
      unknownProcedures: string[];
      unknownConvenios: string[];
    };

export function decodeCsv(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function dedupeKeyFor(dateISO: string, patient: string, physioId: string, procId: string) {
  return [dateISO, nameKey(patient), physioId, procId].join("|");
}

const isBlank = (cells: string[]) => cells.every((c) => !c || !c.trim());

function indexColumns(header: string[]) {
  const index: Partial<Record<Column, number>> = {};
  header.forEach((h, i) => {
    const key = nameKey(h).replace(/:$/, "");
    for (const col of Object.keys(COLUMN_ALIASES) as Column[]) {
      if (index[col] === undefined && COLUMN_ALIASES[col].includes(key)) index[col] = i;
    }
  });
  return index;
}

type Extracted = { ok: true; format: "planilha" | "relatorio"; rows: { line: number; raw: RawRow }[] } | { ok: false; error: string };

export function extractRows(text: string): Extracted {
  const lines = Papa.parse<string[]>(text.replace(/\s+$/, ""), { skipEmptyLines: false }).data;
  const firstCell = (cells: string[]) => nameKey(cells.find((c) => c && c.trim()) ?? "");
  const isReport = lines.some((cells) => PROFESSIONAL_LABELS.includes(firstCell(cells)));
  return isReport ? extractReport(lines) : extractSheet(lines);
}

function extractSheet(lines: string[][]): Extracted {
  const start = lines.findIndex((c) => !isBlank(c));
  const header = lines[start];
  if (!header || header.length < 2) {
    return { ok: false, error: "O arquivo está vazio ou não parece ser um CSV com cabeçalho." };
  }
  const index = indexColumns(header);
  const missing = REQUIRED.filter((c) => index[c] === undefined);
  if (missing.length) {
    return {
      ok: false,
      error: `Coluna(s) obrigatória(s) não encontrada(s): ${missing.join(", ")}. Cabeçalho lido: ${header.join(" | ")}`,
    };
  }
  const rows: { line: number; raw: RawRow }[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const cells = lines[i];
    if (isBlank(cells)) continue;
    const get = (c: Column) => (index[c] === undefined ? "" : (cells[index[c]!] ?? "").trim());
    const hora = get("hora");
    rows.push({
      line: i + 1,
      raw: {
        data: hora && !get("data").includes(":") ? `${get("data")} ${hora}`.trim() : get("data"),
        paciente: get("paciente"),
        fisioterapeuta: get("fisioterapeuta"),
        procedimento: get("procedimento"),
        convenio: get("convenio"),
        status: get("status"),
        valor: get("valor"),
        percentual: get("percentual"),
      },
    });
  }
  return { ok: true, format: "planilha", rows };
}

function extractReport(lines: string[][]): Extracted {
  let periodStart = "";
  let physio = "";
  let procedure = "";
  let index: Partial<Record<Column, number>> | null = null;
  const rows: { line: number; raw: RawRow }[] = [];

  lines.forEach((cells, i) => {
    if (isBlank(cells)) return;
    const values = cells.map((c) => (c ?? "").trim());
    const joined = values.filter(Boolean).join(" ");
    const first = nameKey(values.find(Boolean) ?? "");

    const period = joined.match(/^per[ií]odo\b\D*(\d{1,2}\/\d{1,2}\/\d{2,4})/i);
    if (period) {
      periodStart = period[1];
      return;
    }

    if (PROFESSIONAL_LABELS.includes(first)) {
      const label = values.find(Boolean)!;
      const rest = values.slice(values.indexOf(label) + 1).filter(Boolean).join(" ");
      const sep = rest.indexOf(" - ");
      physio = (sep >= 0 ? rest.slice(0, sep) : rest).trim();
      procedure = sep >= 0 ? rest.slice(sep + 3).trim() : "";
      index = null;
      return;
    }

    const maybeHeader = indexColumns(values);
    if (maybeHeader.paciente !== undefined && (maybeHeader.hora !== undefined || maybeHeader.data !== undefined)) {
      index = maybeHeader;
      return;
    }

    if (!index) return;
    const get = (c: Column) => (index![c] === undefined ? "" : values[index![c]!] ?? "");
    const hora = get("hora");
    const date = get("data") || periodStart;
    if (!get("paciente") && !hora) return;
    rows.push({
      line: i + 1,
      raw: {
        data: [date, hora].filter(Boolean).join(" "),
        paciente: get("paciente"),
        fisioterapeuta: get("fisioterapeuta") || physio,
        procedimento: get("procedimento") || procedure,
        convenio: get("convenio"),
        status: get("status"),
        valor: get("valor"),
        percentual: get("percentual"),
      },
    });
  });

  if (!index && !rows.length) {
    return { ok: false, error: "Achei a linha do profissional, mas não o cabeçalho da agenda (HORA; NOME; ...)." };
  }
  return { ok: true, format: "relatorio", rows };
}

export function checkCsv(
  text: string,
  catalog: Catalog,
  existingKeys: Set<string>,
  opts: { hashKey?: (key: string) => string } = {},
): CsvCheck {
  const hashKey = opts.hashKey ?? ((k: string) => k);
  const extracted = extractRows(text);
  if (!extracted.ok) return extracted;
  if (extracted.rows.length > MAX_ROWS) {
    return { ok: false, error: `O arquivo tem ${extracted.rows.length} linhas. O limite por envio é ${MAX_ROWS}.` };
  }
  if (!extracted.rows.length) return { ok: false, error: "Nenhum atendimento encontrado no arquivo." };

  const physioByKey = new Map(catalog.physios.map((p) => [p.nameKey, p]));
  const procByKey = new Map<string, Catalog["procedures"][number]>();
  for (const p of catalog.procedures) {
    procByKey.set(p.nameKey, p);
    for (const alias of p.aliases.split(/\r?\n/)) if (alias.trim()) procByKey.set(nameKey(alias), p);
  }
  const convByKey = new Map(catalog.convenios.filter((c) => !c.isPrivate).map((c) => [c.nameKey, c]));
  const privateConv = catalog.convenios.find((c) => c.isPrivate);
  const rateByPair = new Map(catalog.rates.map((r) => [`${r.physiotherapistId}|${r.procedureId}`, r]));
  const convRateByPair = new Map(catalog.convenioRates.map((r) => [`${r.physiotherapistId}|${r.convenioId}`, r]));
  const coverageByPair = new Map(catalog.coverage.map((c) => [`${c.convenioId}|${c.procedureId}`, c]));
  const privateIds = new Set(catalog.convenios.filter((c) => c.isPrivate).map((c) => c.id));
  const hasConvenios = new Set(
    catalog.convenioRates.filter((r) => r.accepts && !privateIds.has(r.convenioId)).map((r) => r.physiotherapistId),
  );
  const seen = new Map<string, number>();
  const unknownPhysios = new Set<string>();
  const unknownProcedures = new Set<string>();
  const unknownConvenios = new Set<string>();

  const rows: CheckedRow[] = extracted.rows.map(({ line, raw }) => {
    const row: CheckedRow = { line, raw, status: "ok", messages: [], warnings: [] };

    if (raw.status && SKIP_STATUS.includes(nameKey(raw.status))) {
      row.status = "ignorado";
      row.messages.push(`Status "${raw.status}": não gera repasse`);
      return row;
    }

    const date = raw.data ? parseDate(raw.data) : null;
    if (!raw.data) row.messages.push("Data vazia");
    else if (!date) row.messages.push(`Data inválida: "${raw.data}" (use dd/mm/aaaa)`);

    if (!raw.paciente) row.messages.push("Paciente vazio");

    const physio = physioByKey.get(nameKey(raw.fisioterapeuta));
    if (!raw.fisioterapeuta) row.messages.push("Fisioterapeuta vazia");
    else if (!physio) {
      row.messages.push(`Fisioterapeuta não cadastrada: "${raw.fisioterapeuta}"`);
      unknownPhysios.add(raw.fisioterapeuta);
    } else if (!physio.active) row.messages.push(`Fisioterapeuta inativa: "${physio.name}"`);

    const proc = procByKey.get(nameKey(raw.procedimento));
    if (!raw.procedimento) row.messages.push("Procedimento vazio");
    else if (!proc) {
      row.messages.push(`Especialidade não cadastrada: "${raw.procedimento}"`);
      unknownProcedures.add(raw.procedimento);
    }

    const convKey = nameKey(raw.convenio);
    const conv = PRIVATE_NAMES.includes(convKey) ? privateConv : convByKey.get(convKey);
    if (!conv) {
      row.messages.push(`Convênio não cadastrado: "${raw.convenio}"`);
      unknownConvenios.add(raw.convenio.replace(/\s+/g, " "));
    }

    const rate = physio && proc ? rateByPair.get(`${physio.id}|${proc.id}`) : undefined;
    if (physio && proc && !rate?.allowed) {
      row.messages.push(`${physio.name} não está habilitada em ${proc.name}`);
    }

    const convRate = physio && conv ? convRateByPair.get(`${physio.id}|${conv.id}`) : undefined;
    if (physio && conv) {
      if (conv.isPrivate) {
        if (physio.acceptsPrivate === false) row.messages.push(`${physio.name} não atende particular`);
        else if (physio.acceptsPrivate === null) row.warnings.push(`Atendimento particular de ${physio.name} pendente no cadastro`);
      } else if (!convRate?.accepts) {
        if (hasConvenios.has(physio.id)) row.messages.push(`${physio.name} não atende pelo convênio ${conv.name}`);
        else row.warnings.push(`Convênios de ${physio.name} pendentes no cadastro`);
      }
    }

    if (conv && proc && !conv.isPrivate) {
      const cov = coverageByPair.get(`${conv.id}|${proc.id}`)?.status;
      if (cov === "nao_atende") row.messages.push(`${conv.name} não cobre ${proc.name}`);
      else if (cov === "particular") row.messages.push(`${proc.name} é atendido somente no particular pelo ${conv.name}`);
      else if (cov === "confirmar") row.warnings.push(`Cobertura de ${proc.name} pelo ${conv.name} precisa de confirmação`);
      else if (!cov) row.warnings.push(`Cobertura de ${proc.name} pelo ${conv.name} pendente`);
    }

    const covRow = proc && conv ? coverageByPair.get(`${conv.id}|${proc.id}`) : undefined;
    const grossCents = covRow?.cents ?? null;
    const notAccepted = !conv?.isPrivate && (covRow?.status === "nao_atende" || covRow?.status === "particular");
    if (physio && proc && conv && grossCents == null && !notAccepted) {
      row.messages.push(
        conv.isPrivate
          ? `Valor de ${proc.name} no particular pendente`
          : `Valor de ${proc.name} pelo ${conv.name} pendente`,
      );
    }

    const sharePct = physio?.sharePct ?? null;
    if (physio && sharePct == null) row.messages.push(`Percentual de repasse de ${physio.name} pendente`);
    const valueCents = grossCents != null && sharePct != null ? applyShare(grossCents, sharePct) : null;

    if (row.messages.length || !date || !physio || !proc || !conv || valueCents == null) {
      row.status = "erro";
      return row;
    }

    const dateISO = date.toISOString();
    const key = dedupeKeyFor(dateISO, raw.paciente, physio.id, proc.id);
    if (existingKeys.has(hashKey(key))) {
      row.status = "duplicado";
      row.messages.push("Já importado em um envio anterior");
    } else if (seen.has(key)) {
      row.status = "duplicado";
      row.messages.push(`Repetido no arquivo (igual à linha ${seen.get(key)})`);
    } else {
      seen.set(key, row.line);
    }

    Object.assign(row, {
      date: dateISO,
      patientName: raw.paciente,
      physiotherapistId: physio.id,
      physiotherapistName: physio.name,
      procedureId: proc.id,
      procedureName: proc.name,
      convenioId: conv.id,
      convenioName: conv.name,
      isPrivate: conv.isPrivate,
      grossCents,
      sharePct,
      valueCents,
      dedupeKey: hashKey(key),
    });
    return row;
  });

  return {
    ok: true,
    format: extracted.format,
    rows,
    unknownPhysios: [...unknownPhysios],
    unknownProcedures: [...unknownProcedures],
    unknownConvenios: [...unknownConvenios],
  };
}
