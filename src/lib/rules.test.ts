import { test } from "node:test";
import assert from "node:assert/strict";
import { describeSlots, isValidTime, isWithinSlots } from "./rules";

const slots = [{ weekday: 1, start: "08:00", end: "12:00" }, { weekday: 3, start: "14:00", end: "18:00" }];

test("horário: dentro e fora do horário cadastrado", () => {
  assert.equal(isWithinSlots(slots, new Date(Date.UTC(2026, 10, 23, 10, 0))), true);
  assert.equal(isWithinSlots(slots, new Date(Date.UTC(2026, 10, 23, 13, 0))), false);
  assert.equal(isWithinSlots(slots, new Date(Date.UTC(2026, 10, 25, 14, 0))), true);
});

test("horário: formato e descrição", () => {
  assert.equal(isValidTime("08:30"), true);
  assert.equal(isValidTime("24:00"), false);
  assert.equal(describeSlots(slots), "Seg 08:00–12:00, Qua 14:00–18:00");
});

test("percentual: leitura e cálculo", async () => {
  const { parsePercent, applyShare, formatPercent } = await import("./format");
  assert.equal(parsePercent("50"), 5000);
  assert.equal(parsePercent("37,5%"), 3750);
  assert.equal(parsePercent("101"), null);
  assert.equal(parsePercent("abc"), null);
  assert.equal(applyShare(3500, 5000), 1750);
  assert.equal(formatPercent(3750), "37,5%");
});
