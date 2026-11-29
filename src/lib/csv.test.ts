import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { checkCsv, decodeCsv, dedupeKeyFor, type Catalog } from "./csv";
import { parseDate, parseMoney } from "./format";

const catalog: Catalog = {
  physios: [
    { id: "p1", name: "Ana Lúcia", nameKey: "ana lucia", active: true, acceptsPrivate: true, sharePct: 10000 },
    { id: "p2", name: "Beatriz", nameKey: "beatriz", active: false, acceptsPrivate: true, sharePct: 10000 },
    { id: "p3", name: "Carla", nameKey: "carla", active: true, acceptsPrivate: true, sharePct: 10000 },
    { id: "p4", name: "Helena", nameKey: "helena", active: true, acceptsPrivate: null, sharePct: 10000 },
  ],
  procedures: [
    { id: "x1", name: "Pilates", nameKey: "pilates", defaultCents: 5000, aliases: "" },
    { id: "x2", name: "RPG", nameKey: "rpg", defaultCents: 7000, aliases: "" },
    { id: "x3", name: "Fisioterapia Ortopédica", nameKey: "fisioterapia ortopedica", defaultCents: 6000, aliases: "MMII (Pé, Tornozelo, Joelho)" },
    { id: "x4", name: "Acupuntura", nameKey: "acupuntura", defaultCents: null, aliases: "" },
  ],
  rates: [
    { physiotherapistId: "p1", procedureId: "x1", allowed: true, cents: null },
    { physiotherapistId: "p1", procedureId: "x2", allowed: true, cents: 9000 },
    { physiotherapistId: "p1", procedureId: "x4", allowed: true, cents: null },
    { physiotherapistId: "p2", procedureId: "x1", allowed: true, cents: null },
    { physiotherapistId: "p3", procedureId: "x1", allowed: true, cents: null },
    { physiotherapistId: "p4", procedureId: "x1", allowed: true, cents: null },
    { physiotherapistId: "p4", procedureId: "x3", allowed: true, cents: null },
  ],
  convenios: [
    { id: "c0", name: "Particular", nameKey: "particular", isPrivate: true, cents: null },
    { id: "c1", name: "AMIL (100 à 200)", nameKey: "amil (100 a 200)", isPrivate: false, cents: 3500 },
    { id: "c2", name: "Saúde Bradesco", nameKey: "saude bradesco", isPrivate: false, cents: null },
  ],
  convenioRates: [
    { physiotherapistId: "p1", convenioId: "c1", accepts: true, cents: null },
    { physiotherapistId: "p1", convenioId: "c2", accepts: true, cents: null },
    { physiotherapistId: "p3", convenioId: "c2", accepts: true, cents: null },
    { physiotherapistId: "p4", convenioId: "c1", accepts: false, cents: 4000 },
  ],
  coverage: [
    { convenioId: "c1", procedureId: "x1", status: "coberto", cents: 3500 },
    { convenioId: "c1", procedureId: "x2", status: "particular", cents: null },
    { convenioId: "c1", procedureId: "x3", status: "coberto", cents: 4000 },
    { convenioId: "c2", procedureId: "x1", status: "confirmar", cents: 4500 },
    { convenioId: "c2", procedureId: "x2", status: "coberto", cents: 6000 },
    { convenioId: "c2", procedureId: "x4", status: "nao_atende", cents: null },
    { convenioId: "c0", procedureId: "x1", status: "", cents: 5000 },
    { convenioId: "c0", procedureId: "x2", status: "", cents: 9000 },
    { convenioId: "c0", procedureId: "x3", status: "", cents: 6000 },
  ],
};

const HEAD = "data;paciente;fisioterapeuta;procedimento";

test("particular: valor de cada especialidade no particular", () => {
  const csv = `${HEAD}\n01/10/2026;João;ANA LUCIA;Pilates\n02/10/2026;Maria;Ana Lúcia;rpg`;
  const r = checkCsv(csv, catalog, new Set());
  assert.ok(r.ok);
  assert.deepEqual(r.rows.map((x) => [x.status, x.valueCents, x.isPrivate]), [["ok", 5000, true], ["ok", 9000, true]]);
});

