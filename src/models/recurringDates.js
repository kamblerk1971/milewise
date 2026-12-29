
const pad = value => String(value).padStart(2, "0");
export function formatLocalDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function monthOccurrence(startYear, startMonth, startDay, offset) {
  const target = new Date(startYear, startMonth + offset, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(startDay, lastDay));
}
function yearOccurrence(startYear, startMonth, startDay, offset) {
  const year = startYear + offset;
  const lastDay = new Date(year, startMonth + 1, 0).getDate();
  return new Date(year, startMonth, Math.min(startDay, lastDay));
}
export function nextRecurringDate(startDate, frequency, today = formatLocalDate(new Date())) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(startDate || ""))) throw new Error("A valid recurring start date is required.");
  const [year, month, day] = startDate.split("-").map(Number);
  const start = new Date(year, month - 1, day);
  if (formatLocalDate(start) !== startDate) throw new Error("Invalid recurring start date.");
  const [todayYear, todayMonth, todayDay] = String(today).split("-").map(Number);
  const now = new Date(todayYear, todayMonth - 1, todayDay);
  if (formatLocalDate(now) !== today) throw new Error("Invalid current date.");
  if (frequency === "Weekly") {
    const due = new Date(start);
    while (due < now) due.setDate(due.getDate() + 7);
    return formatLocalDate(due);
  }
  if (frequency === "Monthly") {
    let offset = (todayYear - year) * 12 + (todayMonth - month);
    let due = monthOccurrence(year, month - 1, day, Math.max(0, offset));
    while (due < now) due = monthOccurrence(year, month - 1, day, ++offset);
    return formatLocalDate(due);
  }
  if (frequency === "Yearly") {
    let offset = Math.max(0, todayYear - year);
    let due = yearOccurrence(year, month - 1, day, offset);
    while (due < now) due = yearOccurrence(year, month - 1, day, ++offset);
    return formatLocalDate(due);
  }
  throw new Error(`Unsupported recurring frequency: ${frequency}`);
}
