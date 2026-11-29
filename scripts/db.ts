import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

if (!process.env.DATABASE_URL && existsSync(".env")) process.loadEnvFile(".env");

const url = process.env.DATABASE_URL ?? "";
if (!url) {
  console.error("[db] DATABASE_URL não definido. Veja .env.example.");
  process.exit(1);
}
if (/^mysql:\/\/[^@]*@localhost[:/]/.test(url)) {
  console.warn("[db] Use 127.0.0.1 em vez de localhost no DATABASE_URL do MySQL.");
}
const isMysql = url.startsWith("mysql://");
const schema = isMysql ? "prisma/mysql/schema.prisma" : "prisma/schema.prisma";

const steps = new Set(process.argv.slice(2));
if (steps.has("build")) {
  steps.add("generate");
  if (isMysql) steps.add("migrate");
}

const run = (cmd: string) => {
  console.log(`[db] ${cmd}`);
  execSync(cmd, { stdio: "inherit", env: process.env });
};

console.log(`[db] banco: ${isMysql ? "MySQL" : "SQLite"} (${schema})`);
if (steps.has("generate")) run(`npx prisma generate --schema ${schema}`);
if (steps.has("migrate")) run(`npx prisma migrate deploy --schema ${schema}`);
