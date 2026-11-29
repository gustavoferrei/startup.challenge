import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const NATIVE: Record<string, string> = {
  "Appointment.patientName": "@db.Text",
  "Physiotherapist.notes": "@db.VarChar(2000)",
  "Procedure.aliases": "@db.VarChar(2000)",
  "Convenio.notes": "@db.VarChar(2000)",
  "Coverage.notes": "@db.VarChar(2000)",
  "AuditLog.detail": "@db.VarChar(500)",
  "CsvImport.fileName": "@db.Text",
  "User.email": "@db.VarChar(255)",
  "Clinic.dpoEmail": "@db.VarChar(255)",
  "LoginAttempt.key": "@db.VarChar(255)",
};

const src = readFileSync("prisma/schema.prisma", "utf8");
let model = "";
const used = new Set<string>();
const out = src.split("\n").map((line) => {
  const m = line.match(/^model\s+(\w+)/);
  if (m) model = m[1];
  if (/^}/.test(line)) model = "";
  const field = line.match(/^\s+(\w+)\s+String\??/);
  if (model && field) {
    const native = NATIVE[`${model}.${field[1]}`];
    if (native) {
      used.add(`${model}.${field[1]}`);
      return line.replace(/(String\??)(\s*)/, `$1 ${native}$2`);
    }
  }
  return line;
});

const missing = Object.keys(NATIVE).filter((k) => !used.has(k));
if (missing.length) throw new Error(`Campos não encontrados no schema: ${missing.join(", ")}`);

const result = out
  .join("\n")
  .replace('provider = "sqlite"', 'provider = "mysql"');

mkdirSync("prisma/mysql", { recursive: true });
writeFileSync("prisma/mysql/schema.prisma", result);
console.log("prisma/mysql/schema.prisma gerado.");
