import { useEffect, useRef, useState } from "react";
import { Activity, AlertCircle, ArrowRight, CalendarDays, CarFront, Check, CheckCircle2, ChevronRight, Download, Upload, Bell, Fuel, Eye, EyeOff, Lock, Moon, Sun, Gauge, Plus, Search, Trash2, Wrench, X, Pencil, Menu, Bike, Settings2, ChevronDown, ChevronLeft, RotateCcw, LogOut, Cloud, CloudOff, ShieldCheck, Mail, PanelLeftClose, PanelLeftOpen, Palette, UserRound, Wallet, TrendingUp, CircleHelp, SlidersHorizontal, Route } from "lucide-react";
import { currency, number, dateLabel, uid, today, isActive } from "../models/roadlogModel.js";

export function StatCard({ label, value, detail, icon: Icon, accent = false }) {
  return <article className={`stat-card ${accent ? "stat-card-accent" : ""}`}><div className="stat-top"><span>{label}</span><Icon size={17}/></div><div className="stat-value">{value}</div><div className="stat-detail">{detail}</div></article>;
}
export function Modal({ title, onClose, children, wide = false }) {
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}><section className={`modal ${wide ? "modal-wide" : ""}`}><header className="modal-header"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={19}/></button></header>{children}</section></div>;
}

export function VehicleForm({ initial, onSave, onClose }) {
  const [form, setForm] = useState({ name: "", registration: "", fuelType: "Petrol", tankCapacity: "", batteryCapacity: "", startingOdometer: "", type: "Bike", purchaseDate: "", purchasePrice: "", insuranceExpiry: "", pucExpiry: "", notes: "", ...(initial || {}) });
  const set = (key, value) => setForm(p => ({ ...p, [key]: value }));
  return <form className="form-body" onSubmit={e => {
    e.preventDefault();
    if (!String(form.name || "").trim()) return;
    const startingOdometer = form.startingOdometer === "" || form.startingOdometer == null ? null : Number(form.startingOdometer);
    if (startingOdometer != null && (!Number.isFinite(startingOdometer) || startingOdometer < 0)) return;
    onSave({ ...form, id: form.id || uid(), name: String(form.name || "").trim(), registration: String(form.registration || "").trim().toUpperCase(), tankCapacity: Number(form.tankCapacity || 0), startingOdometer });
  }}>
    <div className="vehicle-form-intro"><span className="vehicle-form-icon"><Bike size={22}/></span><div><strong>{initial ? "Update vehicle details" : "Create a vehicle profile"}</strong><p>Fuel and maintenance records stay separate for every vehicle.</p></div></div>
    <div className="form-grid">
      <label>Vehicle name<input autoFocus value={form.name} onChange={e => set("name", e.target.value)} placeholder="e.g. Honda Activa 6G" required /></label>
      <label>Registration number<input value={form.registration} onChange={e => set("registration", e.target.value)} placeholder="e.g. MH 12 AB 1234" /></label>
      <CustomSelect label="Vehicle type" value={form.type} onChange={v=>set("type",v)} options={["Bike","Scooter","Car","Other"]}/>
      <CustomSelect label="Fuel type" value={form.fuelType} onChange={v=>set("fuelType",v)} options={["Petrol","Diesel","CNG","Electric","Hybrid"]}/>
      {form.fuelType === "Electric"
        ? <label>Battery capacity (kWh)<input type="number" min="0" step="0.1" value={form.batteryCapacity || ""} onChange={e => set("batteryCapacity", e.target.value)} placeholder="e.g. 40.5" /></label>
        : <label>{form.fuelType === "CNG" ? "CNG capacity (kg)" : "Tank capacity (litres)"}<input type="number" min="0" step="0.1" value={form.tankCapacity} onChange={e => set("tankCapacity", e.target.value)} placeholder={form.fuelType === "CNG" ? "e.g. 10" : "e.g. 5.3"} /></label>}
      <label className="vehicle-start-reading-field"><span>Reading started from (km) <span className="optional-label">Recommended</span></span><input type="number" min="0" step="1" value={form.startingOdometer ?? ""} onChange={e => set("startingOdometer", e.target.value)} placeholder="e.g. 12,450" required /><small className="field-hint">Required during registration. Enter the current dashboard reading; Roadlog uses it as the starting point for distance tracking.</small></label>
      <CustomDatePicker label="Purchase date" value={form.purchaseDate||""} onChange={v=>set("purchaseDate",v)}/>
      <label>Purchase price (₹)<input type="number" min="0" step="0.01" value={form.purchasePrice||""} onChange={e=>set("purchasePrice",e.target.value)} placeholder="Optional"/></label>
      <CustomDatePicker label="Insurance expiry" value={form.insuranceExpiry||""} onChange={v=>set("insuranceExpiry",v)}/>
      <CustomDatePicker label="PUC expiry" value={form.pucExpiry||""} onChange={v=>set("pucExpiry",v)}/>
    </div>
    <label>Vehicle notes<textarea rows="2" value={form.notes||""} onChange={e=>set("notes",e.target.value)} placeholder="Vehicle details, policy references..."/></label>
    <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-primary"><Check size={16}/>{initial ? "Save changes" : "Add vehicle"}</button></div>
  </form>;
}

