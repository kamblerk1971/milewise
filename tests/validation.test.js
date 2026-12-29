import test from "node:test";
import assert from "node:assert/strict";
import { csvSafeCell, validateBackupPayload, validateInvoiceFile } from "../src/models/validation.js";
import { mileageRows } from "../src/models/roadlogModel.js";

test("backup validator accepts a valid Roadlog backup and migrates missing reminders", () => {
  const backup = {
    vehicles: [{ id: "v1", name: "Scooter", startingOdometer: 1000 }],
    fuel: [{ id: "f1", vehicleId: "v1", amount: 100, litres: 1, odometer: 1050 }],
    service: [],
    transactions: []
  };
  const result = validateBackupPayload(backup);
  assert.deepEqual(result.reminders, []);
});

test("backup validator rejects duplicate IDs and broken vehicle references", () => {
  const duplicate = { vehicles: [{ id: "v1" }, { id: "v1" }], fuel: [], service: [], transactions: [], reminders: [] };
  assert.throws(() => validateBackupPayload(duplicate), /Duplicate vehicles ID/);

  const brokenReference = { vehicles: [], fuel: [{ id: "f1", vehicleId: "missing" }], service: [], transactions: [], reminders: [] };
  assert.throws(() => validateBackupPayload(brokenReference), /refers to a vehicle/);
});

test("CSV cells neutralize formula prefixes and escape quotes", () => {
  assert.equal(csvSafeCell("=1+1"), "\"'=1+1\"");
  assert.equal(csvSafeCell("normal \"text\""), "\"normal \"\"text\"\"\"");
});

test("mileage calculation includes partial fills between full tanks", () => {
  const rows = mileageRows([
    { id: "f1", date: "2026-01-01", odometer: 10000, litres: 0, amount: 0, fullTank: true },
    { id: "f2", date: "2026-01-10", odometer: 10050, litres: 2, amount: 220, fullTank: false },
    { id: "f3", date: "2026-01-20", odometer: 10100, litres: 3, amount: 330, fullTank: true }
  ]);
  assert.equal(rows[2].distance, 100);
  assert.equal(rows[2].intervalLitres, 5);
  assert.equal(rows[2].mileage, 20);
});

test("invoice validation uses file signatures, not only the extension", async () => {
  const pdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])], "invoice.pdf", { type: "application/pdf" });
  assert.equal(await validateInvoiceFile(pdf), "application/pdf");
  const fake = new File(["not a pdf"], "invoice.pdf", { type: "application/pdf" });
  await assert.rejects(() => validateInvoiceFile(fake), /valid PDF/);
});
