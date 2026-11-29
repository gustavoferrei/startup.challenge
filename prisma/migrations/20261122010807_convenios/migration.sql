-- CreateTable
CREATE TABLE "Convenio" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "isPrivate" BOOLEAN NOT NULL DEFAULT false,
    "cents" INTEGER,
    "clinicId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Convenio_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ConvenioRate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "physiotherapistId" TEXT NOT NULL,
    "convenioId" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    CONSTRAINT "ConvenioRate_physiotherapistId_fkey" FOREIGN KEY ("physiotherapistId") REFERENCES "Physiotherapist" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ConvenioRate_convenioId_fkey" FOREIGN KEY ("convenioId") REFERENCES "Convenio" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Appointment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" DATETIME NOT NULL,
    "patientName" TEXT NOT NULL,
    "physiotherapistId" TEXT NOT NULL,
    "procedureId" TEXT NOT NULL,
    "convenioId" TEXT,
    "valueCents" INTEGER NOT NULL,
    "importId" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Appointment_physiotherapistId_fkey" FOREIGN KEY ("physiotherapistId") REFERENCES "Physiotherapist" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Appointment_procedureId_fkey" FOREIGN KEY ("procedureId") REFERENCES "Procedure" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Appointment_convenioId_fkey" FOREIGN KEY ("convenioId") REFERENCES "Convenio" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Appointment_importId_fkey" FOREIGN KEY ("importId") REFERENCES "CsvImport" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Appointment_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Appointment" ("clinicId", "createdAt", "date", "dedupeKey", "id", "importId", "patientName", "physiotherapistId", "procedureId", "valueCents") SELECT "clinicId", "createdAt", "date", "dedupeKey", "id", "importId", "patientName", "physiotherapistId", "procedureId", "valueCents" FROM "Appointment";
DROP TABLE "Appointment";
ALTER TABLE "new_Appointment" RENAME TO "Appointment";
CREATE INDEX "Appointment_clinicId_date_idx" ON "Appointment"("clinicId", "date");
CREATE UNIQUE INDEX "Appointment_clinicId_dedupeKey_key" ON "Appointment"("clinicId", "dedupeKey");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Convenio_clinicId_nameKey_key" ON "Convenio"("clinicId", "nameKey");

-- CreateIndex
CREATE UNIQUE INDEX "ConvenioRate_physiotherapistId_convenioId_key" ON "ConvenioRate"("physiotherapistId", "convenioId");
