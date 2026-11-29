import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { blindIndex, decryptText, encryptText, isEncrypted } from "./crypto";
import { csvCell, csvFile } from "./csv-safe";
import { isLocked, passwordProblem } from "./password";

process.env.DATA_ENCRYPTION_KEY ??= randomBytes(32).toString("base64");

test("criptografia: ida e volta, e cada cifra é diferente", () => {
  const a = encryptText("Maria Gonçalves");
  const b = encryptText("Maria Gonçalves");
  assert.ok(isEncrypted(a));
  assert.notEqual(a, b);
  assert.ok(!a.includes("Maria"));
  assert.equal(decryptText(a), "Maria Gonçalves");
  assert.equal(decryptText("texto antigo"), "texto antigo");
});

test("criptografia: texto adulterado é recusado (GCM)", () => {
  const enc = encryptText("João");
  const tampered = enc.slice(0, -2) + (enc.endsWith("A") ? "BB" : "AA");
  assert.throws(() => decryptText(tampered));
});

test("índice cego: estável, depende do contexto e não revela o nome", () => {
  assert.equal(blindIndex("maria", "patient"), blindIndex("maria", "patient"));
  assert.notEqual(blindIndex("maria", "patient"), blindIndex("maria", "dedupe"));
  assert.ok(!blindIndex("maria", "patient").includes("maria"));
});

test("CSV: bloqueia injeção de fórmula e escapa separadores", () => {
  assert.equal(csvCell('=HYPERLINK("http://x","clique")'), `"'=HYPERLINK(""http://x"",""clique"")"`);
  assert.equal(csvCell("+5511999"), "'+5511999");
  assert.equal(csvCell("-2+3"), "'-2+3");
  assert.equal(csvCell("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(csvCell("Ana; Maria"), '"Ana; Maria"');
  assert.equal(csvCell("Maria"), "Maria");
  assert.ok(csvFile([["a", "b"]]).startsWith("﻿a;b"));
});

test("senha: regras", () => {
  assert.match(passwordProblem("curta1")!, /10 caracteres/);
  assert.match(passwordProblem("somenteletras")!, /letras e números/);
  assert.match(passwordProblem("minhasenha123")!, /comum/);
  assert.match(passwordProblem("clinicamovimento9", ["Movimento"])!, /não pode conter/);
  assert.equal(passwordProblem("Cavalo-Azul-2026"), null);
});

test("bloqueio de login", () => {
  assert.equal(isLocked(4, 0), false);
  assert.equal(isLocked(5, 0), true);
  assert.equal(isLocked(0, 20), true);
});