test("aponta erros, faltas e duplicados", () => {
  const csv = [
    "data,paciente,profissional,servico,status",
    "31/02/2026,João,Ana Lúcia,Pilates,",
    "01/10/2026,João,Roberta,Pilates,",
    "01/10/2026,João,Beatriz,Pilates,",
    "01/10/2026,João,Ana Lúcia,Pilates,Faltou",
    "01/10/2026,João,Ana Lúcia,Pilates,Realizado",
    "01/10/2026,joão,Ana Lucia,Pilates,",
  ].join("\n");
  const r = checkCsv(csv, catalog, new Set());
  assert.ok(r.ok);
  assert.deepEqual(r.rows.map((x) => x.status), ["erro", "erro", "erro", "ignorado", "ok", "duplicado"]);
  assert.deepEqual(r.unknownPhysios, ["Roberta"]);
});

test("só aceita especialidade em que a fisioterapeuta está habilitada", () => {
  const r = checkCsv(`${HEAD}\n01/10/2026;João;Carla;RPG\n01/10/2026;João;Carla;Pilates`, catalog, new Set());
  assert.ok(r.ok);
  assert.deepEqual(r.rows.map((x) => x.status), ["erro", "ok"]);
  assert.match(r.rows[0].messages[0], /não está habilitada em RPG/);
});

test("convênio: valor por plano × especialidade, cobertura e convênios da fisioterapeuta", () => {
  const csv = [
    `${HEAD};convenio`,
    "01/10/2026;João;Ana Lúcia;Pilates;AMIL (100 A 200)",
    "01/10/2026;Maria;Ana Lúcia;RPG;AMIL (100 à 200)",
    "01/10/2026;José;Ana Lúcia;RPG;Saúde Bradesco",
    "01/10/2026;Rita;Ana Lúcia;Pilates;Particular",
    "01/10/2026;Bia;Ana Lúcia;Pilates;Unimed",
    "01/10/2026;Lia;Carla;Pilates;AMIL (100 à 200)",
    "01/10/2026;Edu;Carla;Pilates;Saúde Bradesco",
    "01/10/2026;Gil;Ana Lúcia;Acupuntura;Saúde Bradesco",
    "01/10/2026;Ivo;Ana Lúcia;Acupuntura;Particular",
  ].join("\n");
  const r = checkCsv(csv, catalog, new Set());
  assert.ok(r.ok);
  assert.deepEqual(
    r.rows.map((x) => [x.status, x.valueCents ?? null]),
    [["ok", 3500], ["erro", null], ["ok", 6000], ["ok", 5000], ["erro", null], ["erro", null], ["ok", 4500], ["erro", null], ["erro", null]],
  );
  assert.match(r.rows[1].messages.join(), /somente no particular/);
  assert.match(r.rows[5].messages.join(), /Carla não atende pelo convênio AMIL/);
  assert.match(r.rows[6].warnings.join(), /precisa de confirmação/);
  assert.match(r.rows[7].messages.join(), /não cobre Acupuntura/);
  assert.match(r.rows[8].messages.join(), /Valor de Acupuntura no particular pendente/);
  assert.deepEqual(r.unknownConvenios, ["Unimed"]);
});

test("cadastro pendente gera aviso, não erro", () => {
  const csv = `${HEAD};convenio\n01/10/2026;Ana;Helena;Pilates;\n01/10/2026;Bia;Helena;Pilates;AMIL (100 à 200)`;
  const r = checkCsv(csv, catalog, new Set());
  assert.ok(r.ok);
  assert.deepEqual(r.rows.map((x) => x.status), ["ok", "ok"]);
  assert.match(r.rows[0].warnings.join(), /particular de Helena pendente/);
  assert.match(r.rows[1].warnings.join(), /Convênios de Helena pendentes/);
  assert.equal(r.rows[0].valueCents, 5000);
  assert.equal(r.rows[1].valueCents, 3500);
});

test("lê o relatório 'Agenda de Consultas' e usa os outros nomes da especialidade", () => {
  const csv = [
    "Agenda de Consultas Simplificada;;;;",
    "Período - 01/10/2026 até 01/11/2026;;;;",
    "MÉDICO:;HELENA - MMII (PÉ, TORNOZELO, JOELHO);;;",
    "HORA;NOME;;;CONVÊNIO",
    "14:00;PACIENTE EXEMPLO UM;;;AMIL (100 à 200)",
    "14:12;PACIENTE EXEMPLO DOIS;;;",
    ";;;;",
    ";;;;",
  ].join("\r\n");
  const r = checkCsv(csv, catalog, new Set());
  assert.ok(r.ok);
  assert.equal(r.format, "relatorio");
  assert.deepEqual(
    r.rows.map((x) => [x.line, x.status, x.date, x.physiotherapistName, x.procedureName, x.convenioName, x.valueCents]),
    [
      [5, "ok", "2026-10-01T14:00:00.000Z", "Helena", "Fisioterapia Ortopédica", "AMIL (100 à 200)", 4000],
      [6, "ok", "2026-10-01T14:12:00.000Z", "Helena", "Fisioterapia Ortopédica", "Particular", 6000],
    ],
  );
});

