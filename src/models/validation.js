const COLLECTIONS = ["vehicles", "fuel", "service", "transactions", "reminders"];
const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);

export function validateBackupPayload(raw) {
  if (!isObject(raw)) throw new Error("Backup must contain a JSON object.");
  const data = raw.data ?? raw;
  if (!isObject(data)) throw new Error("Backup data is missing or invalid.");

  if (data.reminders === undefined) data.reminders = [];
  for (const key of COLLECTIONS) {
    if (!Array.isArray(data[key])) throw new Error(`Backup field '${key}' must be an array.`);
    if (data[key].length > 100000) throw new Error(`Backup contains too many ${key} records.`);
    const ids = new Set();
    for (const [index, record] of data[key].entries()) {
      if (!isObject(record)) throw new Error(`Invalid ${key} record at row ${index + 1}.`);
      if (typeof record.id !== "string" || !record.id.trim()) throw new Error(`${key} record ${index + 1} is missing an ID.`);
      if (ids.has(record.id)) throw new Error(`Duplicate ${key} ID '${record.id}'.`);
      ids.add(record.id);
    }
  }

  const vehicleIds = new Set(data.vehicles.map(v => v.id));
  for (const key of ["fuel", "service", "transactions", "reminders"]) {
    for (const record of data[key]) {
      if (record.vehicleId && !vehicleIds.has(record.vehicleId)) {
        throw new Error(`${key} record '${record.id}' refers to a vehicle that does not exist.`);
      }
    }
  }

  const numericFields = {
    vehicles: ["startingOdometer", "tankCapacity", "purchasePrice"],
    fuel: ["odometer", "filledAtKm", "goTillKm", "amount", "pricePerLitre", "litres"],
    service: ["odometer", "cost", "labourCost", "partsCost", "nextServiceOdometer"],
    transactions: ["amount"],
    reminders: ["dueOdometer"]
  };
  for (const [collection, fields] of Object.entries(numericFields)) {
    for (const record of data[collection]) {
      for (const field of fields) {
        const value = record[field];
        if (value === undefined || value === null || value === "") continue;
        if (!Number.isFinite(Number(value)) || Number(value) < 0) {
          throw new Error(`${collection} record '${record.id}' has an invalid ${field}.`);
        }
      }
    }
  }

  for (const key of ["budgets", "settings", "customCategories"]) {
    if (data[key] !== undefined && !isObject(data[key])) throw new Error(`Backup ${key} must be an object.`);
  }
  return data;
}

export async function readAndValidateBackup(file) {
  if (!file) throw new Error("Choose a backup file first.");
  if (file.size > MAX_BACKUP_BYTES) throw new Error("Backup files must be 10 MB or smaller.");
  const parsed = JSON.parse(await file.text());
  return validateBackupPayload(parsed);
}

export function csvSafeCell(value) {
  let text = String(value ?? "");
  // Prevent spreadsheet applications from evaluating imported values as formulas.
  if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export async function validateInvoiceFile(file) {
  if (!file) return false;
  if (file.size <= 0 || file.size > 10 * 1024 * 1024) throw new Error("Invoice files must be greater than 0 bytes and no larger than 10 MB.");
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const starts = (...bytes) => bytes.every((byte, index) => header[index] === byte);
  const isPdf = starts(0x25, 0x50, 0x44, 0x46, 0x2d);
  const isPng = starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
  const isJpeg = starts(0xff, 0xd8, 0xff);
  const isGif = starts(0x47, 0x49, 0x46, 0x38);
  const isWebp = starts(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...header.slice(8, 12)) === "WEBP";
  if (!(isPdf || isPng || isJpeg || isGif || isWebp)) {
    throw new Error("Only valid PDF, JPEG, PNG, GIF or WebP files are supported.");
  }
  if (isPdf) return "application/pdf";
  if (isPng) return "image/png";
  if (isJpeg) return "image/jpeg";
  if (isGif) return "image/gif";
  return "image/webp";
}
