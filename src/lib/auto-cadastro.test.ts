import { test } from "node:test";
import assert from "node:assert/strict";
import { pendingValues, planLinks, planNewEntities } from "./auto-cadastro";
import { checkCsv, extractRows, type Catalog } from "./csv";

const CSV = `data;paciente;fisioterapeuta;procedimento;convenio;status;valor;percentual
01/12/2026 14:00;Paciente A;JULIANA ROCHA;Pilates;AMIL;Realizado;90,00;50
01/12/2026 15:00;Paciente B;Juliana Rocha;Pilates;Particular;Realizado;120;
02/12/2026 15:00;Paciente C;Carla Mendes;RPG;Unimed;Faltou;;`;

const empty = (): Catalog => ({
  physios: [], procedures: [], rates: [], convenioRates: [], coverage: [],
  convenios: [{ id: "priv", name: "Particular", nameKey: "particular", isPrivate: true, cents: null }],
});
const raws = () => {
  const r = extractRows(CSV);
  assert.ok(r.ok);
  return r.rows.map((x) => x.raw);
};

test("cadastra o que falta, uma vez cada, ignorando faltas", () => {
  const plan = planNewEntities(raws(), empty());
  assert.deepEqual(plan.physios.map((p) => p.name), ["Juliana Rocha"]);
  assert.deepEqual(plan.procedures.map((p) => p.name), ["Pilates"]);
  assert.deepEqual(plan.convenios.map((c) => c.name), ["AMIL"]);
});

const created = (): Catalog => ({
  ...empty(),
  physios: [{ id: "ju", name: "Juliana Rocha", nameKey: "juliana rocha", active: true, acceptsPrivate: null, sharePct: null }],
  procedures: [{ id: "pil", name: "Pilates", nameKey: "pilates", defaultCents: null, aliases: "" }],
  convenios: [
    { id: "priv", name: "Particular", nameKey: "particular", isPrivate: true, cents: null },
    { id: "amil", name: "AMIL", nameKey: "amil", isPrivate: false, cents: null },
  ],
});

test("vínculos e valores vêm da agenda e deixam as linhas válidas", () => {
  const cat = created();
  const plan = planLinks(raws(), cat);
  assert.deepEqual(plan.rates, [{ physiotherapistId: "ju", procedureId: "pil" }]);
  assert.deepEqual(plan.convenioRates, [{ physiotherapistId: "ju", convenioId: "amil" }]);
  assert.deepEqual(plan.acceptsPrivate, ["ju"]);
  assert.deepEqual(plan.shares, [{ physiotherapistId: "ju", sharePct: 5000 }]);
  assert.deepEqual(plan.coverage, [
    { convenioId: "amil", procedureId: "pil", status: "coberto", cents: 9000 },
    { convenioId: "priv", procedureId: "pil", cents: 12000 },
  ]);

  cat.physios[0].acceptsPrivate = true;
  cat.physios[0].sharePct = 5000;
  cat.rates.push({ physiotherapistId: "ju", procedureId: "pil", allowed: true, cents: null });
  cat.convenioRates.push({ physiotherapistId: "ju", convenioId: "amil", accepts: true, cents: null });
  cat.coverage.push({ convenioId: "amil", procedureId: "pil", status: "coberto", cents: 9000 });
  cat.coverage.push({ convenioId: "priv", procedureId: "pil", status: "", cents: 12000 });
  const check = checkCsv(CSV, cat, new Set());
  assert.ok(check.ok);
  assert.deepEqual(check.rows.map((r) => r.status), ["ok", "ok", "ignorado"]);
  assert.deepEqual(pendingValues(raws(), cat), { values: [], shares: [] });
});

test("não mexe no que já foi configurado à mão", () => {
  const cat = created();
  cat.physios[0].acceptsPrivate = false;
  cat.physios[0].sharePct = 4000;
  cat.rates.push({ physiotherapistId: "ju", procedureId: "outra", allowed: true, cents: null });
  cat.convenioRates.push({ physiotherapistId: "ju", convenioId: "outro", accepts: true, cents: null });
  cat.coverage.push({ convenioId: "amil", procedureId: "pil", status: "nao_atende", cents: null });
  const plan = planLinks(raws(), cat);
  assert.deepEqual(plan.rates, []);
  assert.deepEqual(plan.convenioRates, []);
  assert.deepEqual(plan.acceptsPrivate, []);
  assert.deepEqual(plan.shares, []);
  assert.deepEqual(plan.coverage, [{ convenioId: "priv", procedureId: "pil", cents: 12000 }]);
});

test("sem colunas de valor, lista o que falta informar", () => {
  const csv = CSV.replace(/;90,00;50|;120;|;;$/gm, "").replace(";valor;percentual", "");
  const r = extractRows(csv);
  assert.ok(r.ok);
  const pend = pendingValues(r.rows.map((x) => x.raw), created());
  assert.deepEqual(pend.values.map((v) => `${v.convenioName}/${v.procedureName}/${v.rows}`), ["Particular/Pilates/1", "AMIL/Pilates/1"]);
  assert.deepEqual(pend.shares, [{ id: "ju", name: "Juliana Rocha", rows: 2 }]);
});
