// Domain model: Roadlog data shape, normalization, persistence migration and mileage calculations.
export const STORAGE_KEY = "roadlog-v1";
export const uid = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
export const currency = n => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(n || 0));
export const number = (n, digits = 1) => Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: digits });
export const dateLabel = value => value ? new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export const blankData = { vehicles: [], activeVehicleId: null, fuel: [], dailyRuns: [], service: [], transactions: [], reminders: [], budgets: {}, customCategories: { Income: [], Expense: [] }, settings: { notifications: false, monthlyBudget: 0 } };
export const asArray = value => Array.isArray(value) ? value : [];
export const normalizeData = raw => {
  const source = raw && typeof raw === "object" ? raw : {};
  const vehicles = asArray(source.vehicles).map(x => ({ ...x, isDeleted: Boolean(x.isDeleted), isArchived: Boolean(x.isArchived) }));
  const fuel = asArray(source.fuel).map(x => ({ ...x, isDeleted: Boolean(x.isDeleted) }));
  const dailyRuns = asArray(source.dailyRuns).map(x => ({ ...x, isDeleted: Boolean(x.isDeleted), distance: Math.max(0, Number(x.endOdometer) - Number(x.startOdometer)) }));
  const service = asArray(source.service).map(x => ({ ...x, isDeleted: Boolean(x.isDeleted) }));
  const transactions = asArray(source.transactions).map(x => ({ ...x, isDeleted: Boolean(x.isDeleted) }));
  const reminders = asArray(source.reminders).map(x => ({ ...x, isDeleted: Boolean(x.isDeleted) }));
  const activeVehicleId = vehicles.some(v => v.id === source.activeVehicleId && !v.isDeleted && !v.isArchived)
    ? source.activeVehicleId
    : (vehicles.find(v => !v.isDeleted && !v.isArchived)?.id || null);
  return {
    ...blankData,
    ...source,
    vehicles,
    fuel,
    dailyRuns,
    service,
    transactions,
    reminders,
    budgets: source.budgets && typeof source.budgets === "object" ? source.budgets : {},
    customCategories: { Income: [], Expense: [], ...(source.customCategories || {}) },
    settings: { ...blankData.settings, ...(source.settings || {}) },
    activeVehicleId
  };
};
export const markDeleted = (record, email) => ({ ...record, isDeleted: true, deletedAt: new Date().toISOString(), deletedBy: email || "user" });
export const isActive = record => !record?.isDeleted;

export function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return blankData;
    const parsed = JSON.parse(saved);

    // Remove only the original bundled demo rows; keep user-created records.
    const fuel = (parsed.fuel || []).filter(x => x.id !== "fuel-66384");
    const service = (parsed.service || []).filter(x => x.id !== "service-66384");
    let vehicles = Array.isArray(parsed.vehicles)
      ? parsed.vehicles
      : parsed.vehicle
        ? [{ ...parsed.vehicle, id: parsed.vehicle.id || uid() }]
        : [];

    // Remove the old demo Activa profile if it has no user records left.
    vehicles = vehicles.filter(v => {
      const hasRecords = fuel.some(x => x.vehicleId === v.id) || service.some(x => x.vehicleId === v.id);
      return !(v.id === "vehicle-activa-6g" && !hasRecords);
    });

    const fallbackId = vehicles[0]?.id || null;
    const normalizedFuel = fuel.map(x => ({ ...x, vehicleId: x.vehicleId || fallbackId })).filter(x => x.vehicleId);
    const normalizedService = service.map(x => ({ ...x, vehicleId: x.vehicleId || fallbackId })).filter(x => x.vehicleId);
    const activeVehicleId = vehicles.some(v => v.id === parsed.activeVehicleId) ? parsed.activeVehicleId : fallbackId;

    return normalizeData({ vehicles, activeVehicleId, fuel: normalizedFuel, dailyRuns: Array.isArray(parsed.dailyRuns) ? parsed.dailyRuns : [], service: normalizedService, transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [], reminders: parsed.reminders || [], budgets: parsed.budgets || {}, customCategories: parsed.customCategories || {}, settings: parsed.settings || {} });
  } catch {
    return blankData;
  }
}

