import { useEffect, useMemo, useRef, useState } from "react";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from "firebase/auth";
import { auth, database, storage } from "./firebase.js";
import { deleteObject, getDownloadURL, ref as storageRef, uploadBytes } from "firebase/storage";
import { Activity, AlertCircle, ArrowRight, CalendarDays, CarFront, Check, CheckCircle2, ChevronRight, Download, Upload, Bell, Fuel, Eye, EyeOff, Lock, Moon, Sun, Gauge, Plus, Search, Trash2, Wrench, X, Pencil, Menu, Bike, Settings2, ChevronDown, ChevronLeft, RotateCcw, LogOut, Cloud, CloudOff, ShieldCheck, Mail, PanelLeftClose, PanelLeftOpen, Wallet, TrendingUp, CircleHelp, SlidersHorizontal } from "lucide-react";
import "./App.css";
import { STORAGE_KEY, uid, today, currency, number, dateLabel, blankData, normalizeData, markDeleted, isActive, loadData, mileageRows, buildVehicleInsights } from "./models/roadlogModel.js";
import { StatCard, Modal, VehicleForm, FuelForm, CustomDatePicker, CustomSelect, ServiceForm, TransactionForm, MileageChart, EmptyState, FuelSpendChart, FuelTable, MonthlyTrendChart, IncomeExpenseChart } from "./views/components.jsx";
import { useAuthController } from "./controllers/useAuthController.js";
import LandingPage from "./views/LandingPage.jsx";
import { subscribeToRoadlog, saveRoadlog } from "./services/roadlogRepository.js";
import { csvSafeCell, readAndValidateBackup, validateInvoiceFile } from "./models/validation.js";

