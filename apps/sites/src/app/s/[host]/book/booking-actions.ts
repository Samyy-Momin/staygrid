"use server";

import { apiHeaders, siteApiUrl } from "@/lib/site";
import type { CalendarDay, Quote, StayType } from "@/lib/booking";

type Result<T> = { ok: true; data: T } | { ok: false; message: string };

async function call<T>(subdomain: string, path: string, init?: { method?: string; body?: unknown }): Promise<Result<T>> {
  try {
    const res = await fetch(siteApiUrl(subdomain, path), {
      method: init?.method || "GET",
      headers: apiHeaders(),
      cache: "no-store",
      body: init?.body ? JSON.stringify(init.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const m = Array.isArray(data?.message) ? data.message[0] : data?.message;
      return { ok: false, message: m || "Something went wrong. Please try again." };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, message: "We couldn't reach the booking system. Please try again, or call the owner." };
  }
}

const SUB = /^[a-z0-9-]{1,40}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function loadCalendar(subdomain: string, from: string) {
  if (!SUB.test(subdomain) || !DAY.test(from)) return { ok: false, message: "Bad request" } as const;
  return call<{ days: CalendarDay[] }>(subdomain, `calendar?from=${from}&days=120`);
}

export async function loadSlots(subdomain: string, date: string, type: "12H" | "24H") {
  if (!SUB.test(subdomain) || !DAY.test(date) || !["12H", "24H"].includes(type)) return { ok: false, message: "Bad request" } as const;
  return call<string[]>(subdomain, `slots?date=${date}&type=${type}`);
}

export async function getQuote(
  subdomain: string,
  body: { checkIn: string; checkOut: string; bookingType: StayType; adults: number; children: number }
) {
  if (!SUB.test(subdomain)) return { ok: false, message: "Bad request" } as const;
  return call<Quote>(subdomain, "quote", { method: "POST", body });
}

export type StartedBooking = {
  id: string;
  totalAmount: number;
  tokenPaid: number;
  createdAt: string;
  razorpayOrderId: string;
  razorpayKeyId: string;
};

export async function startBooking(
  subdomain: string,
  body: {
    name: string; phone: string; email: string; checkIn: string; checkOut: string; bookingType: StayType;
    adults: number; children: number; notes?: string; termsAccepted: boolean;
  }
) {
  if (!SUB.test(subdomain)) return { ok: false, message: "Bad request" } as const;
  return call<StartedBooking>(subdomain, "bookings", { method: "POST", body });
}

export async function confirmPayment(
  subdomain: string,
  body: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }
) {
  if (!SUB.test(subdomain)) return { ok: false, message: "Bad request" } as const;
  return call<{ ok: boolean; bookingId: string | null; status: string | null }>(subdomain, "bookings/verify", { method: "POST", body });
}
