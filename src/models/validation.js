
const COLLECTIONS = ["vehicles", "fuel", "dailyRuns", "service", "transactions", "reminders"];
const TOP_LEVEL_FIELDS = new Set([...COLLECTIONS, "activeVehicleId", "budgets", "settings", "customCategories"]);
const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const allowed = {
  vehicles: new Set(["id","name","registration","fuelType","type","tankCapacity","batteryCapacity","startingOdometer","purchaseDate","purchasePrice","insuranceExpiry","pucExpiry","notes","isDeleted","isArchived","deletedAt","deletedBy"]),
  fuel: new Set(["id","vehicleId","date","odometer","filledAtKm","goTillKm","manualEndReading","amount","pricePerLitre","litres","fuelQuantity","quantityUnit","pricePerUnit","fullTank","station","note","isDeleted","deletedAt","deletedBy"]),
  dailyRuns: new Set(["id","vehicleId","date","startOdometer","endOdometer","distance","note","isDeleted","deletedAt","deletedBy"]),
  service: new Set(["id","vehicleId","date","odometer","cost","labourCost","partsCost","workItems","partsItems","serviceType","workshop","invoiceNumber","nextServiceDate","nextServiceOdometer","note","items","attachmentUrl","attachmentPath","attachmentName","isDeleted","deletedAt","deletedBy"]),
  transactions: new Set(["id","vehicleId","date","type","category","description","paymentMode","amount","recurring","isDeleted","deletedAt","deletedBy"]),
  reminders: new Set(["id","vehicleId","title","dueDate","dueOdometer","notes","isCompleted","isDeleted","deletedAt","deletedBy","createdAt","completedAt"])
};
const stringLimits = { name:120, registration:32, fuelType:24, type:32, station:120, note:2000, notes:2000, title:160, description:500, category:80, workshop:120, serviceType:100, invoiceNumber:80, attachmentName:180, paymentMode:60, recurring:20 };
const numericFields = new Set(["startingOdometer","tankCapacity","batteryCapacity","purchasePrice","startOdometer","endOdometer","distance","odometer","filledAtKm","goTillKm","amount","pricePerLitre","litres","fuelQuantity","pricePerUnit","cost","labourCost","partsCost","nextServiceOdometer","dueOdometer"]);
function assertDate(value, label, optional = false) {
  if (optional && (value === undefined || value === null || value === "")) return;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${label} must be a YYYY-MM-DD date.`);
  const [y,m,d] = value.split("-").map(Number);
  const date = new Date(y,m-1,d);
  if (date.getFullYear() !== y || date.getMonth() !== m-1 || date.getDate() !== d) throw new Error(`${label} is not a valid calendar date.`);
}
function cleanRecord(record, collection, index, ownerUid) {
  if (!isObject(record)) throw new Error(`Invalid ${collection} record at row ${index + 1}.`);
  for (const key of Object.keys(record)) {
    if (!allowed[collection].has(key)) throw new Error(`${collection} record ${index + 1} contains unsupported field '${key}'.`);
  }
  if (typeof record.id !== "string" || !record.id.trim() || record.id.length > 128) throw new Error(`${collection} record ${index + 1} is missing a valid ID.`);
  const nameRequired = collection === "vehicles";
  if (nameRequired && (typeof record.name !== "string" || !record.name.trim() || record.name.length > 120)) throw new Error(`Vehicle record ${record.id} requires a valid name.`);
  if (["fuel","dailyRuns","service","transactions"].includes(collection)) assertDate(record.date, `${collection} record ${record.id} date`);
  if (collection === "dailyRuns") {
    const start = Number(record.startOdometer), end = Number(record.endOdometer);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) throw new Error(`Daily run ${record.id} must have an end odometer greater than its start odometer.`);
  }
  if (collection === "reminders") {
    if (typeof record.title !== "string" || !record.title.trim() || record.title.length > 160) throw new Error(`Reminder ${record.id} requires a valid title.`);
    if (record.dueDate) assertDate(record.dueDate, `Reminder ${record.id} due date`);
    if (!record.dueDate && !(Number(record.dueOdometer) > 0)) throw new Error(`Reminder ${record.id} requires a due date or odometer.`);
  }
  const booleanFields = new Set(["manualEndReading","fullTank","isDeleted","isArchived","isCompleted"]);
  const stringFields = new Set(["id","vehicleId","name","registration","fuelType","type","purchaseDate","insuranceExpiry","pucExpiry","date","station","note","quantityUnit","serviceType","workshop","invoiceNumber","nextServiceDate","items","attachmentUrl","attachmentPath","attachmentName","deletedAt","deletedBy","createdAt","completedAt","title","notes","category","description","paymentMode","recurring"]);
  for (const [key,value] of Object.entries(record)) {
    if (typeof value === "string" && stringLimits[key] && value.length > stringLimits[key]) throw new Error(`${collection} record ${record.id} field '${key}' is too long.`);
    if (numericFields.has(key) && value !== "" && value !== null && value !== undefined && (!Number.isFinite(Number(value)) || Number(value) < 0)) throw new Error(`${collection} record ${record.id} has an invalid ${key}.`);
    if (booleanFields.has(key) && typeof value !== "boolean") throw new Error(`${collection} record ${record.id} field '${key}' must be boolean.`);
    if (stringFields.has(key) && value !== null && value !== undefined && typeof value !== "string") throw new Error(`${collection} record ${record.id} field '${key}' must be a string.`);
  }
  if (record.vehicleId !== undefined && (typeof record.vehicleId !== "string" || record.vehicleId.length > 128)) throw new Error(`${collection} record ${record.id} has an invalid vehicleId.`);
  for (const key of ["workItems","partsItems"]) {
    if (record[key] !== undefined && (!Array.isArray(record[key]) || record[key].length > 200 || record[key].some(x => typeof x !== "string" || x.length > 160))) throw new Error(`${collection} record ${record.id} has invalid ${key}.`);
  }
  if (record.attachmentPath || record.attachmentUrl) {
    const expectedPrefix = ownerUid ? `users/${ownerUid}/roadlog/` : null;
    const belongsToUser = expectedPrefix && typeof record.attachmentPath === "string" && record.attachmentPath.startsWith(expectedPrefix) && !record.attachmentPath.includes("..");
    if (!belongsToUser) {
      delete record.attachmentPath;
      delete record.attachmentUrl;
      delete record.attachmentName;
    }
  }
  return record;
}
export function validateBackupPayload(raw, ownerUid = null) {
  if (!isObject(raw)) throw new Error("Backup must contain a JSON object.");
  const data = structuredClone(raw.data ?? raw);
  if (!isObject(data)) throw new Error("Backup data is missing or invalid.");
  for (const key of Object.keys(data)) if (!TOP_LEVEL_FIELDS.has(key) && key !== "_meta") throw new Error(`Backup contains unsupported field '${key}'.`);
  if (data.reminders === undefined) data.reminders = [];
  if (data.dailyRuns === undefined) data.dailyRuns = [];
  for (const key of COLLECTIONS) {
    if (!Array.isArray(data[key])) throw new Error(`Backup field '${key}' must be an array.`);
    if (data[key].length > 100000) throw new Error(`Backup contains too many ${key} records.`);
    const ids = new Set();
    data[key] = data[key].map((record,index) => {
      const clean = cleanRecord(record,key,index,ownerUid);
      if (ids.has(clean.id)) throw new Error(`Duplicate ${key} ID '${clean.id}'.`);
      ids.add(clean.id);
      return clean;
    });
  }
  const vehicleIds = new Set(data.vehicles.map(v => v.id));
  for (const key of ["fuel","service","transactions","reminders"]) for (const record of data[key]) {
    if (record.vehicleId && !vehicleIds.has(record.vehicleId)) throw new Error(`${key} record '${record.id}' refers to a vehicle that does not exist.`);
  }
  for (const key of ["budgets","settings","customCategories"]) {
    if (data[key] !== undefined && !isObject(data[key])) throw new Error(`Backup ${key} must be an object.`);
  }
  for (const key of Object.keys(data.settings || {})) if (!["notifications","monthlyBudget"].includes(key)) throw new Error(`Backup settings contain unsupported field '${key}'.`);
  for (const key of Object.keys(data.customCategories || {})) if (!["Income","Expense"].includes(key)) throw new Error(`Backup custom categories contain unsupported type '${key}'.`);
  for (const [vehicleId, amount] of Object.entries(data.budgets || {})) {
    if (!vehicleIds.has(vehicleId) || !Number.isFinite(Number(amount)) || Number(amount) < 0) throw new Error(`Backup contains an invalid budget for vehicle '${vehicleId}'.`);
  }
  if (data.settings?.notifications !== undefined && typeof data.settings.notifications !== "boolean") throw new Error("Backup notification setting must be boolean.");
  if (data.settings?.monthlyBudget !== undefined && (!Number.isFinite(Number(data.settings.monthlyBudget)) || Number(data.settings.monthlyBudget) < 0)) throw new Error("Backup monthly budget is invalid.");
  for (const type of ["Income","Expense"]) {
    const categories = data.customCategories?.[type];
    if (categories !== undefined && (!Array.isArray(categories) || categories.length > 100 || categories.some(item => typeof item !== "string" || !item.trim() || item.length > 80))) throw new Error(`Backup ${type} categories are invalid.`);
  }
  if (data.activeVehicleId != null && (typeof data.activeVehicleId !== "string" || !vehicleIds.has(data.activeVehicleId))) throw new Error("Backup activeVehicleId does not reference a vehicle.");
  return data;
}
export async function readAndValidateBackup(file, ownerUid = null) {
  if (!file) throw new Error("Choose a backup file first.");
  if (file.size > MAX_BACKUP_BYTES) throw new Error("Backup files must be 10 MB or smaller.");
  const parsed = JSON.parse(await file.text());
  return validateBackupPayload(parsed, ownerUid);
}
export function csvSafeCell(value) {
  let text = String(value ?? "");
  if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
export async function validateInvoiceFile(file) {
  if (!file) return false;
  if (file.size <= 0 || file.size > 10 * 1024 * 1024) throw new Error("Invoice files must be greater than 0 bytes and no larger than 10 MB.");
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const starts = (...bytes) => bytes.every((byte,index) => header[index] === byte);
  const isPdf = starts(0x25,0x50,0x44,0x46,0x2d);
  const isPng = starts(0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a);
  const isJpeg = starts(0xff,0xd8,0xff);
  const isGif = starts(0x47,0x49,0x46,0x38);
  const isWebp = starts(0x52,0x49,0x46,0x46) && String.fromCharCode(...header.slice(8,12)) === "WEBP";
  if (!(isPdf || isPng || isJpeg || isGif || isWebp)) throw new Error("Only valid PDF, JPEG, PNG, GIF or WebP files are supported.");
  if (isPdf) return "application/pdf";
  if (isPng) return "image/png";
  if (isJpeg) return "image/jpeg";
  if (isGif) return "image/gif";
  return "image/webp";
}