export function FuelForm({ initial, onSave, onClose, fuelType, startingOdometer }) {
  const [form, setForm] = useState({ date: today(), odometer: "", filledAtKm: "", goTillKm: "", amount: "", pricePerLitre: "111.49", fullTank: false, station: "", note: "", ...(initial || {}) });
  const [formError, setFormError] = useState("");
  const set = (key, value) => {
    setForm(p => ({ ...p, [key]: value }));
    if (formError) setFormError("");
  };
  const startKm = Number(form.filledAtKm ?? form.odometer);
  const endKm = form.goTillKm === "" || form.goTillKm == null ? null : Number(form.goTillKm);
  const electric = fuelType === "Electric";
  const cng = fuelType === "CNG";
  const quantityUnit = electric ? "kWh" : cng ? "kg" : "L";
  const quantityLabel = electric ? "Energy charged" : cng ? "CNG quantity" : "Fuel quantity";
  const amount = Number(form.amount);
  const rate = Number(form.pricePerUnit ?? form.pricePerLitre);
  const litres = amount > 0 && rate > 0 ? amount / rate : 0;
  const distance = endKm != null && Number.isFinite(endKm) && Number.isFinite(startKm) ? endKm - startKm : null;
  const previewMileage = distance > 0 && litres > 0 ? distance / litres : null;

  const submit = e => {
    e.preventDefault();
    if (!form.date) return setFormError("Please select the fuel fill date.");
    if (!Number.isFinite(startKm) || startKm < 0 || String(form.filledAtKm ?? form.odometer).trim() === "") return setFormError("Enter a valid odometer reading at the time of fill-up.");
    if (startingOdometer != null && Number.isFinite(Number(startingOdometer)) && startKm < Number(startingOdometer)) return setFormError(`The fill-up reading cannot be lower than the vehicle's starting reading (${number(startingOdometer, 0)} km).`);
    if (endKm != null && (!Number.isFinite(endKm) || endKm <= startKm)) return setFormError("The ending odometer reading must be greater than the starting reading.");
    if (!(amount > 0) || !(rate > 0) || !(litres > 0)) return setFormError(`Enter a valid amount paid and price per ${quantityUnit}.`);
    onSave({
      ...form,
      id: form.id || uid(),
      odometer: startKm,
      filledAtKm: startKm,
      goTillKm: endKm,
      manualEndReading: endKm != null,
      amount,
      pricePerLitre: rate,
      pricePerUnit: rate,
      litres: electric || cng ? 0 : litres,
      fuelQuantity: litres,
      quantityUnit,
      fullTank: Boolean(form.fullTank),
      note: form.note || ""
    });
  };

  return <form className="form-body" onSubmit={submit}>
    <div className="form-grid">
      <label>Date<input type="date" value={form.date} onChange={e => set("date", e.target.value)} required /></label>
      <label>Odometer at fill-up (km)<input type="number" min={startingOdometer ?? 0} step="0.1" value={form.filledAtKm ?? form.odometer} onChange={e => { set("filledAtKm", e.target.value); set("odometer", e.target.value); }} placeholder="e.g. 66,384" required /></label>
      <label><span>Ending reading (km) <span className="optional-label">Optional</span></span><input type="number" min="0" step="0.1" value={form.goTillKm ?? ""} onChange={e => set("goTillKm", e.target.value)} placeholder="Enter when this interval ends" /></label>
      <label>Amount paid (₹)<input type="number" min="0.01" step="0.01" value={form.amount} onChange={e => set("amount", e.target.value)} placeholder="e.g. 150" required /></label>
      <label>Price per {quantityUnit} (₹)<input type="number" min="0.01" step="0.01" value={form.pricePerUnit ?? form.pricePerLitre} onChange={e => { set("pricePerUnit", e.target.value); set("pricePerLitre", e.target.value); }} required /></label>
      <label>Fuel station<input value={form.station || ""} onChange={e => set("station", e.target.value)} placeholder="Station / location" /></label>
    </div>

    <div className="fuel-live-summary">
      <div><span>{quantityLabel}</span><strong>{number(litres, 3)} {quantityUnit}</strong></div>
      <div><span>Fuel type</span><strong>{fuelType}</strong></div>
      <div><span>Distance</span><strong>{distance > 0 ? `${number(distance, 1)} km` : "Pending"}</strong></div>
      <div><span>Calculated efficiency</span><strong>{previewMileage ? `${number(previewMileage, 2)} ${electric ? "km/kWh" : cng ? "km/kg" : "km/L"}` : "Pending"}</strong></div>
    </div>

    <div className="mileage-help">
      <Gauge size={16}/>
      <div><strong>How mileage is calculated</strong><span>For tank-to-tank mileage, mark the first fill as Full tank. Add every later fill, including partial fills, and mark the next full tank. Roadlog divides the distance between those two full-tank readings by all fuel added in that interval. An ending reading calculates a manual single-entry interval instead.</span></div>
    </div>

    <label className="check-row"><input type="checkbox" checked={Boolean(form.fullTank)} onChange={e => set("fullTank", e.target.checked)} /><span>{electric ? "Full charge" : "Full tank fill"}<small className="field-hint">Mark a full tank or 100% charge to calculate interval efficiency.</small></span></label>
    <label>Notes<textarea rows="2" value={form.note} onChange={e => set("note", e.target.value)} placeholder="Optional details" /></label>
    {formError && <div className="form-error" role="alert"><AlertCircle size={15}/>{formError}</div>}
    <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-primary"><Check size={16}/>{initial ? "Save changes" : "Save fuel entry"}</button></div>
  </form>;
}

