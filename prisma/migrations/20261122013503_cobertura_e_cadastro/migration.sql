-- CreateTable
CREATE TABLE "Coverage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "convenioId" TEXT NOT NULL,
    "procedureId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "Coverage_convenioId_fkey" FOREIGN KEY ("convenioId") REFERENCES "Convenio" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Coverage_procedureId_fkey" FOREIGN KEY ("procedureId") REFERENCES "Procedure" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Availability" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "physiotherapistId" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "start" TEXT NOT NULL,
    "end" TEXT NOT NULL,
    CONSTRAINT "Availability_physiotherapistId_fkey" FOREIGN KEY ("physiotherapistId") REFERENCES "Physiotherapist" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Convenio" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "isPrivate" BOOLEAN NOT NULL DEFAULT false,
    "cents" INTEGER,
    "notes" TEXT NOT NULL DEFAULT '',
    "clinicId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Convenio_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Convenio" ("cents", "clinicId", "createdAt", "id", "isPrivate", "name", "nameKey") SELECT "cents", "clinicId", "createdAt", "id", "isPrivate", "name", "nameKey" FROM "Convenio";
DROP TABLE "Convenio";
ALTER TABLE "new_Convenio" RENAME TO "Convenio";
CREATE UNIQUE INDEX "Convenio_clinicId_nameKey_key" ON "Convenio"("clinicId", "nameKey");
CREATE TABLE "new_ConvenioRate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "physiotherapistId" TEXT NOT NULL,
    "convenioId" TEXT NOT NULL,
    "accepts" BOOLEAN NOT NULL DEFAULT true,
    "cents" INTEGER,
    CONSTRAINT "ConvenioRate_physiotherapistId_fkey" FOREIGN KEY ("physiotherapistId") REFERENCES "Physiotherapist" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ConvenioRate_convenioId_fkey" FOREIGN KEY ("convenioId") REFERENCES "Convenio" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ConvenioRate" ("cents", "convenioId", "id", "physiotherapistId") SELECT "cents", "convenioId", "id", "physiotherapistId" FROM "ConvenioRate";
DROP TABLE "ConvenioRate";
ALTER TABLE "new_ConvenioRate" RENAME TO "ConvenioRate";
CREATE UNIQUE INDEX "ConvenioRate_physiotherapistId_convenioId_key" ON "ConvenioRate"("physiotherapistId", "convenioId");
CREATE TABLE "new_Physiotherapist" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "acceptsPrivate" BOOLEAN,
    "notes" TEXT NOT NULL DEFAULT '',
    "clinicId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Physiotherapist_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Physiotherapist" ("active", "clinicId", "createdAt", "id", "name", "nameKey") SELECT "active", "clinicId", "createdAt", "id", "name", "nameKey" FROM "Physiotherapist";
DROP TABLE "Physiotherapist";
ALTER TABLE "new_Physiotherapist" RENAME TO "Physiotherapist";
CREATE UNIQUE INDEX "Physiotherapist_clinicId_nameKey_key" ON "Physiotherapist"("clinicId", "nameKey");
CREATE TABLE "new_Procedure" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "defaultCents" INTEGER,
    "aliases" TEXT NOT NULL DEFAULT '',
    "clinicId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Procedure_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Procedure" ("clinicId", "createdAt", "defaultCents", "id", "name", "nameKey") SELECT "clinicId", "createdAt", "defaultCents", "id", "name", "nameKey" FROM "Procedure";
DROP TABLE "Procedure";
ALTER TABLE "new_Procedure" RENAME TO "Procedure";
CREATE UNIQUE INDEX "Procedure_clinicId_nameKey_key" ON "Procedure"("clinicId", "nameKey");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Coverage_convenioId_procedureId_key" ON "Coverage"("convenioId", "procedureId");
