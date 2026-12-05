// Shared by the booking server actions and the client flow (no server-only imports here).

export type StayType = "12H" | "24H" | "CUSTOM";

export type CalendarDay = {
  date: string;
  isWeekend: boolean;
  price12Hours: number;
  price24Hours: number;
  priceOverridden: boolean;
  day: "free" | "booked";
  night: "free" | "booked";
  status: "free" | "partial" | "full";
};

export type Quote = {
  bookingType: StayType;
  basePrice: number;
  nights: number;
  guestCount: number;
  includedGuests: number;
  maxGuests: number;
  extraGuests: number;
  extraGuestFeePerGuest: number;
  extraGuestFee: number;
  totalAmount: number;
  tokenPaid: number;
  remainingDue: number;
  priceOverridden: boolean;
};

const IST_MS = 330 * 60 * 1000;

/** "YYYY-MM-DD" for a local Date. */
export const toDateStr = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseDateStr = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (s: string, n: number) => {
  const d = parseDateStr(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
};
/** Today in India, as "YYYY-MM-DD", whatever the visitor's timezone. */
export const todayIST = () => new Date(Date.now() + IST_MS).toISOString().slice(0, 10);

export const prettyDate = (s: string) =>
  parseDateStr(s).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

/** "10:00 PM" -> 22 */
export const slotHour = (slot: string) => {
  const [hm, mer] = slot.trim().split(" ");
  const [h, m] = hm.split(":").map(Number);
  return (h % 12) + ((mer || "AM").toUpperCase() === "PM" ? 12 : 0) + (m || 0) / 60;
};
export const hourLabel = (hour: number) => {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const m = Math.round((hour - Math.floor(hour)) * 60);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h >= 12 ? "PM" : "AM"}`;
};

const istInstant = (date: string, slot: string) => {
  const [y, mo, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, mo - 1, d) + slotHour(slot) * 3_600_000 - IST_MS).toISOString();
};

/** Check-in / check-out exactly as the server prices and books them. */
export function stayWindow(type: StayType, start: string, end: string | null, slot: string | null) {
  if (type === "CUSTOM") return { checkIn: istInstant(start, "10:00 AM"), checkOut: istInstant(end || start, "10:00 AM") };
  const checkIn = istInstant(start, slot || "10:00 AM");
  return { checkIn, checkOut: new Date(new Date(checkIn).getTime() + (type === "12H" ? 12 : 24) * 3_600_000).toISOString() };
}

export function canStart(type: StayType, date: string, byDate: Map<string, CalendarDay>) {
  const d = byDate.get(date);
  if (!d) return false;
  if (type === "12H") return d.day === "free" || d.night === "free";
  const next = byDate.get(addDays(date, 1));
  if (type === "24H") return (d.day === "free" && d.night === "free") || (d.night === "free" && next?.day === "free");
  return d.status === "free";
}

export function rangeIsFree(start: string, end: string, byDate: Map<string, CalendarDay>) {
  for (let cur = start; cur < end; cur = addDays(cur, 1)) if (byDate.get(cur)?.status !== "free") return false;
  return true;
}

export const compactRupees = (n: number) => {
  const v = Math.round(n || 0);
  if (v < 1000) return `₹${v}`;
  const k = v / 1000;
  return `₹${Number.isInteger(k) ? k : k.toFixed(1).replace(/\.0$/, "")}k`;
};