test("lê o exemplo.csv real da pasta do projeto (se existir)", { skip: !existsSync("../exemplo.csv") }, () => {
  const buf = readFileSync("../exemplo.csv");
  const text = decodeCsv(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
  const r = checkCsv(text, catalog, new Set());
  assert.ok(r.ok);
  assert.equal(r.rows.length, 19);
  assert.ok(r.rows.every((x) => x.raw.fisioterapeuta === "HELENA" && x.raw.data.startsWith("01/10/2026 ")));
});

test("detecta atendimento já importado", () => {
  const key = dedupeKeyFor(new Date(Date.UTC(2026, 9, 1)).toISOString(), "João", "p1", "x1");
  const r = checkCsv(`${HEAD}\n2026-10-01;João;Ana Lúcia;Pilates`, catalog, new Set([key]));
  assert.ok(r.ok);
  assert.equal(r.rows[0].status, "duplicado");
});

test("recusa CSV sem colunas obrigatórias", () => {
  assert.equal(checkCsv("nome;valor\nx;1", catalog, new Set()).ok, false);
});

test("lê CSV do Excel em Windows-1252", () => {
  const bytes = new Uint8Array([0x4a, 0x6f, 0xe3, 0x6f]);
  assert.equal(decodeCsv(bytes.buffer), "João");
});

test("datas e valores", () => {
  assert.equal(parseDate("05/11/26")?.toISOString(), "2026-11-05T00:00:00.000Z");
  assert.equal(parseDate("05/11/2026 14:30")?.toISOString(), "2026-11-05T14:30:00.000Z");
  assert.equal(parseDate("2026-13-01"), null);
  assert.equal(parseMoney("R$ 1.234,56"), 123456);
  assert.equal(parseMoney("80"), 8000);
  assert.equal(parseMoney("abc"), null);
});

test("valor do plano pendente barra a linha", () => {
  const cat = { ...catalog, convenios: [...catalog.convenios, { id: "c3", name: "Sepaco", nameKey: "sepaco", isPrivate: false, cents: null }],
    convenioRates: [...catalog.convenioRates, { physiotherapistId: "p1", convenioId: "c3", accepts: true, cents: null }] };
  const r = checkCsv(`${HEAD};convenio\n01/10/2026;João;Ana Lúcia;Pilates;Sepaco`, cat, new Set());
  assert.ok(r.ok);
  assert.equal(r.rows[0].status, "erro");
  assert.match(r.rows[0].messages.join(), /Valor de Pilates pelo Sepaco pendente/);
  assert.match(r.rows[0].warnings.join(), /Cobertura de Pilates pelo Sepaco pendente/);
});

test("repasse = valor do plano × percentual da profissional", () => {
  const cat = {
    ...catalog,
    physios: catalog.physios.map((p) =>
      p.id === "p1" ? { ...p, sharePct: 5000 } : p.id === "p3" ? { ...p, sharePct: 3750 } : p.id === "p4" ? { ...p, sharePct: null } : p,
    ),
  };
  const csv = [
    `${HEAD};convenio`,
    "01/10/2026;João;Ana Lúcia;Pilates;AMIL (100 à 200)",
    "01/10/2026;Maria;Ana Lúcia;RPG;",
    "01/10/2026;José;Carla;Pilates;Saúde Bradesco",
    "01/10/2026;Rita;Helena;Pilates;",
  ].join("\n");
  const r = checkCsv(csv, cat, new Set());
  assert.ok(r.ok);
  assert.deepEqual(
    r.rows.map((x) => [x.status, x.grossCents ?? null, x.sharePct ?? null, x.valueCents ?? null]),
    [["ok", 3500, 5000, 1750], ["ok", 9000, 5000, 4500], ["ok", 4500, 3750, 1688], ["erro", null, null, null]],
  );
  assert.match(r.rows[3].messages.join(), /Percentual de repasse de Helena pendente/);
});
