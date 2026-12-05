import { api } from "./authApi";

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

export const fetchCalendar = async (farmhouseId: string, from: string, days = 120): Promise<CalendarDay[]> => {
  const res = await api.get(`/api/bookings/calendar`, { params: { farmhouseId, from, days } });
  return Array.isArray(res.data?.days) ? res.data.days : [];
};

export const fetchSlots = async (farmhouseId: string, date: string, type: "12H" | "24H"): Promise<string[]> => {
  const res = await api.get(`/api/bookings/availability`, { params: { farmhouseId, date, type } });
  return Array.isArray(res.data) ? res.data : [];
};

export const fetchQuote = async (body: {
  farmhouseId: string;
  checkIn: string;
  checkOut: string;
  bookingType: StayType;
  adults: number;
  children: number;
}): Promise<Quote> => {
  const res = await api.post(`/api/bookings/quote`, body);
  return res.data;
};

/** Server error message, flattened for an Alert / inline error. */
export const apiError = (err: any, fallback = "Something went wrong"): string => {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join("\n");
  if (typeof msg === "string") return msg;
  return err?.message || fallback;
};

// ---- time maths (India time, UTC+5:30, no DST) --------------------------

const IST_MS = 330 * 60 * 1000;

/** "10:00 PM" -> 22 (hours, may be fractional for :30). */
export const slotHour = (slot: string): number => {
  const [hm, mer] = slot.trim().split(" ");
  const [h, m] = hm.split(":").map(Number);
  let hours = (h % 12) + ((mer || "AM").toUpperCase() === "PM" ? 12 : 0);
  return hours + (m || 0) / 60;
};

/** ISO instant for a date + slot in India time. */
export const istInstant = (dateStr: string, slot: string): string => {
  const [y, mo, d] = dateStr.split("-").map(Number);
  const h = slotHour(slot);
  return new Date(Date.UTC(y, mo - 1, d) + h * 3_600_000 - IST_MS).toISOString();
};

export const hourLabel = (hourOfDay: number): string => {
  const h = ((Math.floor(hourOfDay) % 24) + 24) % 24;
  const m = Math.round((hourOfDay - Math.floor(hourOfDay)) * 60);
  const mer = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${mer}`;
};

/** Check-in / check-out instants exactly as the server expects them. */
export const stayWindow = (type: StayType, start: string, end: string | null, slot: string | null) => {
  if (type === "CUSTOM") {
    return { checkIn: istInstant(start, "10:00 AM"), checkOut: istInstant(end || start, "10:00 AM") };
  }
  const checkIn = istInstant(start, slot || "10:00 AM");
  const hours = type === "12H" ? 12 : 24;
  return { checkIn, checkOut: new Date(new Date(checkIn).getTime() + hours * 3_600_000).toISOString() };
};