export function CustomDatePicker({ value, onChange, label = "Service date" }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => {
    const d = value ? new Date(`${value}T00:00:00`) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const root = useRef(null);
  useEffect(() => {
    const close = e => { if (root.current && !root.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const year = month.getFullYear(), mon = month.getMonth();
  const first = new Date(year, mon, 1).getDay();
  const days = new Date(year, mon + 1, 0).getDate();
  const selected = value ? new Date(`${value}T00:00:00`) : null;
  const monthName = month.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const pick = day => {
    const d = new Date(year, mon, day);
    onChange(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`);
    setOpen(false);
  };
  return <div className="custom-field" ref={root}>
    <span className="field-label">{label}</span>
    <button type="button" className={`custom-picker-trigger ${open ? "picker-open" : ""}`} onClick={() => setOpen(v=>!v)} aria-expanded={open}>
      <CalendarDays size={17}/><span>{value ? dateLabel(value) : "Choose date"}</span><ChevronDown size={16}/>
    </button>
    {open && <div className="calendar-popover">
      <div className="calendar-head"><button type="button" onClick={()=>setMonth(new Date(year,mon-1,1))} aria-label="Previous month"><ChevronLeft size={17}/></button><strong>{monthName}</strong><button type="button" onClick={()=>setMonth(new Date(year,mon+1,1))} aria-label="Next month"><ChevronRight size={17}/></button></div>
      <div className="calendar-grid calendar-weekdays">{["Su","Mo","Tu","We","Th","Fr","Sa"].map(d=><span key={d}>{d}</span>)}</div>
      <div className="calendar-grid">{Array.from({length:first},(_,i)=><span key={`blank-${i}`}/>)}{Array.from({length:days},(_,i)=>{const day=i+1;const active=selected&&selected.getFullYear()===year&&selected.getMonth()===mon&&selected.getDate()===day;const isToday=new Date().toDateString()===new Date(year,mon,day).toDateString();return <button type="button" key={day} className={`${active?"calendar-selected":""} ${isToday?"calendar-today":""}`} onClick={()=>pick(day)}>{day}</button>;})}</div>
      <div className="calendar-foot"><button type="button" onClick={()=>{onChange(today());setMonth(new Date(new Date().getFullYear(),new Date().getMonth(),1));setOpen(false);}}>Today</button><button type="button" onClick={()=>setOpen(false)}>Close</button></div>
    </div>}
  </div>;
}
export function CustomSelect({ value, onChange, options, label, placeholder = "Select option" }) {
  const [open,setOpen]=useState(false);
  const root=useRef(null);
  useEffect(()=>{const close=e=>{if(root.current&&!root.current.contains(e.target))setOpen(false);};document.addEventListener("mousedown",close);return()=>document.removeEventListener("mousedown",close);},[]);
  const selected = options.find(option => (typeof option === "string" ? option : option.value) === value);
  const selectedLabel = selected ? (typeof selected === "string" ? selected : selected.label) : "";
  return <div className="custom-field custom-select-field" ref={root}>
    {label&&<span className="field-label">{label}</span>}
    <button type="button" className={`custom-picker-trigger ${open?"picker-open":""}`} onClick={()=>setOpen(v=>!v)} aria-expanded={open}><span>{selectedLabel||placeholder}</span><ChevronDown size={16}/></button>
    {open&&<div className="select-popover" role="listbox">{options.map(option=>{const optionValue=typeof option==="string"?option:option.value;const optionLabel=typeof option==="string"?option:option.label;return <button type="button" key={optionValue} className={value===optionValue?"select-option-active":""} onClick={()=>{onChange(optionValue);setOpen(false);}}><span>{optionLabel}</span>{value===optionValue&&<Check size={15}/>}</button>;})}</div>}
  </div>;
}

export function ServiceForm({ initial, onSave, onClose, saving = false }) {
  const legacy = initial?.items && !initial?.workItems && !initial?.partsItems
    ? String(initial.items).split(",").map(x => x.trim()).filter(Boolean) : [];
  const defaults = {
    date: today(), odometer: "", cost: "", workItems: [], partsItems: [],
    serviceType: "General service", workshop: "", invoiceNumber: "",
    labourCost: "", partsCost: "", nextServiceDate: "", nextServiceOdometer: "", note: ""
  };
  const serviceTypes = ["General service","Oil change","Repair","Inspection","Tyre service","Electrical work","Custom"];
  const initialServiceType = initial?.serviceType || defaults.serviceType;
  const [form, setForm] = useState(() => ({
    ...defaults, ...(initial || {}),
    serviceType: serviceTypes.includes(initialServiceType) ? initialServiceType : "Custom"
  }));
  const [workInput, setWorkInput] = useState("");
  const [partInput, setPartInput] = useState("");
  const [activeTab, setActiveTab] = useState("work");
  const [customService, setCustomService] = useState(
    initial?.serviceType && !serviceTypes.includes(initial.serviceType) ? initial.serviceType : ""
  );
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [error, setError] = useState("");
  const set = (key, value) => {
    setForm(p => ({ ...p, [key]: value }));
    if (error) setError("");
  };
  const workItems = Array.isArray(form.workItems) ? form.workItems : legacy;
  const partsItems = Array.isArray(form.partsItems) ? form.partsItems : [];
  const labour = Number(form.labourCost || 0);
  const parts = Number(form.partsCost || 0);
  const splitTotal = labour + parts;
  const totalCost = form.cost !== "" && form.cost != null ? Number(form.cost) : splitTotal;
  const presets = {
    work: ["General service", "Engine oil change", "Brake inspection", "Tyre check", "Washing", "Electrical check"],
    parts: ["Engine oil", "Air filter", "Brake shoe", "Drive belt", "Roller set", "Gear oil", "Spark plug", "O-ring"]
  };
  const addItem = (kind, raw) => {
    const value = raw.trim();
    if (!value) return;
    const key = kind === "work" ? "workItems" : "partsItems";
    const current = kind === "work" ? workItems : partsItems;
    set(key, [...new Set([...current, value])]);
    kind === "work" ? setWorkInput("") : setPartInput("");
  };
  const removeItem = (kind, value) => {
    const key = kind === "work" ? "workItems" : "partsItems";
    set(key, (kind === "work" ? workItems : partsItems).filter(x => x !== value));
  };
  const submit = e => {
    e.preventDefault();
    const odo = Number(form.odometer);
    const nextOdo = form.nextServiceOdometer === "" ? "" : Number(form.nextServiceOdometer);
    if (!form.date) return setError("Choose the service date.");
    if (form.odometer === "" || !Number.isFinite(odo) || odo < 0) return setError("Enter a valid odometer reading.");
    if ([form.cost, form.labourCost, form.partsCost].some(v => v !== "" && (!Number.isFinite(Number(v)) || Number(v) < 0))) return setError("Costs must be valid amounts and cannot be negative.");
    if (nextOdo !== "" && (!Number.isFinite(nextOdo) || nextOdo < odo)) return setError("The next service odometer must be greater than or equal to the current reading.");
    const serviceType = form.serviceType === "Custom" ? customService.trim() : form.serviceType;
    if (!serviceType) return setError("Enter a name for the custom service type.");
    const combined = [...workItems, ...partsItems];
    onSave({
      ...form, id: form.id || uid(), date: form.date, serviceType,
      odometer: odo, cost: form.cost === "" ? splitTotal : Number(form.cost),
      labourCost: labour, partsCost: parts, workItems, partsItems,
      items: combined.join(", "), nextServiceOdometer: nextOdo, attachmentFile
    });
  };
  return <form className="form-body service-form" onSubmit={submit} noValidate>
    <div className="service-form-intro">
      <span className="service-form-symbol"><Wrench size={20}/></span>
      <div><strong>{initial?.id ? "Update service record" : "Add maintenance record"}</strong><p>Record the service visit, work completed, parts replaced and costs.</p></div>
    </div>
    <section className="service-form-section">
      <div className="service-section-heading"><span>01</span><div><strong>Service details</strong><small>When and where the work was completed</small></div></div>
      <div className="service-form-grid">
        <CustomDatePicker value={form.date} onChange={v => set("date", v)} />
        <label>Odometer reading <span className="input-with-unit"><input type="number" min="0" step="0.1" value={form.odometer} onChange={e => set("odometer", e.target.value)} placeholder="e.g. 66384" required/><em>km</em></span></label>
        <CustomSelect label="Service type" value={form.serviceType || "General service"} onChange={v => set("serviceType", v)} options={["General service","Oil change","Repair","Inspection","Tyre service","Electrical work","Custom"]}/>
        <label>Workshop / garage<input value={form.workshop || ""} onChange={e => set("workshop", e.target.value)} placeholder="Garage or service centre"/></label>
        <label>Invoice / bill number<input value={form.invoiceNumber || ""} onChange={e => set("invoiceNumber", e.target.value)} placeholder="Optional reference"/></label>
      </div>
      {form.serviceType === "Custom" && <label>Custom service type<input value={customService} onChange={e => setCustomService(e.target.value)} placeholder="Enter service type" required/></label>}
    </section>
    <section className="service-builder">
      <div className="service-builder-head"><div><strong>Work & parts</strong><p>Keep completed work separate from replaced parts.</p></div><span className="service-count">{workItems.length + partsItems.length} added</span></div>
      <div className="service-tabs">
        <button type="button" className={activeTab === "work" ? "active" : ""} onClick={() => setActiveTab("work")}><Wrench size={15}/> Work <span>{workItems.length}</span></button>
        <button type="button" className={activeTab === "parts" ? "active" : ""} onClick={() => setActiveTab("parts")}><Settings2 size={15}/> Parts <span>{partsItems.length}</span></button>
      </div>
      <div className="service-entry-row">
        <input aria-label={activeTab === "work" ? "Add completed work" : "Add replaced part"} value={activeTab === "work" ? workInput : partInput}
          onChange={e => activeTab === "work" ? setWorkInput(e.target.value) : setPartInput(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addItem(activeTab, activeTab === "work" ? workInput : partInput); } }}
          placeholder={activeTab === "work" ? "e.g. Brake adjustment" : "e.g. Front brake shoe"}/>
        <button type="button" className="button button-primary" onClick={() => addItem(activeTab, activeTab === "work" ? workInput : partInput)}><Plus size={15}/> Add</button>
      </div>
      <div className="service-presets"><span>Quick add</span>{presets[activeTab].map(item => <button type="button" key={item} onClick={() => addItem(activeTab, item)} disabled={(activeTab === "work" ? workItems : partsItems).includes(item)}>{item}<Plus size={12}/></button>)}</div>
      <div className="service-chip-list">
        {(activeTab === "work" ? workItems : partsItems).length
          ? (activeTab === "work" ? workItems : partsItems).map(item => <span className={`service-chip ${activeTab === "parts" ? "part-chip" : ""}`} key={item}>{item}<button type="button" onClick={() => removeItem(activeTab, item)} aria-label={`Remove ${item}`}><X size={13}/></button></span>)
          : <div className="service-empty-hint">No {activeTab === "work" ? "work" : "parts"} added yet. Choose a suggestion or enter your own.</div>}
      </div>
    </section>
    <section className="service-form-section">
      <div className="service-section-heading"><span>02</span><div><strong>Cost breakdown</strong><small>Enter labour and parts costs to calculate the total</small></div></div>
      <div className="service-form-grid">
        <label>Labour cost <span className="input-with-unit"><b>₹</b><input type="number" min="0" step="0.01" value={form.labourCost ?? ""} onChange={e => set("labourCost", e.target.value)} placeholder="0.00"/></span></label>
        <label>Parts cost <span className="input-with-unit"><b>₹</b><input type="number" min="0" step="0.01" value={form.partsCost ?? ""} onChange={e => set("partsCost", e.target.value)} placeholder="0.00"/></span></label>
        <label>Total service cost <span className="input-with-unit"><b>₹</b><input type="number" min="0" step="0.01" value={form.cost ?? ""} onChange={e => set("cost", e.target.value)} placeholder={splitTotal.toFixed(2)}/></span><small className="field-hint">Leave blank to use labour + parts ({currency(splitTotal)}).</small></label>
        <div className="service-total-card"><span>Total recorded cost</span><strong>{currency(totalCost)}</strong><small>{form.cost !== "" ? "Manually entered total" : "Calculated from labour and parts"}</small></div>
      </div>
    </section>
    <section className="service-form-section">
      <div className="service-section-heading"><span>03</span><div><strong>Next service & documents</strong><small>Plan ahead and keep your invoice accessible</small></div></div>
      <div className="service-form-grid">
        <CustomDatePicker label="Next service date" value={form.nextServiceDate || ""} onChange={v => set("nextServiceDate", v)}/>
        <label>Next service at <span className="input-with-unit"><input type="number" min={form.odometer === "" ? 0 : Number(form.odometer)} step="1" value={form.nextServiceOdometer ?? ""} onChange={e => set("nextServiceOdometer", e.target.value)} placeholder="e.g. 70000"/><em>km</em></span></label>
      </div>
      <label className="attachment-field">Invoice attachment
        <input type="file" accept="image/*,application/pdf" onChange={e => setAttachmentFile(e.target.files?.[0] || null)}/>
        {form.attachmentUrl && <a href={form.attachmentUrl} target="_blank" rel="noreferrer">View current invoice · {form.attachmentName || "Attachment"}</a>}
        <small>Optional image or PDF. Maximum size: 10 MB. Firebase Storage must be enabled for uploads.</small>
      </label>
      <label>Service notes<textarea rows="3" value={form.note || ""} onChange={e => set("note", e.target.value)} placeholder="Observations, warranty details or advice from the mechanic..."/></label>
    </section>
    {error && <div className="form-error" role="alert">{error}</div>}
    <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}><Check size={16}/> {saving ? "Uploading invoice…" : "Save service record"}</button></div>
  </form>;
}

export function TransactionForm({ initial, onSave, onClose, categories = { Income: [], Expense: [] } }) {
  const [form, setForm] = useState(initial || { date: today(), type: "Expense", category: "Daily", amount: "", description: "", paymentMode: "Cash", recurring: "None" });
  const set = (key,value) => setForm(p => ({...p,[key]:value}));
  return <form className="form-body" onSubmit={e => { e.preventDefault(); if(!form.date || Number(form.amount)<=0) return; onSave({...form,id:form.id||uid(),amount:Number(form.amount)}); }}>
    <div className="form-grid">
      <label>Date<input type="date" value={form.date} onChange={e=>set("date",e.target.value)} required/></label>
      <CustomSelect label="Type" value={form.type} onChange={v=>{set("type",v);set("category",v==="Income"?"Salary":"Fuel");}} options={["Expense","Income"]}/>
      <CustomSelect label="Category" value={form.category} onChange={v=>set("category",v)} options={[...(form.type==="Income"?["Salary","Business","Refund","Other"]:["Fuel","Food","Travel","Maintenance","Repair","Parking","Other"]), ...(categories[form.type]||[]), ...(form.category?[form.category]:[])]}/>
      <label>Amount (₹)<input type="number" min="0.01" step="0.01" value={form.amount} onChange={e=>set("amount",e.target.value)} required/></label>
      <CustomSelect label="Payment mode" value={form.paymentMode} onChange={v=>set("paymentMode",v)} options={["Cash","UPI","Card","Bank transfer","Other"]}/>
      <CustomSelect label="Repeat" value={form.recurring||"None"} onChange={v=>set("recurring",v)} options={["None","Weekly","Monthly","Yearly"]}/>
    </div>
    <label>Description<input value={form.description} onChange={e=>set("description",e.target.value)} placeholder="e.g. daily commute expense"/></label>
    <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-primary"><Check size={16}/> Save transaction</button></div>
  </form>;
}

export function MileageChart({ rows }) {
  const valid = rows.filter(r => r.mileage !== null && Number.isFinite(r.mileage));
  if (!valid.length) return <div className="chart-empty"><Activity size={22}/><span>Mileage trend will appear after your next fuel entry.</span></div>;
  const data = valid.slice(-8), max = Math.max(10, ...data.map(d => d.mileage)) * 1.18;
  const points = data.map((d, i) => ({ x: 36 + i * 560 / Math.max(data.length - 1, 1), y: 148 - d.mileage / max * 112, ...d }));
  const path = points.map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`).join(" ");
  return <div className="chart-wrap"><svg viewBox="0 0 620 190" role="img" aria-label="Mileage trend chart">{[36,92,148].map(y => <line key={y} x1="36" x2="596" y1={y} y2={y} className="chart-grid"/>)}<path d={path} className="chart-line"/>{points.map(p => <g key={p.id}><circle cx={p.x} cy={p.y} r="4" className="chart-dot"/><text x={p.x} y="174" textAnchor="middle" className="chart-label">{dateLabel(p.date).slice(0,6)}</text><title>{number(p.mileage,2)} {p.mileageUnit || "km/L"}</title></g>)}</svg><div className="chart-foot"><span>Calculated mileage per fill</span><strong>{number(valid.at(-1).mileage,2)} {valid.at(-1).mileageUnit || "km/L"} latest</strong></div></div>;
}
export function EmptyState({ title, detail }) { return <div className="empty-state"><div className="empty-icon"><Wrench size={22}/></div><strong>{title}</strong><p>{detail}</p></div>; }
export function FuelSpendChart({ rows }) {
  const buckets = [...rows].reduce((acc, row) => {
    const key = row.date?.slice(0, 7);
    if (!key) return acc;
    acc[key] = (acc[key] || 0) + Number(row.amount || 0);
    return acc;
  }, {});
  const data = Object.entries(buckets).sort(([a], [b]) => a.localeCompare(b)).slice(-6);
  if (!data.length) return <div className="chart-empty"><Activity size={22}/><span>Monthly fuel spending appears after you add fuel entries.</span></div>;
  const max = Math.max(1, ...data.map(([, value]) => value));
  return <div className="spend-chart">{data.map(([month, value]) => <div className="spend-bar-row" key={month}><span>{new Date(`${month}-01T00:00:00`).toLocaleDateString("en-IN", {month:"short", year:"2-digit"})}</span><div className="spend-track"><div className="spend-bar" style={{width:`${Math.max(2, value / max * 100)}%`}}/></div><strong>{currency(value)}</strong></div>)}</div>;
}

export function FuelTable({ rows, onEdit, onDelete }) {
  if (!rows.length) return <EmptyState title="No fuel entries found" detail="Add a fill-up to start calculating your mileage."/>;
  return <div className="table-scroll"><table className="data-table"><thead><tr><th>DATE</th><th>FILLED AT</th><th>END READING / INTERVAL</th><th>FUEL</th><th>AMOUNT</th><th>DISTANCE</th><th>MILEAGE</th><th>TYPE</th><th></th></tr></thead><tbody>{rows.map(r => <tr key={r.id}><td className="date-cell">{dateLabel(r.date)}{r.station && <small>{r.station}</small>}{r.note && <small>{r.note}</small>}</td><td>{Number(r.filledAtKm ?? r.odometer).toLocaleString("en-IN")} km</td><td>{r.manualEndReading && r.goTillKm != null ? `${Number(r.goTillKm).toLocaleString("en-IN")} km` : r.calculationStatus === "calculated" && r.calculationMethod === "tank-to-tank" ? "Full-tank close" : r.calculationStatus === "baseline" ? "Baseline" : "—"}</td><td>{number(r.fuelQuantity ?? r.litres,3)} {r.quantityUnit || "L"}<small>{currency(r.pricePerUnit ?? r.pricePerLitre)}/{r.quantityUnit || "L"}</small></td><td className="amount-cell">{currency(r.amount)}</td><td>{r.distance != null ? `${number(r.distance,0)} km` : "—"}</td><td>{r.mileage != null ? <strong className="mileage-value">{number(r.mileage,2)} {r.mileageUnit || "km/L"}</strong> : <span className="muted">{r.calculationStatus === "baseline" ? "Starting point" : r.calculationStatus === "pending" ? "Waiting for next full tank" : r.calculationStatus === "needs-baseline" ? "Needs full-tank baseline" : "Check readings"}</span>}</td><td><span className={`type-tag ${r.fullTank ? "tag-full" : ""}`}>{r.manualEndReading && r.goTillKm != null ? "Manual" : r.fullTank ? "Full tank" : "Partial"}</span></td><td><div className="row-actions"><button className="icon-button" onClick={() => onEdit(r)} aria-label="Edit entry"><Pencil size={15}/></button><button className="icon-button danger" onClick={() => onDelete(r.id)} aria-label="Delete entry"><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div>;
}

export function MonthlyTrendChart({ fuelEntries }) {
  const months = [...new Set(fuelEntries.map(x=>x.date?.slice(0,7)).filter(Boolean))].sort().slice(-6);
  if (!months.length) return <div className="chart-empty"><Activity size={22}/><span>Monthly fuel spend trend will appear when you add records.</span></div>;
  const values = months.map(m=>fuelEntries.filter(x=>x.date?.startsWith(m)).reduce((s,x)=>s+Number(x.amount||0),0));
  const max=Math.max(1,...values), w=520, h=190, pad=24;
  const pts=values.map((v,i)=>({x:pad+(months.length===1?0:i*(w-2*pad)/(months.length-1)),y:h-pad-(v/max)*(h-2*pad)}));
  const path=pts.map((p,i)=>`${i?"L":"M"} ${p.x} ${p.y}`).join(" ");
  return <div className="data-chart"><svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Monthly fuel expenditure line chart"><defs><linearGradient id="roadlogLineFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--chart-line)" stopOpacity=".20"/><stop offset="100%" stopColor="var(--chart-line)" stopOpacity="0"/></linearGradient></defs>{[0,1,2,3].map(i=><line key={i} x1={pad} x2={w-pad} y1={pad+i*(h-2*pad)/3} y2={pad+i*(h-2*pad)/3} className="data-chart-grid"/>)}<path d={`${path} L ${pts.at(-1).x} ${h-pad} L ${pts[0].x} ${h-pad} Z`} fill="url(#roadlogLineFill)"/><path d={path} className="data-chart-line"/>{pts.map((p,i)=><g key={months[i]}><circle cx={p.x} cy={p.y} r="4" className="data-chart-point"/><text x={p.x} y={h-4} textAnchor="middle" className="data-chart-label">{new Date(`${months[i]}-01T00:00:00`).toLocaleDateString("en-IN",{month:"short"})}</text></g>)}</svg><div className="chart-legend"><span><i className="legend-dot line-dot"/> Fuel spending</span><strong>{currency(values.reduce((a,b)=>a+b,0))} total</strong></div></div>;
}

export function DailyTrends({ fuelEntries, dailyRuns = [], serviceEntries = [], startingOdometer = null, fuelType = "Petrol" }) {
  const [days, setDays] = useState("14");
  const unit = fuelType === "Electric" ? "kWh" : fuelType === "CNG" ? "kg" : "L";
  const fuelByDate = fuelEntries.reduce((acc, entry) => {
    if (!entry.date) return acc;
    const current = acc[entry.date] || { quantity: 0, spend: 0, fills: 0 };
    current.quantity += Number(entry.fuelQuantity ?? entry.litres ?? 0) || 0;
    current.spend += Number(entry.amount || 0) || 0;
    current.fills += 1;
    acc[entry.date] = current;
    return acc;
  }, {});

  // Daily distance is derived only from consecutive recorded odometer readings.
  // The delta is assigned to the date of the newer reading; unrecorded days are not inferred.
  const readings = [
    ...fuelEntries.map(x => ({ date: x.date, odo: Number(x.goTillKm ?? x.filledAtKm ?? x.odometer) })),
    ...serviceEntries.map(x => ({ date: x.date, odo: Number(x.odometer) }))
  ].filter(x => x.date && Number.isFinite(x.odo) && x.odo >= 0)
    .sort((a,b) => a.date.localeCompare(b.date) || a.odo-b.odo);
  const dailyDistance = {};
  const byDate = readings.reduce((acc, x) => { acc[x.date] = Math.max(acc[x.date] ?? -Infinity, x.odo); return acc; }, {});
  const datedReadings = Object.entries(byDate).sort(([a],[b]) => a.localeCompare(b));
  let previous = Number.isFinite(Number(startingOdometer)) && startingOdometer !== null ? Number(startingOdometer) : null;
  datedReadings.forEach(([date, odo]) => {
    if (previous !== null && odo >= previous) dailyDistance[date] = odo - previous;
    previous = odo;
  });

  // Explicit daily ride records are the source of truth for dates they cover.
  // Multiple rides on the same date are summed; odometer-derived values remain
  // available as a fallback on dates without an explicit ride record.
  const manualDistanceByDate = dailyRuns.reduce((acc, ride) => {
    if (!ride.date) return acc;
    const distance = Number(ride.distance ?? (Number(ride.endOdometer) - Number(ride.startOdometer)));
    if (!Number.isFinite(distance) || distance < 0) return acc;
    acc[ride.date] = (acc[ride.date] || 0) + distance;
    return acc;
  }, {});
  Object.entries(manualDistanceByDate).forEach(([date, distance]) => { dailyDistance[date] = distance; });

  const allDates = [...Object.keys(fuelByDate), ...Object.keys(dailyDistance), ...Object.keys(manualDistanceByDate)].sort();
  const endDate = allDates.length ? (allDates.at(-1) > today() ? allDates.at(-1) : today()) : today();
  const count = Number(days);
  const dates = Array.from({ length: count }, (_, i) => {
    const d = new Date(`${endDate}T12:00:00`);
    d.setDate(d.getDate() - (count - 1 - i));
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  });
  const fuel = dates.map(date => ({ date, ...(fuelByDate[date] || { quantity: 0, spend: 0, fills: 0 }) }));
  const running = dates.map(date => ({ date, distance: dailyDistance[date] ?? null }));
  const fuelMax = Math.max(1, ...fuel.map(x => x.quantity));
  const distanceMax = Math.max(1, ...running.map(x => x.distance ?? 0));
  const fuelTotal = fuel.reduce((sum,x)=>sum+x.quantity,0);
  const spendTotal = fuel.reduce((sum,x)=>sum+x.spend,0);
  const distanceTotal = running.reduce((sum,x)=>sum+(x.distance ?? 0),0);
  const hasFuel = fuel.some(x => x.fills > 0);
  const hasDistance = running.some(x => x.distance !== null);
  const label = date => new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", { day:"numeric", month:"short" });
  return <section className="daily-trends-section" aria-label="Daily fuel and running trends">
    <div className="daily-trends-heading"><div><span className="dashboard-section-kicker">DAY-BY-DAY ANALYTICS</span><h2>Daily fuel & running trends</h2><p>See how much fuel you added and how far the vehicle travelled.</p></div>
      <label className="daily-range-control"><span>Period</span><select value={days} onChange={e=>setDays(e.target.value)} aria-label="Daily trend period"><option value="7">Last 7 days</option><option value="14">Last 14 days</option><option value="30">Last 30 days</option></select></label>
    </div>
    <div className="daily-trends-grid">
      <article className="panel daily-trend-card">
        <div className="daily-trend-card-head"><div className="daily-trend-title"><span className="daily-trend-icon fuel-trend-icon"><Fuel size={17}/></span><div><h3>Daily fuel trend</h3><p>Fuel added per day · {unit}</p></div></div><span className="daily-trend-period">{days} DAYS</span></div>
        <div className="daily-trend-summary"><strong>{number(fuelTotal,2)} {unit}</strong><span>{currency(spendTotal)} spent</span></div>
        {hasFuel ? <div className="daily-bars" style={{gridTemplateColumns:`repeat(${count},minmax(0,1fr))`}} role="img" aria-label={`Daily fuel quantity over the last ${days} days`}>{fuel.map((item,index)=><div className="daily-bar-column" key={item.date} title={`${label(item.date)}: ${number(item.quantity,2)} ${unit}; ${currency(item.spend)}`}><div className="daily-bar-track"><i className="daily-bar fuel-daily-bar" style={{height:`${item.quantity ? Math.max(4,item.quantity/fuelMax*100) : 0}%`}}/></div><span className={count > 14 && index % 3 !== 0 ? "daily-date-hidden" : ""}>{label(item.date).split(" ")[0]}</span></div>)}</div> : <div className="daily-trend-empty"><Fuel size={22}/><strong>No fuel activity in this period</strong><span>Add a fuel entry to see your daily fuel trend.</span></div>}
        <div className="daily-trend-foot"><span><i className="daily-legend fuel-legend"/> Fuel quantity</span><span>Bar height = daily quantity</span></div>
      </article>
      <article className="panel daily-trend-card">
        <div className="daily-trend-card-head"><div className="daily-trend-title"><span className="daily-trend-icon distance-trend-icon"><Activity size={17}/></span><div><h3>Daily running trend</h3><p>Ride distance per day · km</p></div></div><span className="daily-trend-period">{days} DAYS</span></div>
        <div className="daily-trend-summary"><strong>{number(distanceTotal,1)} km</strong><span>from recorded rides and odometer readings</span></div>
        {hasDistance ? <div className="daily-bars" style={{gridTemplateColumns:`repeat(${count},minmax(0,1fr))`}} role="img" aria-label={`Daily distance from ride records and odometer readings over the last ${days} days`}>{running.map((item,index)=><div className="daily-bar-column" key={item.date} title={`${label(item.date)}: ${item.distance === null ? "No odometer reading" : `${number(item.distance,1)} km`}`}><div className="daily-bar-track"><i className="daily-bar distance-daily-bar" style={{height:item.distance === null || item.distance === 0 ? 0 : `${Math.max(4,item.distance/distanceMax*100)}%`}}/></div><span className={count > 14 && index % 3 !== 0 ? "daily-date-hidden" : ""}>{label(item.date).split(" ")[0]}</span></div>)}</div> : <div className="daily-trend-empty"><Gauge size={22}/><strong>Not enough odometer readings</strong><span>Add readings on different dates to calculate daily distance.</span></div>}
        <div className="daily-trend-foot"><span><i className="daily-legend distance-legend"/> Distance travelled</span><span>Recorded distance only</span></div>
      </article>
    </div>
    <p className="daily-trends-note"><Activity size={13}/> Recorded ride distances take priority. On other dates, distance is calculated from consecutive odometer readings; missing days are left unestimated.</p>
  </section>;
}

export function IncomeExpenseChart({ transactions }) {
  const income=transactions.filter(x=>x.type==="Income").reduce((s,x)=>s+Number(x.amount||0),0);
  const expense=transactions.filter(x=>x.type==="Expense").reduce((s,x)=>s+Number(x.amount||0),0);
  const max=Math.max(1,income,expense);
  return <div className="income-chart"><div className="income-chart-head"><span>Income vs expenses</span><span>All recorded transactions</span></div>{[{label:"Income",value:income,cls:"income-bar"},{label:"Expenses",value:expense,cls:"expense-bar"}].map(x=><div className="income-chart-row" key={x.label}><div><span>{x.label}</span><strong>{currency(x.value)}</strong></div><div className="income-chart-track"><i className={x.cls} style={{width:`${x.value/max*100}%`}}/></div></div>)}</div>;
}


export function DailyRunForm({ initial = {}, onSave, onClose }) {
  const [form, setForm] = useState({ date: today(), startOdometer: "", endOdometer: "", note: "", ...initial });
  const [error, setError] = useState("");
  const start = Number(form.startOdometer);
  const end = Number(form.endOdometer);
  const distance = Number.isFinite(start) && Number.isFinite(end) && end > start ? end - start : 0;
  const set = (key, value) => { setForm(p => ({ ...p, [key]: value })); setError(""); };
  const submit = e => {
    e.preventDefault();
    if (!form.date) return setError("Choose the ride date.");
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) return setError("End odometer must be greater than start odometer.");
    onSave({ ...form, id: form.id || uid(), startOdometer: start, endOdometer: end, distance });
  };
  return <form className="form-body" onSubmit={submit}>
    <div className="vehicle-form-intro"><span className="vehicle-form-icon"><Route size={21}/></span><div><strong>Track distance without a fuel entry</strong><p>Enter the odometer before and after your ride. Milewise calculates the kilometres travelled.</p></div></div>
    <div className="form-grid">
      <CustomDatePicker label="Ride date" value={form.date} onChange={v => set("date", v)}/>
      <label>Start odometer (km)<input type="number" min="0" step="0.1" value={form.startOdometer} onChange={e => set("startOdometer", e.target.value)} placeholder="e.g. 66,384" required/></label>
      <label>End odometer (km)<input type="number" min="0" step="0.1" value={form.endOdometer} onChange={e => set("endOdometer", e.target.value)} placeholder="e.g. 66,412" required/></label>
      <div className="calculated-strip"><div><span>Distance travelled</span><strong>{number(distance,1)} km</strong></div><div><span>Fuel purchase</span><strong>Not required</strong></div></div>
    </div>
    <label>Note (optional)<textarea rows="2" maxLength="500" value={form.note || ""} onChange={e => set("note", e.target.value)} placeholder="e.g. Office commute, errands, evening ride"/></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-primary"><Check size={16}/>{form.id ? "Save ride" : "Add ride"}</button></div>
  </form>;
}