export function mileageRows(entries) {
  const sorted = [...asArray(entries)].map(x => {
    const filledAtKm = Number(x.filledAtKm ?? x.odometer ?? 0);
    const amount = Number(x.amount || 0);
    const pricePerLitre = Number(x.pricePerLitre || 0);
    const storedQuantity = Number(x.fuelQuantity ?? x.litres ?? 0);
    const unitPrice = Number(x.pricePerUnit ?? x.pricePerLitre ?? 0);
    const quantity = storedQuantity > 0 ? storedQuantity : (amount > 0 && unitPrice > 0 ? amount / unitPrice : 0);
    const quantityUnit = x.quantityUnit || "L";
    const rawEnd = x.goTillKm;
    const goTillKm = rawEnd === "" || rawEnd == null ? null : Number(rawEnd);
    return {
      ...x,
      odometer: filledAtKm,
      filledAtKm,
      goTillKm: Number.isFinite(goTillKm) ? goTillKm : null,
      litres: quantity,
      fuelQuantity: quantity,
      quantityUnit,
      amount
    };
  }).sort((a, b) =>
    String(a.date || "").localeCompare(String(b.date || "")) ||
    a.filledAtKm - b.filledAtKm ||
    String(a.id || "").localeCompare(String(b.id || ""))
  );

  // Previous Roadlog versions automatically copied the next fill's odometer
  // into the previous row's goTillKm. Detect only that exact pattern. Preserve
  // other legacy end readings as manual values so user-entered data is retained.
  sorted.forEach((entry, index) => {
    const next = sorted[index + 1];
    const sameVehicle = !entry.vehicleId || !next?.vehicleId || entry.vehicleId === next.vehicleId;
    const legacyAutoEnd = !entry.manualEndReading &&
      entry.goTillKm != null &&
      next &&
      sameVehicle &&
      entry.goTillKm === next.filledAtKm;
    if (legacyAutoEnd) {
      entry.goTillKm = null;
    } else if (entry.goTillKm != null && !entry.manualEndReading) {
      entry.manualEndReading = true;
    }
  });

  // Tank-to-tank method:
  // Start at a confirmed full tank, include every partial fill, and close
  // the interval only when the next confirmed full tank is recorded.
  let anchor = null;
  let intervalLitres = 0;
  let intervalEntries = 0;

  return sorted.map(entry => {
    if (anchor && entry.quantityUnit && anchor.quantityUnit && entry.quantityUnit !== anchor.quantityUnit) {
      anchor = null; intervalLitres = 0; intervalEntries = 0;
    }
    const base = {
      ...entry,
      quantityUnit: entry.quantityUnit || "L",
      mileageUnit: entry.quantityUnit === "kWh" ? "km/kWh" : entry.quantityUnit === "kg" ? "km/kg" : "km/L",
      distance: null,
      mileage: null,
      intervalLitres: null,
      intervalEntries: 0,
      calculationStatus: "needs-baseline",
      calculationMethod: null
    };

    // Explicit end reading is a manual, single-entry calculation.
    // It ends the previous tank-to-tank sequence to avoid double-counting fuel.
    if (entry.goTillKm != null) {
      const distance = entry.goTillKm - entry.filledAtKm;
      const valid = Number.isFinite(distance) && distance > 0 && entry.fuelQuantity > 0;
      anchor = null;
      intervalLitres = 0;
      intervalEntries = 0;
      return {
        ...base,
        distance: valid ? distance : null,
        mileage: valid ? distance / entry.fuelQuantity : null,
        intervalLitres: valid ? entry.fuelQuantity : null,
        intervalEntries: valid ? 1 : 0,
        calculationStatus: valid ? "calculated" : "invalid",
        calculationMethod: valid ? "manual-reading" : null
      };
    }

    if (entry.fullTank) {
      if (!anchor) {
        anchor = entry;
        intervalLitres = 0;
        intervalEntries = 0;
        return { ...base, calculationStatus: "baseline", calculationMethod: "tank-to-tank" };
      }

      const distance = entry.filledAtKm - anchor.filledAtKm;
      const fuelUsed = intervalLitres + entry.fuelQuantity;
      const valid = distance > 0 && fuelUsed > 0 && Number.isFinite(distance / fuelUsed);
      const result = {
        ...base,
        distance: valid ? distance : null,
        mileage: valid ? distance / fuelUsed : null,
        intervalLitres: valid ? fuelUsed : null,
        intervalEntries: valid ? intervalEntries + 1 : 0,
        calculationStatus: valid ? "calculated" : "invalid",
        calculationMethod: valid ? "tank-to-tank" : null
      };

      // The closing full tank becomes the next baseline even if the previous
      // interval was invalid, allowing later entries to calculate correctly.
      anchor = entry;
      intervalLitres = 0;
      intervalEntries = 0;
      return result;
    }

    if (anchor) {
      intervalLitres += entry.fuelQuantity;
      intervalEntries += 1;
      return { ...base, calculationStatus: "pending", calculationMethod: "tank-to-tank" };
    }

    return { ...base, calculationStatus: "needs-baseline" };
  });
}

