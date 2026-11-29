-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Rate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "physiotherapistId" TEXT NOT NULL,
    "procedureId" TEXT NOT NULL,
    "allowed" BOOLEAN NOT NULL DEFAULT true,
    "cents" INTEGER,
    CONSTRAINT "Rate_physiotherapistId_fkey" FOREIGN KEY ("physiotherapistId") REFERENCES "Physiotherapist" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Rate_procedureId_fkey" FOREIGN KEY ("procedureId") REFERENCES "Procedure" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Rate" ("cents", "id", "physiotherapistId", "procedureId") SELECT "cents", "id", "physiotherapistId", "procedureId" FROM "Rate";
DROP TABLE "Rate";
ALTER TABLE "new_Rate" RENAME TO "Rate";
CREATE UNIQUE INDEX "Rate_physiotherapistId_procedureId_key" ON "Rate"("physiotherapistId", "procedureId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
