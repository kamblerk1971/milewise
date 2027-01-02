import test from "node:test";
import assert from "node:assert/strict";
import { csvSafeCell, validateBackupPayload, validateInvoiceFile } from "../src/models/validation.js";
import { mileageRows } from "../src/models/roadlogModel.js";

test("backup validator accepts a valid Roadlog backup and migrates missing reminders", () => {
  const backup = {
    vehicles: [{ id: "v1", name: "Scooter", startingOdometer: 1000 }],
    fuel: [{ id: "f1", vehicleId: "v1", date: "2026-01-10", amount: 100, litres: 1, odometer: 1050 }],
    service: [],
    transactions: []
  };
  const result = validateBackupPayload(backup);
  assert.deepEqual(result.reminders, []);
});

test("backup validator rejects duplicate IDs and broken vehicle references", () => {
  const duplicate = { vehicles: [{ id: "v1", name: "Car" }, { id: "v1", name: "Second car" }], fuel: [], service: [], transactions: [], reminders: [] };
  assert.throws(() => validateBackupPayload(duplicate), /Duplicate vehicles ID/);

  const brokenReference = { vehicles: [], fuel: [{ id: "f1", vehicleId: "missing", date: "2026-01-01" }], service: [], transactions: [], reminders: [] };
  assert.throws(() => validateBackupPayload(brokenReference), /refers to a vehicle/);
});

test("backup accepts valid daily ride records and rejects decreasing odometer ranges", () => {
  const valid = {
    vehicles: [{ id: "v1", name: "Scooter" }],
    fuel: [], dailyRuns: [{ id: "r1", vehicleId: "v1", date: "2027-01-02", startOdometer: 1000, endOdometer: 1025, distance: 25 }],
    service: [], transactions: [], reminders: []
  };
  assert.equal(validateBackupPayload(valid).dailyRuns[0].endOdometer, 1025);
  const invalid = { ...valid, dailyRuns: [{ ...valid.dailyRuns[0], endOdometer: 999 }] };
  assert.throws(() => validateBackupPayload(invalid), /end odometer greater than its start/);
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

test("mileage rows use kg and kWh for CNG and electric vehicles", () => {
  const cng = mileageRows([
    { id: "c1", date: "2026-01-01", odometer: 1000, fuelQuantity: 0, quantityUnit: "kg", fullTank: true },
    { id: "c2", date: "2026-01-10", odometer: 1200, fuelQuantity: 4, quantityUnit: "kg", fullTank: true }
  ]);
  assert.equal(cng[1].mileageUnit, "km/kg");
  assert.equal(cng[1].mileage, 50);
  const ev = mileageRows([
    { id: "e1", date: "2026-01-01", odometer: 1000, fuelQuantity: 0, quantityUnit: "kWh", fullTank: true },
    { id: "e2", date: "2026-01-10", odometer: 1250, fuelQuantity: 40, quantityUnit: "kWh", fullTank: true }
  ]);
  assert.equal(ev[1].mileageUnit, "km/kWh");
  assert.equal(ev[1].mileage, 6.25);
});

test("backup rejects unknown fields and strips foreign invoice attachments", () => {
  const invalid = { vehicles: [{ id: "v1", name: "Car", hiddenAdminFlag: true }], fuel: [], service: [], transactions: [], reminders: [] };
  assert.throws(() => validateBackupPayload(invalid, "user-a"), /unsupported field/);
  const backup = {
    vehicles: [{ id: "v1", name: "Car" }], fuel: [], transactions: [], reminders: [],
    service: [{ id: "s1", vehicleId: "v1", date: "2026-12-01", attachmentPath: "users/user-b/roadlog/file.pdf", attachmentUrl: "https://evil.example/file.pdf" }]
  };
  const clean = validateBackupPayload(backup, "user-a");
  assert.equal(clean.service[0].attachmentPath, undefined);
  assert.equal(clean.service[0].attachmentUrl, undefined);
});
