const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Accepts 'YYYY-MM-DD' strings (no timezone shifting) or ISO date-times. */
export function fmtDate(value) {
  if (!value) return "—";
  const text = String(value);
  const plain = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (plain) return `${Number(plain[3])} ${MONTHS[Number(plain[2]) - 1]} ${plain[1]}`;

  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtTime(value) {
  if (!value) return "—";
  const m = String(value).match(/^(\d{1,2}):(\d{2})/);
  if (!m) return "—";
  let h = Number(m[1]);
  const suffix = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m[2]} ${suffix}`;
}

export function fmtDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return `${fmtDate(value)}, ${fmtTime(`${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`)}`;
}

export function fmtMoney(value) {
  const n = Number(value || 0);
  return `₹${n.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Local-date 'YYYY-MM-DD' */
export function todayStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function ageFromDob(dob) {
  if (!dob) return null;
  const m = String(dob).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const today = new Date();
  let age = today.getFullYear() - Number(m[1]);
  const had =
    today.getMonth() + 1 > Number(m[2]) ||
    (today.getMonth() + 1 === Number(m[2]) && today.getDate() >= Number(m[3]));
  if (!had) age -= 1;
  return age;
}

/** Half-hour slots between two hours, as 'HH:MM'. */
export function timeSlots(startHour = 9, endHour = 17, stepMinutes = 30) {
  const slots = [];
  for (let minutes = startHour * 60; minutes < endHour * 60; minutes += stepMinutes) {
    slots.push(`${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`);
  }
  return slots;
}

export const initials = (name = "") =>
  name
    .replace(/^dr\.?\s+/i, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "U";

export const patientCode = (id) => `PT-${String(id).padStart(4, "0")}`;

export const titleCase = (text = "") =>
  String(text).charAt(0).toUpperCase() + String(text).slice(1);
