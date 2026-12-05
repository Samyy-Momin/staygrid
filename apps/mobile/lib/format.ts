export const formatINR = (value: string | number | null | undefined): string => {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return "0";
  return new Intl.NumberFormat("en-IN").format(Math.round(n));
};

/** ₹950 · ₹12k · ₹12.5k — for tight spaces like calendar cells. */
export const compactINR = (value: number): string => {
  const n = Math.round(Number(value) || 0);
  if (n < 1000) return `₹${n}`;
  const k = n / 1000;
  return `₹${Number.isInteger(k) ? k : k.toFixed(1).replace(/\.0$/, "")}k`;
};

const MONTHS =["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "YYYY-MM-DD" for a local Date (no UTC shift). */
export const toDateStr = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Parse "YYYY-MM-DD" as a local date (new Date("YYYY-MM-DD") parses as UTC). */
export const parseDateStr = (s: string): Date => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const addDaysStr = (s: string, days: number): string => {
  const d = parseDateStr(s);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
};

export const isWeekendStr = (s: string): boolean => {
  const day = parseDateStr(s).getDay();
  return day === 0 || day === 6;
};

export const formatShortDate = (s: string | null): string => {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return "Add date";
  const d = parseDateStr(s);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export const weekdayShort = (s: string): string => WEEKDAYS[parseDateStr(s).getDay()];
export const monthShort = (s: string): string => MONTHS[parseDateStr(s).getMonth()];

/** Price for one stay on a given day, honouring weekend rates. */
export const priceForDay = (farmhouse: any, dateStr: string, type: "12H" | "24H"): number => {
  const weekend = isWeekendStr(dateStr);
  if (type === "12H") {
    return Number((weekend && farmhouse?.weekendPrice12Hours) || farmhouse?.price12Hours || 0);
  }
  return Number((weekend && farmhouse?.weekendPrice24Hours) || farmhouse?.price24Hours || 0);
};

/**
 * Mirrors the server (BookingsService.priceStay): multi-day stays are paid in
 * full; 12h/24h pay the farmhouse's flat token (or 50% if none is set), capped
 * at the total. Only an estimate — the booking flow shows the server quote.
 */
export const tokenFor = (farmhouse: any, total: number, type: "12H" | "24H" | "CUSTOM" = "12H"): number => {
  if (type === "CUSTOM") return total;
  const flat = Number(farmhouse?.tokenAmount) || 0;
  return Math.min(total, flat > 0 ? flat : Math.round(total * 0.5));
};