function RoadlogApp({ user }) {
  const [data, setData] = useState(blankData);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudRevision, setCloudRevision] = useState(0);
  const [syncStatus, setSyncStatus] = useState("Connecting");
  const lastCloudJson = useRef("");
  const localDirtyRef = useRef(false);
  const conflictRef = useRef(false);
  const pendingSaveJsonRef = useRef("");
  const cloudRevisionRef = useRef(0);
  const cacheHydratedRef = useRef(false);
  const lastLocalCacheJsonRef = useRef("");
  const dataRef = useRef(data);
  useEffect(() => { dataRef.current = data; }, [data]);

  const [page, setPage] = useState("Overview");
  const [fuelModal, setFuelModal] = useState(null);
  const [serviceModal, setServiceModal] = useState(null);
  const [transactionModal, setTransactionModal] = useState(null);
  const [vehicleModal, setVehicleModal] = useState(null);
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState("All time");
  const [toast, setToast] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem("roadlog-theme") === "dark" ? "dark" : "light");
  const [reminderModal, setReminderModal] = useState(false);
  const [reminderForm, setReminderForm] = useState({ title: "", dueDate: today(), dueOdometer: "", vehicleId: "", notes: "" });
  const [budgetInput, setBudgetInput] = useState("");
  const [categoryInput, setCategoryInput] = useState("");
  const [categoryType, setCategoryType] = useState("Expense");
  const [restoreMessage, setRestoreMessage] = useState("");
  const backupInputRef = useRef(null);
  const lastDeletedRef = useRef(null);
  const pendingAttachmentDeletesRef = useRef(new Set());

  useEffect(() => {
    // Never leave a previous account's in-memory records visible while switching accounts.
    setData(blankData);
    setCloudReady(false);
    setCloudRevision(0);
    setSyncStatus("Connecting");
    localDirtyRef.current = false;
    conflictRef.current = false;
    pendingSaveJsonRef.current = "";
    cloudRevisionRef.current = 0;
    cacheHydratedRef.current = false;
    lastLocalCacheJsonRef.current = "";

    const cacheKey = `roadlog-cache-${user.uid}`;
    const unsubscribe = subscribeToRoadlog(user.uid, snapshot => {
      cacheHydratedRef.current = true;
      const raw = snapshot.exists() ? (snapshot.val() || {}) : {};
      const revision = Number(raw?._meta?.revision || 0);
      cloudRevisionRef.current = revision;
      setCloudRevision(revision);

      if (snapshot.exists()) {
        const { _meta, ...payload } = raw;
        const incoming = normalizeData(payload);
        const incomingJson = JSON.stringify(incoming);
        const currentJson = JSON.stringify(dataRef.current);

        if (conflictRef.current) {
          setSyncStatus("Conflict · reload required");
        } else if (localDirtyRef.current && currentJson !== incomingJson) {
          if (pendingSaveJsonRef.current && pendingSaveJsonRef.current === incomingJson) {
            lastCloudJson.current = incomingJson;
            lastLocalCacheJsonRef.current = incomingJson;
            pendingSaveJsonRef.current = "";
            localDirtyRef.current = false;
            setSyncStatus("Synced");
          } else {
            conflictRef.current = true;
            setSyncStatus("Conflict · reload required");
          }
        } else {
          lastCloudJson.current = incomingJson;
          lastLocalCacheJsonRef.current = incomingJson;
          if (incomingJson !== currentJson) setData(incoming);
          localDirtyRef.current = false;
          setSyncStatus("Synced");
        }
        localStorage.setItem(cacheKey, localDirtyRef.current ? currentJson : incomingJson);
        localStorage.removeItem(STORAGE_KEY);
      } else {
        // First-account migration is attempted only after a successful cloud read.
        // Prefer this account's cache when cloud data is absent; otherwise migrate the legacy key.
        let cachedData = null;
        try {
          const cached = localStorage.getItem(cacheKey);
          if (cached) cachedData = normalizeData(JSON.parse(cached));
        } catch (cacheError) {
          console.warn("Ignoring invalid local Milewise cache:", cacheError);
        }
        const legacy = loadData();
        const hasLegacyData = ["vehicles", "fuel", "service", "transactions"].some(key => Array.isArray(legacy[key]) && legacy[key].length > 0);
        const initial = cachedData || (hasLegacyData ? normalizeData(legacy) : blankData);
        const initialJson = JSON.stringify(initial);
        lastCloudJson.current = initialJson;
        lastLocalCacheJsonRef.current = initialJson;
        setData(initial);
        localStorage.setItem(cacheKey, initialJson);
        pendingSaveJsonRef.current = initialJson;
        saveRoadlog(user.uid, initial, revision).then(nextRevision => {
          cloudRevisionRef.current = nextRevision;
          setCloudRevision(nextRevision);
          pendingSaveJsonRef.current = "";
          localStorage.removeItem(STORAGE_KEY);
          setSyncStatus("Synced");
        }).catch(error => {
          pendingSaveJsonRef.current = "";
          if (error.code === "roadlog/conflict") {
            conflictRef.current = true;
            setSyncStatus("Conflict · reload required");
          } else {
            setSyncStatus("Offline · local copy");
          }
        });
      }
      setCloudReady(true);
    }, error => {
      console.error("Milewise cloud read failed:", error);
      // Keep the local cache available, but NEVER enable cloud writes after a failed read.
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          const parsedCache = normalizeData(JSON.parse(cached));
          lastLocalCacheJsonRef.current = JSON.stringify(parsedCache);
          setData(parsedCache);
        } else {
          lastLocalCacheJsonRef.current = JSON.stringify(blankData);
          setData(blankData);
        }
      } catch (cacheError) {
        console.error("Milewise local cache is invalid:", cacheError);
      }
      cacheHydratedRef.current = true;
      setCloudReady(false);
      setSyncStatus("Offline · local copy");
    });
    return () => unsubscribe();
  }, [user.uid]);

  useEffect(() => {
    if (!cacheHydratedRef.current) return;
    const serialized = JSON.stringify(data);
    localStorage.setItem(`roadlog-cache-${user.uid}`, serialized);
    if (!cloudReady || conflictRef.current) {
      if (!conflictRef.current) localDirtyRef.current = serialized !== lastLocalCacheJsonRef.current;
      return;
    }
    if (serialized === lastCloudJson.current) { localDirtyRef.current = false; lastLocalCacheJsonRef.current = serialized; return; }
    localDirtyRef.current = true;
    setSyncStatus("Saving");
    const timeout = setTimeout(() => {
      pendingSaveJsonRef.current = serialized;
      saveRoadlog(user.uid, data, cloudRevisionRef.current)
        .then(nextRevision => {
          cloudRevisionRef.current = nextRevision;
          setCloudRevision(nextRevision);
          lastCloudJson.current = serialized;
          lastLocalCacheJsonRef.current = serialized;
          pendingSaveJsonRef.current = "";
          if (JSON.stringify(dataRef.current) === serialized) {
            localDirtyRef.current = false;
            setSyncStatus("Synced");
            if (storage && pendingAttachmentDeletesRef.current.size) {
              const referencedPaths = new Set((dataRef.current.service || []).map(record => record.attachmentPath).filter(Boolean));
              for (const path of [...pendingAttachmentDeletesRef.current]) {
                if (referencedPaths.has(path)) continue;
                deleteObject(storageRef(storage, path)).then(() => {
                  pendingAttachmentDeletesRef.current.delete(path);
                }).catch(error => console.warn("Queued attachment cleanup failed:", error));
              }
            }
          } else setSyncStatus("Saving");
        })
        .catch(error => {
          pendingSaveJsonRef.current = "";
          console.error("Milewise cloud save failed:", error);
          if (error.code === "roadlog/conflict") {
            conflictRef.current = true;
            setSyncStatus("Conflict · reload required");
          } else setSyncStatus("Offline · local copy");
        });
    }, 450);
    return () => clearTimeout(timeout);
  }, [data, cloudReady, cloudRevision, user.uid]);
  useEffect(() => {
    localStorage.setItem("roadlog-theme", theme);
    document.documentElement.dataset.roadlogTheme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(""), 5000); return () => clearTimeout(timer); }, [toast]);
  const notifiedReminderIds = useRef(new Set());
  useEffect(() => {
    if (!data.settings?.notifications || !("Notification" in window) || Notification.permission !== "granted") return;
    const dueDateReminders = (data.reminders || []).filter(r => !r.isDeleted && !r.isCompleted && r.dueDate && r.dueDate <= today());
    const dueOdometerReminders = (data.reminders || []).filter(r => !r.isDeleted && !r.isCompleted && Number(r.dueOdometer) > 0).filter(r => {
      const vehicle = data.vehicles.find(v => v.id === r.vehicleId);
      const readings = [Number(vehicle?.startingOdometer || 0), ...data.fuel.filter(f => f.vehicleId === r.vehicleId && !f.isDeleted).map(f => Number(f.goTillKm || f.filledAtKm || f.odometer || 0)), ...data.service.filter(s => s.vehicleId === r.vehicleId && !s.isDeleted).map(s => Number(s.odometer || 0))];
      return Math.max(0, ...readings) >= Number(r.dueOdometer);
    }).map(r => ({ ...r, title: `${r.title} · odometer due at ${Number(r.dueOdometer).toLocaleString("en-IN")} km` }));
    const due = [...dueDateReminders, ...dueOdometerReminders,
      ...data.vehicles.filter(v => !v.isDeleted && !v.isArchived).flatMap(v => [v.insuranceExpiry, v.pucExpiry].filter(d => d && d <= today()).map(d => ({ id: `${v.id}-${d}`, title: `${v.name} document expiry`, dueDate: d })) ),
      ...data.service.filter(s => !s.isDeleted && s.nextServiceDate && s.nextServiceDate <= today()).map(s => ({ id: `service-due-${s.id}`, title: `${s.serviceType || "Vehicle"} service due`, dueDate: s.nextServiceDate }))];
    due.forEach(r => { if (!notifiedReminderIds.current.has(r.id)) { new Notification("Milewise reminder", { body: `${r.title}${r.dueDate ? ` · ${dateLabel(r.dueDate)}` : ""}` }); notifiedReminderIds.current.add(r.id); } });
  }, [data.reminders, data.vehicles, data.settings]);

  const activeVehicles = useMemo(() => data.vehicles.filter(v => !v.isDeleted && !v.isArchived), [data.vehicles]);
  const activeVehicle = useMemo(() => activeVehicles.find(v => v.id === data.activeVehicleId) || activeVehicles[0], [activeVehicles, data.activeVehicleId]);
  // Subtle scroll-reveal motion: content remains visible when reduced motion or
  // IntersectionObserver is unavailable, and each page transition is observed.
  useEffect(() => {
    const root = document.querySelector(".main-content");
    if (!root) return;
    const targets = root.querySelectorAll(".overview-hero, .dashboard-section-intro, .stat-card, .panel, .reports-grid > *, .service-item");
    if (!targets.length) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("mw-in-view");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
    targets.forEach((element, index) => {
      element.classList.add("mw-reveal");
      element.style.setProperty("--mw-delay", `${Math.min(index % 5, 4) * 55}ms`);
      observer.observe(element);
    });
    return () => observer.disconnect();
  }, [page, activeVehicle?.id]);
  const fuelEntries = useMemo(() => data.fuel.filter(x => x.vehicleId === activeVehicle?.id && isActive(x)), [data.fuel, activeVehicle?.id]);
  const serviceEntries = useMemo(() => data.service.filter(x => x.vehicleId === activeVehicle?.id && isActive(x)), [data.service, activeVehicle?.id]);
  const transactions = useMemo(() => (data.transactions || []).filter(x => x.vehicleId === activeVehicle?.id && isActive(x)), [data.transactions, activeVehicle?.id]);
  const dailyExpenses = transactions.filter(x => x.type === "Expense" && x.date === today()).reduce((s,x)=>s+Number(x.amount||0),0);
  const dailyIncome = transactions.filter(x => x.type === "Income" && x.date === today()).reduce((s,x)=>s+Number(x.amount||0),0);
  const rows = useMemo(() => mileageRows(fuelEntries), [fuelEntries]);
  const startingOdometer = activeVehicle?.startingOdometer == null || activeVehicle?.startingOdometer === "" ? null : Number(activeVehicle.startingOdometer);
  const latestOdo = Math.max(0, startingOdometer || 0, ...fuelEntries.map(x => Number(x.goTillKm != null && x.goTillKm !== "" ? x.goTillKm : (x.odometer ?? x.filledAtKm ?? 0))), ...serviceEntries.map(x => Number(x.odometer || 0)));
  const validMileageRows = rows.filter(r => r.calculationStatus === "calculated" && r.mileage != null && Number.isFinite(Number(r.mileage)));
  const measuredDistance = validMileageRows.reduce((sum,r) => sum + Math.max(0, Number(r.distance) || 0),0);
  const measuredFuel = validMileageRows.reduce((sum, r) => sum + Math.max(0, Number(r.intervalLitres) || 0), 0);
  const totalDistance = startingOdometer != null && Number.isFinite(startingOdometer)
    ? Math.max(0, latestOdo - startingOdometer)
    : measuredDistance;
  const totalFuel = fuelEntries.reduce((sum,r) => sum + Number(r.litres || 0),0);
  const totalSpend = fuelEntries.reduce((sum,r) => sum + Number(r.amount || 0),0);
  const totalMaintenanceSpend = serviceEntries.reduce((sum,r) => sum + Number(r.cost || 0),0);
  const totalRunningCost = totalSpend + totalMaintenanceSpend;
  const costPerKm = totalDistance > 0 ? totalRunningCost / totalDistance : 0;
  const averageMileage = measuredFuel > 0 ? measuredDistance / measuredFuel : 0;
  const vehicleInsights = useMemo(() => buildVehicleInsights({ rows, fuelEntries, vehicle: activeVehicle, latestOdo }), [rows, fuelEntries, activeVehicle, latestOdo]);
  const currentMonth = today().slice(0,7);
  const monthSpend = fuelEntries.filter(x => x.date?.startsWith(currentMonth)).reduce((s,x) => s + x.amount,0);
  const filteredRows = rows.filter(r => `${r.date} ${r.odometer} ${r.note || ""}`.toLowerCase().includes(query.toLowerCase()) && (period === "All time" || r.date?.slice(0,7) === period)).sort((a,b) => b.date.localeCompare(a.date) || b.odometer-a.odometer);
  const trashCollections = [{ key: "vehicles", label: "Vehicle" }, { key: "fuel", label: "Fuel entry" }, { key: "service", label: "Service record" }, { key: "transactions", label: "Transaction" }, { key: "reminders", label: "Reminder" }];
  const trashItems = trashCollections.flatMap(c => (data[c.key] || []).filter(x => x.isDeleted).map(x => ({ ...x, collection: c.key, recordLabel: c.label }))).sort((a,b) => String(b.deletedAt||"").localeCompare(String(a.deletedAt||"")));
  const dateDiff = date => date ? Math.ceil((new Date(`${date}T00:00:00`).getTime() - new Date(`${today()}T00:00:00`).getTime()) / 86400000) : null;
  const reminderItems = [
    ...(data.reminders || []).filter(r => !r.isDeleted).map(r => {
      const vehicleFuel = data.fuel.filter(f => f.vehicleId === r.vehicleId && !f.isDeleted);
      const vehicleService = data.service.filter(s => s.vehicleId === r.vehicleId && !s.isDeleted);
      const vehicle = data.vehicles.find(v => v.id === r.vehicleId);
      const vehicleOdo = Math.max(0, Number(vehicle?.startingOdometer || 0), ...vehicleFuel.map(f => Number(f.goTillKm || f.odometer || 0)), ...vehicleService.map(s => Number(s.odometer || 0)));
      const dateDelta = dateDiff(r.dueDate);
      const odoDue = Number(r.dueOdometer) > 0 && vehicleOdo >= Number(r.dueOdometer);
      const odoNear = Number(r.dueOdometer) > 0 && vehicleOdo >= Number(r.dueOdometer) - 500;
      return { ...r, kind: "Custom", status: r.isCompleted ? "Completed" : odoDue || (dateDelta != null && dateDelta < 0) ? "Overdue" : odoNear || (dateDelta != null && dateDelta <= 7) ? "Due soon" : "Upcoming" };
    }),
    ...data.vehicles.filter(v => !v.isDeleted && !v.isArchived).flatMap(v => [
      ...(v.insuranceExpiry ? [{ id: `insurance-${v.id}`, title: "Insurance renewal", dueDate: v.insuranceExpiry, vehicleId: v.id, kind: "Insurance" }] : []),
      ...(v.pucExpiry ? [{ id: `puc-${v.id}`, title: "PUC renewal", dueDate: v.pucExpiry, vehicleId: v.id, kind: "PUC" }] : [])
    ]).map(r => ({ ...r, status: dateDiff(r.dueDate) < 0 ? "Overdue" : dateDiff(r.dueDate) <= 30 ? "Due soon" : "Upcoming" })),
    ...data.service.filter(s => !s.isDeleted && s.nextServiceDate).map(s => ({ id: `service-date-${s.id}`, title: `Next service · ${s.serviceType || "Maintenance"}`, dueDate: s.nextServiceDate, vehicleId: s.vehicleId, kind: "Service", status: dateDiff(s.nextServiceDate) < 0 ? "Overdue" : dateDiff(s.nextServiceDate) <= 14 ? "Due soon" : "Upcoming" })),
    ...data.service.filter(s => !s.isDeleted && Number(s.nextServiceOdometer) > 0).flatMap(s => {
      const vf = data.fuel.filter(f => f.vehicleId === s.vehicleId && !f.isDeleted);
      const vs = data.service.filter(x => x.vehicleId === s.vehicleId && !x.isDeleted);
      const odo = Math.max(0, ...vf.map(f => Number(f.goTillKm || f.odometer || 0)), ...vs.map(x => Number(x.odometer || 0)));
      return odo >= Number(s.nextServiceOdometer) - 500 ? [{ id: `service-odo-${s.id}`, title: `Service due near ${Number(s.nextServiceOdometer).toLocaleString("en-IN")} km`, vehicleId: s.vehicleId, kind: "Odometer", status: odo >= Number(s.nextServiceOdometer) ? "Overdue" : "Due soon" }] : [];
    }),
    ...(data.transactions || []).filter(t => !t.isDeleted && t.recurring && t.recurring !== "None" && t.date).map(t => {
      const d = new Date(`${t.date}T00:00:00`), now = new Date(`${today()}T00:00:00`);
      while (d <= now) { if (t.recurring === "Weekly") d.setDate(d.getDate()+7); else if (t.recurring === "Monthly") d.setMonth(d.getMonth()+1); else d.setFullYear(d.getFullYear()+1); }
      const due = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
      return { id:`recurring-${t.id}`, title:`${t.type}: ${t.category} · ${currency(t.amount)}`, dueDate:due, vehicleId:t.vehicleId, kind:"Recurring transaction", status:dateDiff(due)<=7?"Due soon":"Upcoming" };
    })
  ];
  const monthlyBudget = Number(data.budgets?.[activeVehicle?.id] || data.settings?.monthlyBudget || 0);
  useEffect(() => { setBudgetInput(""); }, [activeVehicle?.id]);
  const monthTotalSpend = fuelEntries.filter(x => x.date?.startsWith(currentMonth)).reduce((s,x)=>s+Number(x.amount||0),0) + serviceEntries.filter(x => x.date?.startsWith(currentMonth)).reduce((s,x)=>s+Number(x.cost||0),0) + transactions.filter(x => x.type === "Expense" && x.date?.startsWith(currentMonth)).reduce((s,x)=>s+Number(x.amount||0),0);

  const saveFuel = entry => {
    const otherEntries = data.fuel.filter(x => x.vehicleId === activeVehicle?.id && x.id !== entry.id && !x.isDeleted);
    const ordered = [...otherEntries, entry].sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")) || Number(a.filledAtKm ?? a.odometer ?? 0) - Number(b.filledAtKm ?? b.odometer ?? 0));
    for (let index = 1; index < ordered.length; index += 1) {
      const previousKm = Number(ordered[index - 1].filledAtKm ?? ordered[index - 1].odometer ?? 0);
      const currentKm = Number(ordered[index].filledAtKm ?? ordered[index].odometer ?? 0);
      if (!Number.isFinite(currentKm) || currentKm < previousKm) {
        setToast("Odometer readings must not decrease over time. Check the date and reading.");
        return;
      }
      if (currentKm === previousKm && String(ordered[index].date || "") === String(ordered[index - 1].date || "")) {
        setToast("A fuel entry with this date and odometer reading already exists.");
        return;
      }
    }
    if (![entry.amount, entry.pricePerLitre, entry.litres].every(value => Number.isFinite(Number(value)) && Number(value) > 0)
      || !Number.isFinite(Number(entry.filledAtKm)) || Number(entry.filledAtKm) < 0) {
      setToast("Enter valid fuel, price and a non-negative odometer reading.");
      return;
    }
    setData(p => ({
      ...p,
      fuel: p.fuel.some(x => x.id === entry.id)
        ? p.fuel.map(x => x.id === entry.id ? { ...entry, vehicleId: activeVehicle.id, isDeleted: false } : x)
        : [...p.fuel, { ...entry, vehicleId: activeVehicle.id, isDeleted: false }]
    }));
    setFuelModal(null);
    setToast("Fuel entry saved");
  };
  const saveTransaction = entry => { setData(p => ({ ...p, transactions: (p.transactions || []).some(x => x.id === entry.id) ? p.transactions.map(x => x.id === entry.id ? { ...entry, vehicleId: activeVehicle.id, isDeleted: false } : x) : [...(p.transactions || []), { ...entry, vehicleId: activeVehicle.id, isDeleted: false }] })); setTransactionModal(null); setToast("Transaction saved"); };
  const softDelete = (collection, id, label) => {
    lastDeletedRef.current = { collection, id };
    setData(p => ({ ...p, [collection]: (p[collection] || []).map(x => x.id === id ? markDeleted(x, user.email) : x) }));
    setToast(`${label} moved to Trash`);
  };
  const removeTransaction = id => softDelete("transactions", id, "Transaction");
  const saveService = async entry => {
    const existing = data.service.find(record => record.id === entry.id);
    const saved = { ...(existing || {}), ...entry, vehicleId: activeVehicle.id, isDeleted: false };
    const file = saved.attachmentFile;
    delete saved.attachmentFile;
    let oldAttachmentPath = null;

    if (file) {
      if (!storage) {
        alert("Firebase Storage is not configured. The existing attachment will be kept.");
      } else {
        try {
          const detectedContentType = await validateInvoiceFile(file);
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const path = `users/${user.uid}/roadlog/vehicles/${activeVehicle.id}/service/${saved.id}/${Date.now()}-${safeName}`;
          const uploaded = await uploadBytes(storageRef(storage, path), file, {
            contentType: detectedContentType,
            customMetadata: { ownerUid: user.uid, recordId: saved.id }
          });
          saved.attachmentUrl = await getDownloadURL(uploaded.ref);
          saved.attachmentPath = path;
          saved.attachmentName = file.name;
          oldAttachmentPath = existing?.attachmentPath || null;
        } catch (error) {
          alert(`Invoice upload failed: ${error.message}. The service record will be saved with its previous attachment, if any.`);
        }
      }
    }

    setData(p => ({
      ...p,
      service: p.service.some(x => x.id === saved.id)
        ? p.service.map(x => x.id === saved.id ? saved : x)
        : [...p.service, saved]
    }));
    if (oldAttachmentPath) pendingAttachmentDeletesRef.current.add(oldAttachmentPath);
    setServiceModal(null);
    setToast("Service record saved");
  };
  const saveVehicle = vehicle => {
    setData(p => ({ ...p, vehicles: p.vehicles.some(v => v.id === vehicle.id) ? p.vehicles.map(v => v.id === vehicle.id ? { ...vehicle, isDeleted: false, isArchived: false } : v) : [...p.vehicles, { ...vehicle, isDeleted: false, isArchived: false }], activeVehicleId: vehicle.id }));
    setVehicleModal(null); setPage("Overview"); setToast(vehicleModal?.id ? "Vehicle details updated" : "Vehicle added successfully");
  };
  const switchVehicle = id => { setData(p => ({ ...p, activeVehicleId: id })); setQuery(""); setPeriod("All time"); setPage("Overview"); };
  const deleteVehicle = id => {
    const vehicle = data.vehicles.find(v => v.id === id);
    if (!vehicle || !confirm(`Move ${vehicle.name} to Trash? Its fuel, service and ledger records will be kept and restored with it.`)) return;
    lastDeletedRef.current = { collection: "vehicles", id };
    setData(p => ({ ...p, vehicles: p.vehicles.map(v => v.id === id ? markDeleted(v, user.email) : v), activeVehicleId: p.activeVehicleId === id ? (p.vehicles.find(v => v.id !== id && !v.isDeleted && !v.isArchived)?.id || null) : p.activeVehicleId }));
    setToast("Vehicle moved to Trash");
  };
  const archiveVehicle = id => {
    const vehicle = data.vehicles.find(v => v.id === id);
    if (!vehicle || !confirm(`${vehicle.isArchived ? "Unarchive" : "Archive"} ${vehicle.name}? Archived vehicles are hidden from active lists but their records are preserved.`)) return;
    setData(p => ({ ...p, vehicles: p.vehicles.map(v => v.id === id ? { ...v, isArchived: !v.isArchived } : v), activeVehicleId: p.activeVehicleId === id && !vehicle.isArchived ? (p.vehicles.find(v => v.id !== id && !v.isDeleted && !v.isArchived)?.id || null) : p.activeVehicleId }));
    setToast(vehicle.isArchived ? "Vehicle unarchived" : "Vehicle archived");
  };
  const removeFuel = id => softDelete("fuel", id, "Fuel entry");
  const removeService = id => softDelete("service", id, "Service record");
  const deleteAttachments = records => {
    records.filter(record => record?.attachmentPath).forEach(record => {
      pendingAttachmentDeletesRef.current.add(record.attachmentPath);
    });
  };
  const restoreRecord = (collection, id) => {
    setData(p => ({ ...p, [collection]: (p[collection] || []).map(x => x.id === id ? { ...x, isDeleted: false, deletedAt: null, deletedBy: null } : x), ...(collection === "vehicles" ? { activeVehicleId: p.activeVehicleId || id } : {}) }));
    setToast("Record restored");
  };
  const undoLastDelete = () => {
    const last = lastDeletedRef.current;
    if (!last) return;
    restoreRecord(last.collection, last.id);
    lastDeletedRef.current = null;
  };
  const permanentlyDelete = (collection, id) => {
    if (!confirm("Permanently delete this record? This cannot be undone.")) return;
    if (collection === "service") deleteAttachments(data.service.filter(x => x.id === id));
    if (collection === "vehicles") deleteAttachments(data.service.filter(x => x.vehicleId === id));
    setData(p => {
      if (collection === "vehicles") return { ...p, vehicles: p.vehicles.filter(x => x.id !== id), fuel: p.fuel.filter(x => x.vehicleId !== id), service: p.service.filter(x => x.vehicleId !== id), transactions: p.transactions.filter(x => x.vehicleId !== id), reminders: p.reminders.filter(x => x.vehicleId !== id), activeVehicleId: p.activeVehicleId === id ? (p.vehicles.find(v => v.id !== id && !v.isDeleted && !v.isArchived)?.id || null) : p.activeVehicleId };
      return { ...p, [collection]: (p[collection] || []).filter(x => x.id !== id) };
    });
    setToast("Record permanently deleted");
  };
  const emptyTrash = () => {
    const deletedVehicleIds = data.vehicles.filter(v => v.isDeleted).map(v => v.id);
    const collections = ["vehicles", "fuel", "service", "transactions", "reminders"];
    const count = collections.reduce((n, key) => n + (data[key] || []).filter(x => x.isDeleted).length, 0);
    if (!count || !confirm(`Permanently delete ${count} item(s) from Trash? This cannot be undone.`)) return;
    deleteAttachments(data.service.filter(x => x.isDeleted || deletedVehicleIds.includes(x.vehicleId)));
    setData(p => ({
      ...p,
      vehicles: p.vehicles.filter(x => !x.isDeleted),
      fuel: p.fuel.filter(x => !x.isDeleted && !deletedVehicleIds.includes(x.vehicleId)),
      service: p.service.filter(x => !x.isDeleted && !deletedVehicleIds.includes(x.vehicleId)),
      transactions: p.transactions.filter(x => !x.isDeleted && !deletedVehicleIds.includes(x.vehicleId)),
      reminders: p.reminders.filter(x => !x.isDeleted && !deletedVehicleIds.includes(x.vehicleId)),
      activeVehicleId: deletedVehicleIds.includes(p.activeVehicleId) ? (p.vehicles.find(v => !v.isDeleted && !v.isArchived)?.id || null) : p.activeVehicleId
    }));
    setToast("Trash emptied");
  };
  const saveReminder = e => {
    e.preventDefault();
    if (!reminderForm.title.trim()) return;
    const reminder = { ...reminderForm, id: uid(), vehicleId: reminderForm.vehicleId || activeVehicle?.id || null, isCompleted: false, createdAt: new Date().toISOString(), isDeleted: false };
    setData(p => ({ ...p, reminders: [...(p.reminders || []), reminder] }));
    setReminderModal(false); setReminderForm({ title: "", dueDate: today(), dueOdometer: "", vehicleId: activeVehicle?.id || "", notes: "" }); setToast("Reminder created");
  };
  const completeReminder = id => { setData(p => ({ ...p, reminders: p.reminders.map(r => r.id === id ? { ...r, isCompleted: true, completedAt: new Date().toISOString() } : r) })); setToast("Reminder completed"); };
  const snoozeReminder = id => {
    const next = new Date(`${today()}T00:00:00`); next.setDate(next.getDate()+7);
    const dueDate = `${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,"0")}-${String(next.getDate()).padStart(2,"0")}`;
    setData(p => ({ ...p, reminders: p.reminders.map(r => r.id === id ? { ...r, dueDate, dueOdometer: Number(r.dueOdometer) > 0 ? Number(r.dueOdometer) + 500 : r.dueOdometer, snoozedAt: new Date().toISOString() } : r) }));
    setToast("Reminder snoozed for 7 days");
  };
  const addCustomCategory = () => {
    const value = categoryInput.trim();
    if (!value) return;
    const existing = data.customCategories?.[categoryType] || [];
    if (existing.some(x => x.toLowerCase() === value.toLowerCase())) { setToast("Category already exists"); return; }
    setData(p => ({ ...p, customCategories: { ...(p.customCategories || {}), [categoryType]: [...existing, value] } }));
    setCategoryInput(""); setToast("Custom category added");
  };
  const updateBudget = () => {
    const amount = Number(budgetInput);
    if (!Number.isFinite(amount) || amount < 0) return;
    setData(p => ({ ...p, budgets: { ...(p.budgets || {}), [activeVehicle?.id || "general"]: amount } }));
    setToast("Monthly budget updated");
  };
  const exportBackup = () => {
    const payload = { app: "Milewise", schemaVersion: 2, exportedAt: new Date().toISOString(), data };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `roadlog-backup-${today()}.json`; a.click(); URL.revokeObjectURL(url);
    setToast("Backup downloaded");
  };
  const importBackup = async file => {
    if (!file) return;
    try {
      const raw = await readAndValidateBackup(file);
      const candidate = normalizeData(raw);
      if (!confirm("Import this backup and replace the current Milewise dataset? Download a backup first if you want to keep the current data.")) return;
      conflictRef.current = false;
      localDirtyRef.current = true;
      setData(candidate);
      setPage("Overview");
      setToast("Backup validated and queued for cloud sync");
    } catch (error) { alert(`Could not import backup: ${error.message}`); }
    finally { if (backupInputRef.current) backupInputRef.current.value = ""; }
  };
  const exportCSV = () => {
    const header = ["Vehicle","Date","Odometer (km)","Amount (INR)","Price per litre","Litres","Distance since previous (km)","Mileage (km/L)","Full tank","Fuel station","Notes"];
    const lines = [header, ...rows.map(r => [activeVehicle.name,r.date,r.odometer,r.amount,r.pricePerLitre,number(r.litres,3),r.distance ?? "",r.mileage == null ? "" : number(r.mileage,2),r.fullTank ? "Yes" : "No",r.station || "",r.note || ""])].map(line => line.map(csvSafeCell).join(","));
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {type:"text/csv;charset=utf-8;"}); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href=url; a.download=`${activeVehicle.name.toLowerCase().replace(/[^a-z0-9]+/g,"-")}-fuel-history.csv`; a.click(); URL.revokeObjectURL(url);
  };
  const downloadCSV = (filename, header, records) => {
    const lines = [header, ...records].map(row => row.map(csvSafeCell).join(","));
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
  };
  const exportMaintenanceCSV = () => downloadCSV(`${activeVehicle.name}-maintenance.csv`, ["Date","Vehicle","Odometer km","Service type","Workshop","Cost INR","Labour INR","Parts INR","Work","Parts","Next service date","Next service km","Invoice","Notes"], serviceEntries.map(s => [s.date,activeVehicle.name,s.odometer,s.serviceType,s.workshop,s.cost,s.labourCost,s.partsCost,(s.workItems||[]).join("; "),(s.partsItems||[]).join("; "),s.nextServiceDate,s.nextServiceOdometer,s.invoiceNumber,s.note]));
  const exportLedgerCSV = () => downloadCSV(`${activeVehicle.name}-ledger.csv`, ["Date","Type","Category","Description","Payment mode","Amount INR","Recurring"], transactions.map(t => [t.date,t.type,t.category,t.description,t.paymentMode,t.amount,t.recurring]));
  const nav = [{name:"Overview",icon:Gauge},{name:"Fuel history",icon:Fuel},{name:"Maintenance",icon:Wrench},{name:"Daily ledger",icon:CalendarDays},{name:"Reports",icon:Activity},{name:"Vehicles",icon:CarFront},{name:"Reminders",icon:CalendarDays},{name:"Notifications",icon:Bell},{name:"Trash",icon:Trash2},{name:"Settings",icon:Settings2}];

  if (!activeVehicle) {
    return <div className="app-shell empty-dashboard" data-theme={theme}>
      <header className="topbar">
        <a className="brand" href="#" onClick={e => e.preventDefault()}>
          <span className="brand-mark"><Fuel size={19}/></span>
          <span>MILEWISE<small>VEHICLE COMPANION</small></span>
        </a>
        <div className="top-actions">
          <span className={`sync-indicator ${syncStatus === "Offline" ? "sync-offline" : ""}`}><Cloud size={14}/>{syncStatus}</span>
          <span className="account-chip">{user.email}</span>
          <button className="icon-button" onClick={() => auth && signOut(auth)} title="Sign out" aria-label="Sign out"><LogOut size={17}/></button>
          <span className="vehicle-chip">Your garage is empty</span>
          <button className="icon-button empty-theme-toggle" onClick={() => setTheme(current => current === "dark" ? "light" : "dark")} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>{theme === "dark" ? <Sun size={17}/> : <Moon size={17}/>}</button>
          <button className="button button-primary" onClick={() => setVehicleModal({})}><Plus size={16}/> Add your first vehicle</button>
        </div>
      </header>
      <main className="empty-dashboard-main">
        <section className="empty-dashboard-card">
          <div className="empty-dashboard-icon"><Bike size={30}/></div>
          <div className="eyebrow">YOUR GARAGE · READY WHEN YOU ARE</div>
          <h1>Your dashboard starts here.</h1>
          <p>No sample vehicles, fuel entries or service records have been added. Create a vehicle profile to start tracking your own mileage and expenses.</p>
          <button className="button button-primary empty-dashboard-cta" onClick={() => setVehicleModal({})}><Plus size={17}/> Add your first vehicle</button>
          {trashItems.filter(x=>x.collection==="vehicles").length>0&&<div className="empty-trash-recovery"><strong>Have a deleted vehicle?</strong>{trashItems.filter(x=>x.collection==="vehicles").map(v=><button className="button button-outline" key={v.id} onClick={()=>restoreRecord("vehicles",v.id)}><RotateCcw size={14}/> Restore {v.name}</button>)}</div>}
          {data.vehicles.some(v=>!v.isDeleted&&v.isArchived)&&<div className="empty-trash-recovery"><strong>Archived vehicles</strong>{data.vehicles.filter(v=>!v.isDeleted&&v.isArchived).map(v=><button className="button button-outline" key={v.id} onClick={()=>archiveVehicle(v.id)}><RotateCcw size={14}/> Unarchive {v.name}</button>)}</div>}
          <div className="empty-dashboard-points">
            <span><Fuel size={15}/> Fuel history</span>
            <span><Gauge size={15}/> Mileage insights</span>
            <span><Wrench size={15}/> Maintenance log</span>
          </div>
        </section>
        <footer className="footer"><span>MILEWISE <span className="footer-muted">· Personal vehicle records</span></span><span>Cloud storage · Synced to your account</span></footer>
      </main>
      {vehicleModal && <Modal title="Add new vehicle" onClose={() => setVehicleModal(null)} wide>
        <VehicleForm key="new-vehicle-empty" initial={null} onSave={saveVehicle} onClose={() => setVehicleModal(null)}/>
      </Modal>}
      {toast && <div className="toast"><Check size={16}/>{toast}</div>}
    </div>;
  }

  return <div className={`app-shell roadlog-layout ${sidebarCollapsed ? "sidebar-collapsed" : ""}`} data-theme={theme}>
    <aside className={`side-nav ${mobileMenu ? "side-nav-mobile-open" : ""}`}>
      <div className="side-brand-row">
        <a className="brand" href="#" onClick={e => {e.preventDefault();setPage("Overview");}}><span className="brand-mark"><Fuel size={19}/></span><span className="brand-copy">MILEWISE<small>VEHICLE COMPANION</small></span></a>
        <button className="icon-button sidebar-collapse" onClick={()=>setSidebarCollapsed(v=>!v)} title={sidebarCollapsed?"Expand sidebar":"Collapse sidebar"} aria-label="Toggle sidebar">{sidebarCollapsed?<PanelLeftOpen size={18}/>:<PanelLeftClose size={18}/>}</button>
      </div>
      <nav className="side-links" aria-label="Main navigation">
        <div className="side-nav-group">
          <div className="side-section-label">YOUR WORKSPACE</div>
          {nav.filter(item => ["Overview", "Fuel history", "Maintenance", "Daily ledger", "Reports"].includes(item.name)).map(item => <button key={item.name} title={sidebarCollapsed?item.name:undefined} aria-current={page===item.name?"page":undefined} className={`side-link ${page===item.name?"active":""}`} onClick={() => {setPage(item.name);setMobileMenu(false);}}><item.icon size={18}/><span>{item.name}</span>{page===item.name&&<i/>}</button>)}
        </div>
        <div className="side-nav-group">
          <div className="side-section-label">MANAGE & SETTINGS</div>
          {nav.filter(item => ["Vehicles", "Reminders", "Notifications", "Trash", "Settings"].includes(item.name)).map(item => <button key={item.name} title={sidebarCollapsed?item.name:undefined} aria-current={page===item.name?"page":undefined} className={`side-link ${page===item.name?"active":""}`} onClick={() => {setPage(item.name);setMobileMenu(false);}}><item.icon size={18}/><span>{item.name}</span>{page===item.name&&<i/>}</button>)}
        </div>
      </nav>
      <div className="sidebar-bottom-note">
        <ShieldCheck size={15}/><span>Private vehicle records</span>
      </div>
    </aside>
    {mobileMenu && <button className="sidebar-scrim" aria-label="Close navigation" onClick={()=>setMobileMenu(false)}/>}
    <div className="main-stage">
      <header className="workspace-header">
        <div className="workspace-left"><button className="icon-button mobile-toggle" onClick={()=>setMobileMenu(v=>!v)} aria-label="Open navigation"><Menu size={20}/></button><div><span className="header-kicker">MILEWISE WORKSPACE</span><strong>{page}</strong></div></div>
        <div className="workspace-actions">
          <label className="vehicle-select-wrap"><CarFront size={15}/><select aria-label="Select active vehicle" value={activeVehicle?.id || ""} onChange={e => switchVehicle(e.target.value)}>{activeVehicles.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
          <span className={`sync-indicator ${syncStatus.includes("Offline") || syncStatus.includes("Conflict") ? "sync-offline" : ""}`} title={`Cloud status: ${syncStatus}`}><Cloud size={14}/><span>{syncStatus}</span></span>
          {syncStatus.includes("Conflict") && <button className="button button-outline" onClick={() => window.location.reload()} title="Reload the latest cloud version">Reload cloud copy</button>}
          <button className="icon-button header-theme-toggle" type="button" onClick={() => setTheme(current => current === "dark" ? "light" : "dark")} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>{theme === "dark" ? <Sun size={17}/> : <Moon size={17}/>}</button>
          <button className="button button-primary top-add" onClick={() => setFuelModal({})}><Plus size={16}/><span>Add fuel</span></button>
          <button className="icon-button header-logout" onClick={() => signOut(auth)} title="Sign out" aria-label="Sign out"><LogOut size={17}/></button>
        </div>
      </header>
      <main className="main-content">
      <div className="page-heading"><div><div className="eyebrow">VEHICLE / {page.toUpperCase()}</div><h1>{page === "Overview" ? "Fuel & mileage overview" : page}</h1><p>{page === "Vehicles" ? "Manage your vehicles and keep their records independent." : `Tracking ${activeVehicle?.name || "your vehicle"} — every kilometre, litre and service.`}</p></div><div className="heading-date"><CalendarDays size={16}/>{new Date().toLocaleDateString("en-IN",{weekday:"short",day:"2-digit",month:"short",year:"numeric"})}</div></div>

      {page === "Overview" && <>
        <section className="overview-hero" aria-label="Current vehicle overview">
          <div className="overview-hero-copy">
            <span className="overview-hero-eyebrow"><span className="hero-live-dot"/> CURRENT VEHICLE</span>
            <h2>{activeVehicle.name}</h2>
            <p>{activeVehicle.registration || "Registration not added"} <span>·</span> {(activeVehicle.fuelType || "Fuel").toUpperCase()} <span>·</span> {(activeVehicle.type || "Vehicle").toUpperCase()}</p>
            <div className="overview-hero-reading"><span>Latest odometer</span><strong>{latestOdo ? number(latestOdo, 0) : "—"}<small> km</small></strong></div>
          </div>
          <div className="overview-hero-actions">
            <button className="hero-action-primary" onClick={() => setFuelModal({})}><Fuel size={17}/> Add fuel entry <ArrowRight size={15}/></button>
            <button className="hero-action-secondary" onClick={() => setServiceModal({})}><Wrench size={16}/> Log maintenance</button>
            <span className="hero-sync-note"><Cloud size={14}/> {syncStatus}</span>
          </div>
          <div className="overview-hero-decoration" aria-hidden="true"><Gauge size={150}/></div>
        </section>
        <div className="dashboard-section-intro"><div><span className="dashboard-section-kicker">AT A GLANCE</span><h2>Your vehicle performance</h2><p>A clear view of distance, fuel, spend and running costs.</p></div><span className="dashboard-period"><CalendarDays size={14}/> All recorded activity</span></div>
        <section className="stats-grid"><StatCard label="TOTAL DISTANCE" value={`${number(totalDistance,0)} km`} detail={startingOdometer != null ? `Since starting reading ${number(startingOdometer,0)} km` : "Calculated from completed fuel intervals"} icon={Activity}/><StatCard label="AVERAGE MILEAGE" value={averageMileage?`${number(averageMileage,2)} km/L`:"—"} detail="Distance ÷ fuel filled" icon={Gauge} accent/><StatCard label="TOTAL FUEL COST" value={currency(totalSpend)} detail={`${number(totalFuel,2)} litres recorded`} icon={Fuel}/><StatCard label="THIS MONTH" value={currency(monthSpend)} detail="Fuel expenditure" icon={CalendarDays}/><StatCard label="TODAY INCOME" value={currency(dailyIncome)} detail="Today’s recorded income" icon={Activity}/><StatCard label="TODAY EXPENSE" value={currency(dailyExpenses)} detail="Today’s recorded expenses" icon={Wrench}/><StatCard label="MAINTENANCE COST" value={currency(totalMaintenanceSpend)} detail={`${serviceEntries.length} service visits`} icon={Settings2}/><StatCard label="RUNNING COST / KM" value={costPerKm?`${currency(costPerKm)}/km`:"—"} detail="Fuel + maintenance ÷ tracked distance" icon={TrendingUp}/></section>
        <div className="dashboard-section-intro dashboard-section-intro-compact"><div><span className="dashboard-section-kicker">INSIGHTS</span><h2>Understand your running costs</h2><p>Summaries and estimates calculated from your saved records.</p></div></div>
        <section className="insights-grid" aria-label="Vehicle summary and predictions">
          <article className="panel insight-panel">
            <div className="panel-heading"><div><h2>Vehicle running summary</h2><p>Totals calculated from this vehicle's saved records</p></div><span className="panel-icon"><Activity size={17}/></span></div>
            <div className="insight-metrics">
              <div><span>Tracking started at</span><strong>{startingOdometer != null ? `${number(startingOdometer,0)} km` : "Not set"}</strong></div>
              <div><span>Current odometer</span><strong>{latestOdo ? `${number(latestOdo,0)} km` : "No reading"}</strong></div>
              <div><span>Distance tracked</span><strong>{number(totalDistance,0)} km</strong></div>
              <div><span>Fuel recorded</span><strong>{number(totalFuel,2)} L</strong></div>
              <div><span>Fuel spend</span><strong>{currency(totalSpend)}</strong></div>
              <div><span>Maintenance spend</span><strong>{currency(totalMaintenanceSpend)}</strong></div>
              <div><span>Completed mileage intervals</span><strong>{vehicleInsights.completedIntervals}</strong></div>
              <div><span>Average verified mileage</span><strong>{averageMileage > 0 ? `${number(averageMileage,2)} km/L` : "Awaiting full-tank data"}</strong></div>
            </div>
          </article>
          <article className="panel insight-panel prediction-panel">
            <div className="panel-heading"><div><h2>Usage & cost predictions</h2><p>Estimates based on your recorded driving and fuel history</p></div><span className="panel-icon"><TrendingUp size={17}/></span></div>
            <div className="prediction-list">
              <div className="prediction-item"><span>Estimated range on a full tank</span><strong>{vehicleInsights.rangeReady ? `${number(vehicleInsights.estimatedFullTankRange,0)} km` : "Need tank capacity + mileage"}</strong><small>{vehicleInsights.rangeReady ? `Using ${number(vehicleInsights.recentMileage,2)} km/L and ${number(Number(activeVehicle.tankCapacity),1)} L capacity` : "Add tank capacity and at least one completed full-tank interval."}</small></div>
              <div className="prediction-item"><span>Estimated fuel cost per 100 km</span><strong>{vehicleInsights.costPer100Km > 0 ? currency(vehicleInsights.costPer100Km) : "Not enough data"}</strong><small>Uses your recorded average fuel price and recent verified mileage.</small></div>
              <div className="prediction-item"><span>Projected monthly fuel spend</span><strong>{vehicleInsights.spendPredictionReady ? currency(vehicleInsights.monthlyFuelSpend) : "Building your estimate"}</strong><small>{vehicleInsights.spendPredictionReady ? `Based on the latest ${vehicleInsights.monthlySpendBasis} days of fuel entries; actual usage may vary.` : "Record fuel expenses over at least 14 days to build a more useful estimate."}</small></div>
              <div className={`prediction-confidence ${vehicleInsights.predictionReady ? "confidence-ready" : ""}`}>{vehicleInsights.predictionReady ? "Estimate confidence: based on at least two completed mileage intervals." : `More data needed: ${vehicleInsights.completedIntervals} completed mileage interval(s) recorded.`}</div>
            </div>
          </article>
        </section>
        {monthlyBudget>0&&<section className="panel budget-overview"><div><span>MONTHLY RUNNING COST</span><strong>{currency(monthTotalSpend)} / {currency(monthlyBudget)}</strong></div><div className="budget-progress"><i style={{width:`${Math.min(100,monthTotalSpend/monthlyBudget*100)}%`}}/></div><small>{currency(Math.max(0,monthlyBudget-monthTotalSpend))} remaining this month</small></section>}
        <section className="overview-grid"><article className="panel mileage-panel"><div className="panel-heading"><div><h2>Mileage performance</h2><p>Tank-to-tank fuel efficiency</p></div><span className="panel-icon"><Activity size={17}/></span></div><MileageChart rows={rows}/></article><article className="panel vehicle-panel"><div className="panel-heading"><div><h2>Vehicle summary</h2><p>Your selected vehicle details</p></div><button className="icon-button" onClick={() => setVehicleModal(activeVehicle)} aria-label="Edit current vehicle"><Pencil size={16}/></button></div><div className="vehicle-name">{activeVehicle.name}</div><div className="vehicle-sub">{activeVehicle.fuelType.toUpperCase()} · {(activeVehicle.type || "VEHICLE").toUpperCase()}</div><div className="vehicle-data"><div><span>Registration</span><strong>{activeVehicle.registration || "Not added"}</strong></div><div><span>Reading started from</span><strong>{startingOdometer != null ? `${number(startingOdometer,0)} km` : "Not set"}</strong></div><div><span>Latest odometer</span><strong>{latestOdo?`${latestOdo.toLocaleString("en-IN")} km`:"Not set"}</strong></div><div><span>Fuel entries</span><strong>{fuelEntries.length}</strong></div><div><span>Service records</span><strong>{serviceEntries.length}</strong></div></div><button className="text-button" onClick={() => setVehicleModal(activeVehicle)}>Edit vehicle details <ChevronRight size={15}/></button></article></section>
        <section className="dashboard-chart-grid"><article className="panel chart-panel"><div className="panel-heading"><div><h2>Monthly fuel cost trend</h2><p>Line chart · recorded fuel expenditure</p></div><span className="chart-tag">6 MONTHS</span></div><MonthlyTrendChart fuelEntries={fuelEntries}/></article><article className="panel chart-panel"><div className="panel-heading"><div><h2>Cash flow overview</h2><p>Income and expenses for selected vehicle</p></div><span className="panel-icon"><Wallet size={17}/></span></div><IncomeExpenseChart transactions={transactions}/></article></section>
        <section className="panel table-panel spend-overview"><div className="panel-heading"><div><h2>Monthly fuel spending</h2><p>Last six recorded months</p></div></div><FuelSpendChart rows={fuelEntries}/></section>
        <section className="panel table-panel"><div className="panel-heading"><div><h2>Recent fuel entries</h2><p>Latest activity for {activeVehicle.name}</p></div><button className="text-button" onClick={() => setPage("Fuel history")}>View all <ChevronRight size={15}/></button></div><FuelTable rows={[...rows].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5)} onEdit={setFuelModal} onDelete={removeFuel}/></section>
      </>}

      {page === "Fuel history" && <section className="panel table-panel full-panel"><div className="toolbar"><div><h2>Fuel history</h2><p>{activeVehicle.name} · Mileage is finalized between full-tank fills; partial fills are included in the interval</p></div><button className="button button-primary" onClick={() => setFuelModal({})}><Plus size={16}/> Add entry</button></div><div className="filter-row"><div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search date, odometer or notes"/></div><select value={period} onChange={e=>setPeriod(e.target.value)}><option>All time</option>{[...new Set(fuelEntries.map(x=>x.date?.slice(0,7)).filter(Boolean))].sort().reverse().map(m=><option key={m} value={m}>{new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN",{month:"long",year:"numeric"})}</option>)}</select><button className="button button-outline" onClick={exportCSV}><Download size={16}/> Export CSV</button></div><FuelTable rows={filteredRows} onEdit={setFuelModal} onDelete={removeFuel}/></section>}

      {page === "Maintenance" && <section className="panel table-panel full-panel"><div className="toolbar"><div><h2>Maintenance records</h2><p>{activeVehicle.name} · Service visits, parts and costs</p></div><div className="toolbar-actions"><button className="button button-outline" onClick={exportMaintenanceCSV}><Download size={15}/> Export CSV</button><button className="button button-primary" onClick={() => setServiceModal({})}><Plus size={16}/> Add service</button></div></div>{serviceEntries.length?<div className="service-list">{[...serviceEntries].sort((a,b)=>b.date.localeCompare(a.date)).map(s=><article className="service-item" key={s.id}><div className="service-icon"><Wrench size={18}/></div><div className="service-main"><div className="service-title-row"><strong>{s.serviceType||"Vehicle service"}</strong><span>{dateLabel(s.date)}</span></div><div className="service-meta">{Number(s.odometer).toLocaleString("en-IN")} km · {s.cost?currency(s.cost):"Cost not recorded"}{s.workshop?` · ${s.workshop}`:""}</div>{(s.labourCost||s.partsCost||s.invoiceNumber)&&<small className="service-extra-meta">{s.labourCost?`Labour ${currency(s.labourCost)} · `:""}{s.partsCost?`Parts ${currency(s.partsCost)} · `:""}{s.invoiceNumber?`Invoice ${s.invoiceNumber}`:""}</small>}{s.attachmentUrl&&<a className="service-attachment-link" href={s.attachmentUrl} target="_blank" rel="noreferrer"><Download size={13}/> View invoice · {s.attachmentName||"Attachment"}</a>}{(Array.isArray(s.workItems)&&s.workItems.length>0)&&<div className="service-record-group"><span>WORK</span><div>{s.workItems.map(x=><em className="record-work-chip" key={x}>{x}</em>)}</div></div>}{(Array.isArray(s.partsItems)&&s.partsItems.length>0)&&<div className="service-record-group"><span>PARTS</span><div>{s.partsItems.map(x=><em className="record-part-chip" key={x}>{x}</em>)}</div></div>}{!s.workItems?.length&&!s.partsItems?.length&&<p>{s.items||"No parts or work details added."}</p>}{s.note&&<small>{s.note}</small>}</div><div className="row-actions"><button className="icon-button" onClick={()=>setServiceModal(s)} aria-label="Edit service"><Pencil size={16}/></button><button className="icon-button danger" onClick={()=>removeService(s.id)} aria-label="Delete service"><Trash2 size={16}/></button></div></article>)}</div>:<EmptyState title="No maintenance records" detail="Add your first service record for this vehicle."/>}</section>}

      {page === "Daily ledger" && <section className="panel table-panel full-panel"><div className="toolbar"><div><h2>Daily income & expenses</h2><p>Track personal and vehicle-related cash flow for {activeVehicle.name}</p></div><div className="toolbar-actions"><button className="button button-outline" onClick={exportLedgerCSV}><Download size={15}/> Export CSV</button><button className="button button-primary" onClick={()=>setTransactionModal({})}><Plus size={16}/> Add transaction</button></div></div><div className="ledger-summary"><article><span>Total income</span><strong className="income-text">{currency(transactions.filter(x=>x.type==="Income").reduce((s,x)=>s+Number(x.amount||0),0))}</strong></article><article><span>Total expenses</span><strong className="expense-text">{currency(transactions.filter(x=>x.type==="Expense").reduce((s,x)=>s+Number(x.amount||0),0))}</strong></article><article><span>Net balance</span><strong>{currency(transactions.reduce((s,x)=>s+(x.type==="Income"?1:-1)*Number(x.amount||0),0))}</strong></article></div>{transactions.length?<div className="table-scroll"><table className="data-table"><thead><tr><th>DATE</th><th>TYPE</th><th>CATEGORY</th><th>DESCRIPTION</th><th>PAYMENT</th><th>AMOUNT</th><th></th></tr></thead><tbody>{[...transactions].sort((a,b)=>b.date.localeCompare(a.date)).map(t=><tr key={t.id}><td>{dateLabel(t.date)}</td><td><span className={`ledger-chip ${t.type==="Income"?"chip-income":"chip-expense"}`}>{t.type}</span></td><td>{t.category}</td><td>{t.description||"—"}</td><td>{t.paymentMode||"—"}</td><td><strong className={t.type==="Income"?"income-text":"expense-text"}>{t.type==="Income"?"+":"−"}{currency(t.amount)}</strong></td><td><div className="row-actions"><button className="icon-button" onClick={()=>setTransactionModal(t)} aria-label="Edit transaction"><Pencil size={15}/></button><button className="icon-button danger" onClick={()=>removeTransaction(t.id)} aria-label="Delete transaction"><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div>:<EmptyState title="No transactions yet" detail="Add income or expenses to start your daily ledger."/>}</section>}

      {page === "Reminders" && <section className="panel table-panel full-panel">
        <div className="toolbar"><div><h2>Reminders & due dates</h2><p>Service, insurance, PUC and custom reminders across your vehicles.</p></div><button className="button button-primary" onClick={()=>setReminderModal(true)}><Plus size={16}/> Add reminder</button></div>
        <div className="reminder-summary"><div><strong>{reminderItems.filter(r=>r.status==="Overdue").length}</strong><span>Overdue</span></div><div><strong>{reminderItems.filter(r=>r.status==="Due soon").length}</strong><span>Due soon</span></div><div><strong>{reminderItems.filter(r=>r.status==="Upcoming").length}</strong><span>Upcoming</span></div></div>
        {reminderItems.length ? <div className="reminder-list">{reminderItems.sort((a,b)=>(dateDiff(a.dueDate)??9999)-(dateDiff(b.dueDate)??9999)).map(r=><article className="reminder-item" key={r.id}><span className="reminder-icon"><CalendarDays size={17}/></span><div className="reminder-copy"><strong>{r.title}</strong><span>{data.vehicles.find(v=>v.id===r.vehicleId)?.name || "All vehicles"} · {r.kind} {r.dueDate?`· ${dateLabel(r.dueDate)}`:""}{r.dueOdometer?` · ${Number(r.dueOdometer).toLocaleString("en-IN")} km`:""}</span>{r.notes&&<small>{r.notes}</small>}</div><span className={`reminder-status ${r.status==="Overdue"?"status-overdue":r.status==="Due soon"?"status-due":r.status==="Completed"?"status-complete":""}`}>{r.status}</span>{r.kind==="Custom"&&!r.isCompleted&&<><button className="button button-outline" onClick={()=>snoozeReminder(r.id)}>Snooze 7d</button><button className="button button-outline" onClick={()=>completeReminder(r.id)}>Complete</button><button className="icon-button danger" title="Move reminder to Trash" onClick={()=>softDelete("reminders",r.id,"Reminder")}><Trash2 size={14}/></button></>}</article>)}</div> : <EmptyState title="No reminders yet" detail="Add a reminder or enter service, insurance and PUC due dates in a vehicle profile."/>}
      </section>}

      {page === "Notifications" && <section className="panel table-panel full-panel">
        <div className="toolbar"><div><h2>Notification centre</h2><p>Actionable alerts from your vehicle records and reminders.</p></div><button className="button button-outline" onClick={()=>setPage("Reminders")}>Manage reminders <ChevronRight size={15}/></button></div>
        {reminderItems.filter(r=>r.status==="Overdue"||r.status==="Due soon").length ? <div className="reminder-list">{reminderItems.filter(r=>r.status==="Overdue"||r.status==="Due soon").map(r=><article className="reminder-item" key={r.id}><span className="reminder-icon"><Bell size={17}/></span><div className="reminder-copy"><strong>{r.title}</strong><span>{data.vehicles.find(v=>v.id===r.vehicleId)?.name || "All vehicles"} · {r.dueDate?dateLabel(r.dueDate):r.kind}</span></div><span className={`reminder-status ${r.status==="Overdue"?"status-overdue":"status-due"}`}>{r.status}</span></article>)}</div> : <EmptyState title="You're all caught up" detail="No overdue or upcoming alerts need your attention right now."/>}
      </section>}

      {page === "Trash" && <section className="panel table-panel full-panel">
        <div className="toolbar"><div><h2>Trash / Recycle Bin</h2><p>Deleted records are kept until you permanently remove them.</p></div><button className="button button-danger" disabled={!trashItems.length} onClick={emptyTrash}><Trash2 size={16}/> Empty trash</button></div>
        <div className="trash-notice"><ShieldCheck size={17}/> Restoring a vehicle also makes its existing fuel, maintenance and ledger records available again.</div>
        {trashItems.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>TYPE</th><th>RECORD</th><th>DELETED ON</th><th>DELETED BY</th><th>ACTIONS</th></tr></thead><tbody>{trashItems.map(item=><tr key={`${item.collection}-${item.id}`}><td><span className="ledger-chip chip-expense">{item.recordLabel}</span></td><td><strong>{item.name||item.title||item.serviceType||item.description||item.station||"Record"}</strong><small className="trash-subline">{item.date?dateLabel(item.date):item.registration||item.id}</small></td><td>{item.deletedAt?new Date(item.deletedAt).toLocaleString("en-IN"):"—"}</td><td>{item.deletedBy||"—"}</td><td><div className="row-actions"><button className="button button-outline" onClick={()=>restoreRecord(item.collection,item.id)}><Check size={14}/> Restore</button><button className="icon-button danger" title="Permanently delete" onClick={()=>permanentlyDelete(item.collection,item.id)}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div> : <EmptyState title="Trash is empty" detail="Items you delete will appear here, where you can restore or permanently remove them."/>}
      </section>}

      {page === "Settings" && <div className="settings-grid">
        <section className="panel settings-panel"><div className="panel-heading"><div><h2>Monthly budget</h2><p>Track total running costs against a target for {activeVehicle?.name || "your vehicle"}.</p></div><Wallet size={18}/></div><div className="budget-current"><span>Current month spend</span><strong>{currency(monthTotalSpend)}</strong></div><div className="budget-progress"><i style={{width:`${monthlyBudget?Math.min(100,monthTotalSpend/monthlyBudget*100):0}%`}}/></div><label>Monthly budget (₹)<input type="number" min="0" step="100" value={budgetInput !== "" ? budgetInput : monthlyBudget || ""} onChange={e=>setBudgetInput(e.target.value)} placeholder="Set a monthly budget"/></label><button className="button button-primary" onClick={updateBudget}>Save budget</button>{monthlyBudget>0&&<p className="settings-hint">{currency(Math.max(0,monthlyBudget-monthTotalSpend))} remaining this month</p>}</section>
        <section className="panel settings-panel"><div className="panel-heading"><div><h2>Custom categories</h2><p>Create categories for your income and expenses.</p></div><SlidersHorizontal size={18}/></div><div className="category-add-row"><select value={categoryType} onChange={e=>setCategoryType(e.target.value)}><option>Expense</option><option>Income</option></select><input value={categoryInput} onChange={e=>setCategoryInput(e.target.value)} placeholder="New category name"/><button className="button button-primary" onClick={addCustomCategory}><Plus size={15}/> Add</button></div><div className="service-chip-list">{["Expense","Income"].flatMap(type=>(data.customCategories?.[type]||[]).map(c=><span className="service-chip" key={`${type}-${c}`}>{type}: {c}<button type="button" onClick={()=>setData(p=>({...p,customCategories:{...(p.customCategories||{}),[type]:(p.customCategories?.[type]||[]).filter(x=>x!==c)}}))} aria-label={`Remove ${c}`}><X size={13}/></button></span>))}</div></section>
        <section className="panel settings-panel"><div className="panel-heading"><div><h2>Backup & restore</h2><p>Download a complete JSON backup including active and deleted records.</p></div><ShieldCheck size={18}/></div><button className="button button-primary" onClick={exportBackup}><Download size={16}/> Download full backup</button><input ref={backupInputRef} type="file" accept="application/json,.json" hidden onChange={e=>importBackup(e.target.files?.[0])}/><button className="button button-outline" onClick={()=>backupInputRef.current?.click()}><Upload size={16}/> Restore from backup</button><p className="settings-hint">Import replaces the current dataset. Download a backup first to keep a copy of your current records.</p></section>
        <section className="panel settings-panel"><div className="panel-heading"><div><h2>Notifications</h2><p>Allow browser notifications for upcoming due dates.</p></div><Bell size={18}/></div><button className="button button-outline" onClick={async()=>{if(!("Notification" in window)){setToast("Browser notifications are not supported");return;}const permission=await Notification.requestPermission();setData(p=>({...p,settings:{...p.settings,notifications:permission==="granted"}}));setToast(permission==="granted"?"Notifications enabled":`Notification permission: ${permission}`);}}>{data.settings?.notifications?"Notifications enabled":"Enable browser notifications"}</button><p className="settings-hint">Milewise checks reminders when the app is open. Push notifications while the app is closed require a Firebase Cloud Messaging service worker.</p></section>
        <section className="panel settings-panel"><div className="panel-heading"><div><h2>Data health</h2><p>Current dataset counts for this account.</p></div><Activity size={18}/></div><div className="health-list"><div><span>Vehicles</span><strong>{activeVehicles.length}</strong></div><div><span>Fuel records</span><strong>{data.fuel.filter(isActive).length}</strong></div><div><span>Maintenance records</span><strong>{data.service.filter(isActive).length}</strong></div><div><span>Transactions</span><strong>{data.transactions.filter(isActive).length}</strong></div><div><span>Items in Trash</span><strong>{trashItems.length}</strong></div></div></section>
      </div>}

      {page === "Reports" && <div className="reports-grid"><section className="panel"><div className="panel-heading"><div><h2>Fuel efficiency</h2><p>{activeVehicle.name} · Based on recorded odometer readings</p></div></div><div className="report-big">{averageMileage?number(averageMileage,2):"—"}<small>km per litre</small></div><MileageChart rows={rows}/></section><section className="panel"><div className="panel-heading"><div><h2>Cost summary</h2><p>Recorded running costs for this vehicle</p></div></div><FuelSpendChart rows={fuelEntries}/><div className="cost-list"><div><span>Fuel expenditure</span><strong>{currency(totalSpend)}</strong></div><div><span>Maintenance expenditure</span><strong>{currency(totalMaintenanceSpend)}</strong></div><div><span>Total recorded spend</span><strong>{currency(totalRunningCost)}</strong></div><div><span>Running cost per km</span><strong>{costPerKm?`${currency(costPerKm)} / km`:"—"}</strong></div><div><span>Total litres</span><strong>{number(totalFuel,2)} L</strong></div><div><span>Fuel entries</span><strong>{fuelEntries.length}</strong></div></div><button className="button button-outline report-export" onClick={exportCSV}><Download size={16}/> Download fuel CSV</button></section></div>}

      {page === "Vehicles" && <section className="panel vehicles-panel"><div className="toolbar"><div><h2>Your vehicles</h2><p>{data.vehicles.length} vehicle profile{data.vehicles.length===1?"":"s"} · Records are stored separately</p></div><button className="button button-primary" onClick={()=>setVehicleModal({})}><Plus size={16}/> Add new vehicle</button></div><div className="vehicle-grid">{data.vehicles.filter(v=>!v.isDeleted).map(v=>{const isActive=v.id===activeVehicle?.id;const f=data.fuel.filter(x=>x.vehicleId===v.id&&!x.isDeleted);const s=data.service.filter(x=>x.vehicleId===v.id&&!x.isDeleted);const odo=Math.max(0,...f.map(x=>Number(x.odometer)),...s.map(x=>Number(x.odometer)));return <article className={`vehicle-card ${isActive?"vehicle-card-active":""} ${v.isArchived?"vehicle-card-archived":""}`} key={v.id}><div className="vehicle-card-head"><span className="vehicle-card-icon"><Bike size={22}/></span><span className={`active-tag ${isActive?"":"inactive-tag"}`}>{v.isArchived?"ARCHIVED":isActive?"CURRENT VEHICLE":"SAVED VEHICLE"}</span></div><h3>{v.name}</h3><p className="vehicle-registration">{v.registration||"Registration not added"}</p><div className="vehicle-card-meta"><div><span>Type</span><strong>{v.type||"Vehicle"}</strong></div><div><span>Fuel</span><strong>{v.fuelType}</strong></div><div><span>Odometer</span><strong>{odo?`${odo.toLocaleString("en-IN")} km`:"—"}</strong></div></div><div className="vehicle-card-counts"><span>{f.length} fuel entries</span><span>{s.length} services</span></div><div className="vehicle-card-actions">{!isActive&&!v.isArchived&&<button className="button button-primary" onClick={()=>switchVehicle(v.id)}>Make current</button>}{isActive&&<span className="current-indicator"><Check size={14}/> Currently selected</span>}<button className="button button-outline" onClick={()=>setVehicleModal(v)}><Pencil size={14}/> Edit</button><button className="button button-outline" onClick={()=>archiveVehicle(v.id)}>{v.isArchived?"Unarchive":"Archive"}</button><button className="icon-button danger" onClick={()=>deleteVehicle(v.id)} aria-label={`Delete ${v.name}`} title="Delete vehicle"><Trash2 size={16}/></button></div></article>})}</div></section>}

      <footer className="footer"><span>MILEWISE <span className="footer-muted">· Personal vehicle records</span></span><span>Cloud storage · Synced to your account</span></footer>
      </main>
    </div>
    {fuelModal&&<Modal title={fuelModal.id?"Edit fuel entry":"Add fuel entry"} onClose={()=>setFuelModal(null)}><FuelForm initial={fuelModal.id?fuelModal:null} fuelType={activeVehicle.fuelType} startingOdometer={startingOdometer} onSave={saveFuel} onClose={()=>setFuelModal(null)}/></Modal>}
    {transactionModal&&<Modal title={transactionModal.id?"Edit transaction":"Add income / expense"} onClose={()=>setTransactionModal(null)}><TransactionForm initial={transactionModal.id?transactionModal:null} categories={data.customCategories} onSave={saveTransaction} onClose={()=>setTransactionModal(null)}/></Modal>}
    {serviceModal&&<Modal title={serviceModal.id?"Edit service record":"Add service record"} onClose={()=>setServiceModal(null)} wide><ServiceForm initial={serviceModal.id?serviceModal:null} onSave={saveService} onClose={()=>setServiceModal(null)}/></Modal>}
    {vehicleModal&&<Modal title={vehicleModal.id?"Edit vehicle":"Add new vehicle"} onClose={()=>setVehicleModal(null)} wide><VehicleForm key={vehicleModal.id||"new-vehicle"} initial={vehicleModal.id?vehicleModal:null} onSave={saveVehicle} onClose={()=>setVehicleModal(null)}/></Modal>}
    {reminderModal&&<Modal title="Add reminder" onClose={()=>setReminderModal(false)}><form className="form-body" onSubmit={saveReminder}><label>Reminder title<input value={reminderForm.title} onChange={e=>setReminderForm(p=>({...p,title:e.target.value}))} placeholder="e.g. Replace engine oil" required/></label><div className="form-grid"><CustomDatePicker label="Due date" value={reminderForm.dueDate} onChange={v=>setReminderForm(p=>({...p,dueDate:v}))}/><label>Due odometer (km)<input type="number" min="0" value={reminderForm.dueOdometer} onChange={e=>setReminderForm(p=>({...p,dueOdometer:e.target.value}))} placeholder="Optional"/></label></div><CustomSelect label="Vehicle" value={reminderForm.vehicleId||activeVehicle?.id||""} onChange={v=>setReminderForm(p=>({...p,vehicleId:v}))} options={activeVehicles.map(v=>({value:v.id,label:v.name}))}/><label>Notes<textarea rows="2" value={reminderForm.notes} onChange={e=>setReminderForm(p=>({...p,notes:e.target.value}))} placeholder="Optional details"/></label><div className="modal-actions"><button type="button" className="button button-quiet" onClick={()=>setReminderModal(false)}>Cancel</button><button className="button button-primary"><Check size={16}/> Save reminder</button></div></form></Modal>}
    {toast&&<div className="toast"><Check size={16}/><span>{toast}</span>{lastDeletedRef.current&&toast.includes("moved to Trash")&&<button type="button" onClick={undoLastDelete}>Undo</button>}</div>}
  </div>;
}



function AuthScreen({ initialMode = "login", onBack }) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authTheme, setAuthTheme] = useState(() =>
    localStorage.getItem("roadlog-theme") === "dark" ? "dark" : "light"
  );
  const isDark = authTheme === "dark";

  useEffect(() => {
    localStorage.setItem("roadlog-theme", authTheme);
    document.documentElement.dataset.roadlogTheme = authTheme;
    document.documentElement.style.colorScheme = authTheme;
  }, [authTheme]);

  const [mobile, setMobile] = useState(window.innerWidth <= 700);

  useEffect(() => {
    const handleResize = () => setMobile(window.innerWidth <= 700);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const colors = {
    bg: isDark ? "#101722" : "#ffffff",
    text: isDark ? "#edf2f8" : "#172235",
    muted: isDark ? "#96a5b8" : "#758197",
    border: isDark ? "#2b394c" : "#e4e9f1",
    input: isDark ? "#182434" : "#ffffff",
    primary: "#2878e8",
    left: "#101d30"
  };

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    setMessage("");
    setPassword("");
    setShowPassword(false);
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const cleanEmail = email.trim();

      if (mode === "register") {
        await createUserWithEmailAndPassword(auth, cleanEmail, password);
      } else if (mode === "reset") {
        await sendPasswordResetEmail(auth, cleanEmail);
        setMessage("Password reset email sent. Check your inbox.");
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
    } catch (e) {
      const messages = {
        "auth/email-already-in-use": "An account already exists with this email. Try signing in.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/invalid-credential": "Email or password is incorrect.",
        "auth/user-not-found": "No account found. Create an account first.",
        "auth/weak-password": "Use a password with at least 6 characters.",
        "auth/user-disabled": "This account has been disabled. Contact the administrator.",
        "auth/operation-not-allowed": "Email and password sign-in is not enabled in Firebase Authentication.",
        "auth/too-many-requests": "Too many attempts. Please wait and try again.",
        "auth/network-request-failed": "Network error. Check your internet connection."
      };

      setError(messages[e.code] || "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const isRegister = mode === "register";
  const isReset = mode === "reset";

  const fieldStyle = {
    width: "100%",
    height: 52,
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "0 15px",
    border: `1px solid ${colors.border}`,
    borderRadius: 11,
    background: colors.input,
    color: colors.muted,
    boxSizing: "border-box",
    transition: "border-color .2s, box-shadow .2s"
  };

  const inputStyle = {
    width: "100%",
    minWidth: 0,
    height: "100%",
    border: "none",
    outline: "none",
    background: "transparent",
    color: colors.text,
    fontSize: 14
  };

  const labelStyle = {
    display: "block",
    marginBottom: 10,
    color: colors.text,
    fontSize: 13,
    fontWeight: 700
  };

  const linkStyle = {
    border: "none",
    background: "transparent",
    color: colors.primary,
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
    padding: 4
  };

  const features = [
    {
      icon: <Gauge size={21} />,
      title: "Fuel & Mileage Tracking",
      description: "Monitor every fill-up and calculate real mileage."
    },
    {
      icon: <Wrench size={21} />,
      title: "Vehicle Maintenance",
      description: "Keep service records and expenses organized."
    },
    {
      icon: <Cloud size={21} />,
      title: "Cloud Synchronization",
      description: "Access your vehicle records from anywhere."
    }
  ];

  return (
    <div className="auth-page" style={{
      minHeight: "100vh",
      display: "grid",
      gridTemplateColumns: mobile ? "1fr" : "1fr 1fr",
      background: colors.bg,
      color: colors.text,
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      position: "relative",
      "--auth-primary": colors.primary,
      "--auth-muted": colors.muted
    }}>
      {onBack && <button type="button" className="auth-back-home" onClick={onBack}><ChevronLeft size={16}/> Back to Milewise</button>}
      <button
        type="button"
        onClick={() => setAuthTheme(value => value === "dark" ? "light" : "dark")}
        aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
        title={`Switch to ${isDark ? "light" : "dark"} theme`}
        style={{
          position: "absolute", top: 18, right: 20, zIndex: 10,
          width: 40, height: 40, display: "grid", placeItems: "center",
          border: `1px solid ${colors.border}`, borderRadius: 10,
          background: colors.input, color: colors.text, cursor: "pointer"
        }}
      >
        {isDark ? <Sun size={18}/> : <Moon size={18}/>}
      </button>

      {/* LEFT COLUMN - BRANDING */}

      {!mobile && (
        <section style={{
          position: "relative",
          minWidth: 0,
          minHeight: "100vh",
          overflow: "hidden",
          padding: "42px 9%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          boxSizing: "border-box",
          color: "#ffffff",
          background: "radial-gradient(ellipse at 85% 20%, rgba(40,120,232,.24), transparent 42%), linear-gradient(145deg, #101b2b, #111f33 55%, #0c1523)"
        }}>

          <div style={{
            position: "absolute",
            width: 500,
            height: 500,
            border: "1px solid rgba(91,153,243,.12)",
            borderRadius: "50%",
            right: -300,
            top: "5%",
            pointerEvents: "none"
          }} />

          <div style={{
            position: "absolute",
            width: 650,
            height: 650,
            border: "1px solid rgba(91,153,243,.09)",
            borderRadius: "50%",
            right: -380,
            top: "-5%",
            pointerEvents: "none"
          }} />

          {/* BRAND */}
          <a
            href="#"
            onClick={(e) => e.preventDefault()}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              color: "#ffffff",
              textDecoration: "none",
              fontSize: 19,
              fontWeight: 850,
              letterSpacing: 1.2,
              position: "relative",
              zIndex: 1
            }}
          >
            <span style={{
              width: 46,
              height: 46,
              borderRadius: 13,
              background: colors.primary,
              display: "grid",
              placeItems: "center"
            }}>
              <Fuel size={23} />
            </span>

            <span>
              MILEWISE
              <small style={{
                display: "block",
                marginTop: 4,
                fontSize: 9,
                letterSpacing: 2,
                opacity: .65
              }}>
                VEHICLE TRACKER
              </small>
            </span>
          </a>

          {/* BRAND CONTENT */}
          <div style={{
            maxWidth: 510,
            margin: "55px auto",
            width: "100%",
            position: "relative",
            zIndex: 1
          }}>

            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              color: "#a7c7f3",
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1.8
            }}>
              <span style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: "#4ed5a0",
                boxShadow: "0 0 12px #4ed5a0"
              }} />
              YOUR VEHICLE. YOUR JOURNEY.
            </div>

            <h1 style={{
              margin: "27px 0 20px",
              fontSize: "clamp(42px, 5vw, 66px)",
              lineHeight: 1.12,
              fontWeight: 850,
              letterSpacing: -2.8
            }}>
              Drive smarter.
              <br />
              Track better.
              <br />
              <span style={{ color: "#6da9ff" }}>Stay ahead.</span>
            </h1>

            <p style={{
              maxWidth: 430,
              color: "#aab9cb",
              fontSize: 14,
              lineHeight: 1.9,
              margin: 0
            }}>
              Everything your vehicle needs, organized in one place.
              Track fuel efficiency, manage maintenance and understand
              your vehicle expenses with ease.
            </p>

            <div style={{
              display: "grid",
              gap: 25,
              marginTop: 43
            }}>
              {features.map((item, index) => (
                <div key={index} style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 15
                }}>
                  <div style={{
                    width: 46,
                    height: 46,
                    flexShrink: 0,
                    borderRadius: 12,
                    display: "grid",
                    placeItems: "center",
                    color: "#7eb2ff",
                    background: "rgba(255,255,255,.07)",
                    border: "1px solid rgba(255,255,255,.09)"
                  }}>
                    {item.icon}
                  </div>

                  <div>
                    <strong style={{
                      display: "block",
                      fontSize: 13,
                      fontWeight: 750
                    }}>
                      {item.title}
                    </strong>

                    <span style={{
                      display: "block",
                      marginTop: 5,
                      color: "#91a3b8",
                      fontSize: 12,
                      lineHeight: 1.5
                    }}>
                      {item.description}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* LEFT FOOTER */}
          <div style={{
            position: "relative",
            zIndex: 1,
            display: "flex",
            alignItems: "center",
            gap: 9,
            paddingTop: 20,
            borderTop: "1px solid rgba(255,255,255,.12)",
            color: "#9aadc3",
            fontSize: 12
          }}>
            <ShieldCheck size={16} />
            Private, secure and always accessible.
          </div>

        </section>
      )}

      {/* RIGHT COLUMN - AUTH */}

      <main style={{
        minWidth: 0,
        minHeight: "100vh",
        padding: mobile ? "28px 22px" : "45px 9%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: colors.bg
      }}>

        <div style={{
          width: "100%",
          maxWidth: 430,
          margin: "auto"
        }}>

          {/* MOBILE BRAND */}
          {mobile && (
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 11,
              marginBottom: 55,
              fontWeight: 850,
              fontSize: 18,
              letterSpacing: 1
            }}>
              <span style={{
                width: 43,
                height: 43,
                borderRadius: 12,
                display: "grid",
                placeItems: "center",
                color: "#fff",
                background: colors.primary
              }}>
                <Fuel size={22} />
              </span>
              MILEWISE
            </div>
          )}

          {/* HEADING */}
          <div style={{ marginBottom: 35 }}>

            <div style={{
              width: 46,
              height: 46,
              borderRadius: 13,
              display: "grid",
              placeItems: "center",
              color: colors.primary,
              background: `${colors.primary}15`,
              marginBottom: 25
            }}>
              {isReset ? <Lock size={22} /> : <Activity size={22} />}
            </div>

            <div style={{
              color: colors.primary,
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1.8,
              marginBottom: 11
            }}>
              {isRegister ? "GET STARTED" : isReset ? "ACCOUNT RECOVERY" : "WELCOME BACK"}
            </div>

            <h2 style={{
              margin: 0,
              color: colors.text,
              fontSize: 32,
              lineHeight: 1.25,
              fontWeight: 800,
              letterSpacing: -1
            }}>
              {isRegister
                ? "Create your account"
                : isReset
                  ? "Reset your password"
                  : "Welcome back."}
            </h2>

            <p style={{
              margin: "12px 0 0",
              color: colors.muted,
              fontSize: 14,
              lineHeight: 1.8
            }}>
              {isRegister
                ? "Start your journey with smarter vehicle management."
                : isReset
                  ? "Enter your registered email to receive a reset link."
                  : "Sign in to continue to your vehicle dashboard and records."}
            </p>
          </div>

          {/* FORM */}
          <form onSubmit={submit} style={{
            display: "grid",
            gap: 23
          }}>

            {/* EMAIL */}
            <div>
              <label htmlFor="roadlog-email" style={labelStyle}>
                Email address
              </label>

              <div style={fieldStyle}>
                <Mail size={18} />

                <input
                  id="roadlog-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  required
                  disabled={busy}
                  style={inputStyle}
                />
              </div>
            </div>

            {/* PASSWORD */}
            {!isReset && (
              <div>
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                  gap: 8
                }}>
                  <label htmlFor="roadlog-password" style={{
                    ...labelStyle,
                    margin: 0
                  }}>
                    Password
                  </label>

                  {!isRegister && (
                    <button
                      type="button"
                      onClick={() => changeMode("reset")}
                      style={linkStyle}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>

                <div style={fieldStyle}>
                  <Lock size={18} />

                  <input
                    id="roadlog-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={isRegister ? "new-password" : "current-password"}
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    disabled={busy}
                    style={inputStyle}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    style={{
                      border: 0,
                      background: "transparent",
                      color: colors.muted,
                      cursor: "pointer",
                      display: "grid",
                      placeItems: "center",
                      padding: 3
                    }}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                {isRegister && (
                  <p style={{
                    fontSize: 11,
                    color: colors.muted,
                    margin: "8px 0 0"
                  }}>
                    Use at least 6 characters.
                  </p>
                )}
              </div>
            )}

            {/* ERROR */}
            {error && (
              <div role="alert" style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 9,
                padding: 13,
                borderRadius: 10,
                color: "#dc5050",
                background: "rgba(220,80,80,.09)",
                border: "1px solid rgba(220,80,80,.2)",
                fontSize: 12,
                lineHeight: 1.6
              }}>
                <AlertCircle size={17} style={{ flexShrink: 0 }} />
                {error}
              </div>
            )}

            {/* SUCCESS */}
            {message && (
              <div role="status" style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                padding: 13,
                borderRadius: 10,
                color: "#159768",
                background: "rgba(21,151,104,.09)",
                border: "1px solid rgba(21,151,104,.2)",
                fontSize: 12,
                lineHeight: 1.6
              }}>
                <CheckCircle2 size={17} style={{ flexShrink: 0 }} />
                {message}
              </div>
            )}

            {/* SUBMIT */}
            <button
              type="submit"
              className="button button-primary"
              disabled={busy}
              style={{
                width: "100%",
                height: 54,
                borderRadius: 11,
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: 11,
                fontSize: 14,
                fontWeight: 750,
                cursor: busy ? "not-allowed" : "pointer",
                opacity: busy ? .7 : 1
              }}
            >
              {busy ? (
                <>
                  <span style={{
                    width: 17,
                    height: 17,
                    border: "2px solid rgba(255,255,255,.4)",
                    borderTopColor: "#fff",
                    borderRadius: "50%",
                    animation: "roadlog-spin .7s linear infinite"
                  }} />
                  Please wait...
                </>
              ) : (
                <>
                  {isRegister ? "Create account" : isReset ? "Send reset link" : "Sign in"}
                  <ArrowRight size={18} />
                </>
              )}
            </button>

          </form>

          {/* MODE SWITCH */}
          <div style={{
            marginTop: 27,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 5,
            color: colors.muted,
            fontSize: 13
          }}>
            {mode === "login" && (
              <>
                New to Milewise?
                <button onClick={() => changeMode("register")} style={linkStyle}>
                  Create an account
                </button>
              </>
            )}

            {mode === "register" && (
              <>
                Already registered?
                <button onClick={() => changeMode("login")} style={linkStyle}>
                  Sign in
                </button>
              </>
            )}

            {mode === "reset" && (
              <button
                onClick={() => changeMode("login")}
                style={{
                  ...linkStyle,
                  display: "flex",
                  alignItems: "center",
                  gap: 5
                }}
              >
                <ChevronLeft size={17} />
                Back to sign in
              </button>
            )}
          </div>

          {/* SECURITY */}
          <div style={{
            marginTop: 43,
            paddingTop: 20,
            borderTop: `1px solid ${colors.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            color: colors.muted,
            fontSize: 11,
            textAlign: "center"
          }}>
            <ShieldCheck size={16} color="#19a678" />
            Your vehicle records are private to your account.
          </div>

        </div>

        {/* FOOTER */}
        <footer style={{
          width: "100%",
          maxWidth: 430,
          display: "flex",
          justifyContent: "space-between",
          gap: 10,
          marginTop: 30,
          color: colors.muted,
          fontSize: 11
        }}>
          <span>© {new Date().getFullYear()} Milewise</span>
          <span>Built for every journey.</span>
        </footer>

      </main>

    </div>
  );
}


export default function App() {
  const { user, authReady } = useAuthController();
  const [publicView, setPublicView] = useState("landing");
  const [authMode, setAuthMode] = useState("register");

  if (user) return <RoadlogApp user={user}/>;
  if (publicView === "firebase-setup") return <FirebaseSetupScreen/>;
  if (publicView === "auth") {
    if (!authReady && auth && database) return <div className="auth-loading" role="status">Loading Milewise…</div>;
    if (!auth || !database) return <FirebaseSetupScreen/>;
    return <AuthScreen initialMode={authMode} onBack={() => setPublicView("landing")}/>;
  }
  return <LandingPage
    onGetStarted={() => { setAuthMode("register"); setPublicView(auth && database ? "auth" : "firebase-setup"); }}
    onSignIn={() => { setAuthMode("login"); setPublicView(auth && database ? "auth" : "firebase-setup"); }}
  />;
}


function FirebaseSetupScreen() {
  return <div className="auth-page">
    <header className="topbar auth-topbar"><a className="brand" href="#" onClick={e => e.preventDefault()}><span className="brand-mark"><Fuel size={19}/></span><span>MILEWISE<small>VEHICLE COMPANION</small></span></a></header>
    <main className="auth-main"><section className="auth-card">
      <div className="auth-symbol"><Settings2 size={23}/></div>
      <div className="eyebrow">ONE-TIME CONFIGURATION</div>
      <h1>Connect your Firebase project</h1>
      <p className="auth-intro">Milewise is ready for cloud accounts, but Firebase settings have not been added yet. Create a Firebase project, copy its Web App configuration into your local <code>.env</code> file, and add the same values as GitHub Actions repository secrets for deployment.</p>
      <ol className="setup-steps"><li>Create a Firebase project and add a Web app.</li><li>Enable Email/Password in Authentication.</li><li>Create Realtime Database and publish <code>database.rules.json</code>.</li><li>Fill in the seven <code>VITE_FIREBASE_*</code> settings from <code>.env.example</code>.</li></ol>
      <a className="button button-primary auth-submit setup-link" href="https://console.firebase.google.com/" target="_blank" rel="noreferrer">Open Firebase Console <ChevronRight size={16}/></a>
    </section></main>
  </div>;
}