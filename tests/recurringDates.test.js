
import test from "node:test";
import assert from "node:assert/strict";
import { nextRecurringDate } from "../src/models/recurringDates.js";

test("monthly recurrence clamps month-end and restores the original anchor day", () => {
  assert.equal(nextRecurringDate("2026-01-31", "Monthly", "2026-02-01"), "2026-02-28");
  assert.equal(nextRecurringDate("2026-01-31", "Monthly", "2026-02-28"), "2026-02-28");
  assert.equal(nextRecurringDate("2026-01-31", "Monthly", "2026-03-01"), "2026-03-31");
});
test("yearly recurrence handles leap day", () => {
  assert.equal(nextRecurringDate("2024-02-29", "Yearly", "2025-02-28"), "2025-02-28");
  assert.equal(nextRecurringDate("2024-02-29", "Yearly", "2028-02-28"), "2028-02-29");
});
test("due today remains due today", () => {
  assert.equal(nextRecurringDate("2026-12-29", "Monthly", "2026-12-29"), "2026-12-29");
});
test("weekly recurrence moves forward to the next occurrence", () => {
  assert.equal(nextRecurringDate("2026-12-01", "Weekly", "2026-12-29"), "2026-12-29");
});