/**
 * Derive transparent vehicle summary and estimates from recorded data.
 * Predictions are estimates only and are hidden when there is not enough history.
 */
export function buildVehicleInsights({ rows = [], fuelEntries = [], vehicle = null, latestOdo = 0 } = {}) {
  const completed = asArray(rows).filter(r => r.calculationStatus === "calculated" && Number.isFinite(Number(r.distance)) && Number(r.distance) > 0 && Number(r.intervalLitres) > 0);
  const recentCompleted = completed.slice(-5);
  const distance = completed.reduce((sum, r) => sum + Number(r.distance), 0);
  const fuelUsed = completed.reduce((sum, r) => sum + Number(r.intervalLitres), 0);
  const averageMileage = fuelUsed > 0 ? distance / fuelUsed : 0;
  const recentDistance = recentCompleted.reduce((sum, r) => sum + Number(r.distance), 0);
  const recentFuel = recentCompleted.reduce((sum, r) => sum + Number(r.intervalLitres), 0);
  const recentMileage = recentFuel > 0 ? recentDistance / recentFuel : averageMileage;
  const totalFuelSpend = asArray(fuelEntries).reduce((sum, r) => sum + Math.max(0, Number(r.amount) || 0), 0);
  const totalLitresRecorded = asArray(fuelEntries).reduce((sum, r) => sum + Math.max(0, Number(r.fuelQuantity ?? r.litres) || 0), 0);
  const averageFuelPrice = totalLitresRecorded > 0 ? totalFuelSpend / totalLitresRecorded : 0;
  const capacity = Math.max(0, Number(vehicle?.fuelType === "Electric" ? vehicle?.batteryCapacity : vehicle?.tankCapacity) || 0);
  const estimatedFullTankRange = recentMileage > 0 && capacity > 0 ? recentMileage * capacity : 0;
  const costPer100Km = recentMileage > 0 && averageFuelPrice > 0 ? (100 / recentMileage) * averageFuelPrice : 0;

  const todayDate = new Date(`${today()}T00:00:00`);
  const windowStart = new Date(todayDate);
  windowStart.setDate(windowStart.getDate() - 89);
  const recentFuelEntries = asArray(fuelEntries).filter(r => {
    if (!r.date) return false;
    const d = new Date(`${r.date}T00:00:00`);
    return d >= windowStart && d <= todayDate;
  });
  const recentSpend = recentFuelEntries.reduce((sum, r) => sum + Math.max(0, Number(r.amount) || 0), 0);
  const firstRecentDate = recentFuelEntries.map(r => r.date).filter(Boolean).sort()[0];
  const monthlySpendBasis = firstRecentDate
    ? Math.max(1, Math.floor((todayDate - new Date(`${firstRecentDate}T00:00:00`)) / 86400000) + 1)
    : 0;
  const monthlyFuelSpend = monthlySpendBasis > 0 ? recentSpend / monthlySpendBasis * 30 : 0;

  return {
    completedIntervals: completed.length,
    averageMileage,
    recentMileage,
    measuredDistance: distance,
    measuredFuel: fuelUsed,
    totalFuelSpend,
    averageFuelPrice,
    estimatedFullTankRange,
    costPer100Km,
    monthlyFuelSpend,
    monthlySpendBasis,
    latestOdo: Math.max(0, Number(latestOdo) || 0),
    predictionReady: completed.length >= 2 && recentMileage > 0,
    rangeReady: completed.length >= 1 && recentMileage > 0 && capacity > 0,
    spendPredictionReady: monthlySpendBasis >= 14 && monthlyFuelSpend > 0
  };
}
