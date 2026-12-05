"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  addDays, canStart, compactRupees, hourLabel, parseDateStr, prettyDate, rangeIsFree, slotHour, stayWindow, todayIST, toDateStr,
  type CalendarDay, type Quote, type StayType,
} from "@/lib/booking";
import { confirmPayment, getQuote, loadCalendar, loadSlots, startBooking, type StartedBooking } from "./booking-actions";

export type BookingFarmhouse = {
  title: string;
  price12Hours: number;
  price24Hours: number;
  capacity: number;
  maxGuests: number;
  extraGuestFee: number | null;
  hasPool: boolean;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void };
  }
}

const HOLD_MS = 15 * 60 * 1000;
const rupees = (n: number | null | undefined) => `₹${Math.round(Number(n || 0)).toLocaleString("en-IN")}`;
const field = "w-full h-12 px-4 rounded-xl border border-line bg-paper text-base outline-none focus:ring-2 focus:ring-brand/40";

function loadRazorpay(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export function DirectBooking({ subdomain, farmhouse, appUrl }: { subdomain: string; farmhouse: BookingFarmhouse; appUrl: string | null }) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [calendar, setCalendar] = useState<CalendarDay[]>([]);
  const [calError, setCalError] = useState("");
  const [calLoading, setCalLoading] = useState(true);
  const byDate = useMemo(() => new Map(calendar.map((d) => [d.date, d])), [calendar]);

  const [type, setType] = useState<StayType>(farmhouse.price12Hours ? "12H" : "24H");
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const [slots, setSlots] = useState<string[]>([]);
  const [slot, setSlot] = useState<string | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);

  const [adults, setAdults] = useState(2);
  const [kids, setKids] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [terms, setTerms] = useState(false);

  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [booking, setBooking] = useState<StartedBooking | null>(null);
  const [holdUntil, setHoldUntil] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [done, setDone] = useState<{ bookingId: string | null } | null>(null);

  const today = todayIST();

  const refreshCalendar = () => {
    setCalLoading(true);
    loadCalendar(subdomain, today).then((r) => {
      if (r.ok) {
        setCalendar(r.data.days);
        setCalError("");
      } else setCalError(r.message);
      setCalLoading(false);
    });
  };
  useEffect(refreshCalendar, [subdomain, today]); // eslint-disable-line react-hooks/exhaustive-deps

  // Real check-in times for the chosen day.
  useEffect(() => {
    if (!start || type === "CUSTOM") {
      setSlots([]);
      return;
    }
    let live = true;
    setSlotsLoading(true);
    loadSlots(subdomain, start, type).then((r) => {
      if (!live) return;
      const list = r.ok ? r.data : [];
      setSlots(list);
      setSlot((cur) => (cur && list.includes(cur) ? cur : list.length === 1 ? list[0] : null));
      setSlotsLoading(false);
    });
    return () => {
      live = false;
    };
  }, [subdomain, start, type]);

  const whenValid = !!start && (type === "CUSTOM" ? !!end && end > start && rangeIsFree(start, end, byDate) : !!slot);
  const stay = useMemo(() => (whenValid && start ? stayWindow(type, start, end, slot) : null), [whenValid, type, start, end, slot]);

  // Exact server price whenever the stay or guests change.
  useEffect(() => {
    if (!stay) {
      setQuote(null);
      return;
    }
    let live = true;
    const t = setTimeout(() => {
      getQuote(subdomain, { ...stay, bookingType: type, adults, children: kids }).then((r) => {
        if (!live) return;
        if (r.ok) {
          setQuote(r.data);
          setQuoteError("");
        } else {
          setQuote(null);
          setQuoteError(r.message);
        }
      });
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [subdomain, stay, type, adults, kids]);

  useEffect(() => {
    if (!holdUntil) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [holdUntil]);
  const holdLeft = holdUntil ? Math.max(0, holdUntil - now) : 0;
  const holdActive = !!holdUntil && holdLeft > 0;
  useEffect(() => {
    if (holdUntil && holdLeft === 0) {
      setHoldUntil(null);
      setBooking(null);
      refreshCalendar();
    }
  }, [holdUntil, holdLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickType = (t: StayType) => {
    setType(t);
    setEnd(null);
    setSlot(null);
    if (start && !canStart(t, start, byDate)) setStart(null);
  };
  const pickDate = (d: string) => {
    setError("");
    if (type === "CUSTOM") {
      if (!start || end || d <= start) {
        if (canStart("CUSTOM", d, byDate)) {
          setStart(d);
          setEnd(null);
        }
        return;
      }
      if (!rangeIsFree(start, d, byDate)) {
        setError("Some nights in that range are booked. Pick an earlier check-out.");
        return;
      }
      setEnd(d);
      return;
    }
    setStart(d);
  };

  const guests = adults + kids;
  const maxGuests = quote?.maxGuests ?? farmhouse.maxGuests;
  const included = quote?.includedGuests ?? farmhouse.capacity;
  const phoneOk = /^(\+?91)?[6-9]\d{9}$/.test(phone.replace(/[^\d+]/g, ""));
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const detailsOk = name.trim().length >= 2 && phoneOk && emailOk && terms;

  const estimate = useMemo(() => {
    if (!start) return 0;
    const d = byDate.get(start);
    if (type === "CUSTOM") {
      if (!end) return 0;
      const nights = Math.round((parseDateStr(end).getTime() - parseDateStr(start).getTime()) / 86_400_000);
      return nights * (d?.price24Hours || 0);
    }
    return type === "12H" ? d?.price12Hours || 0 : d?.price24Hours || 0;
  }, [start, end, type, byDate]);
  const total = quote?.totalAmount ?? estimate;
  const token = quote?.tokenPaid;

  const openRazorpay = async (b: StartedBooking) => {
    const ok = await loadRazorpay();
    if (!ok || !window.Razorpay) {
      setError("Couldn't open the payment window. Check your connection and try again.");
      return;
    }
    const rzp = new window.Razorpay({
      key: b.razorpayKeyId,
      amount: Math.round(b.tokenPaid * 100),
      currency: "INR",
      name: farmhouse.title,
      description: `${start ? prettyDate(start) : ""} · booking token`,
      order_id: b.razorpayOrderId,
      prefill: { name: name.trim(), email: email.trim(), contact: phone.replace(/\D/g, "").slice(-10) },
      theme: { color: "#0f766e" },
      handler: (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        startTransition(async () => {
          const v = await confirmPayment(subdomain, {
            razorpayOrderId: r.razorpay_order_id,
            razorpayPaymentId: r.razorpay_payment_id,
            razorpaySignature: r.razorpay_signature,
          });
          if (v.ok) {
            setHoldUntil(null);
            setDone({ bookingId: v.data.bookingId });
          } else {
            setError(`${v.message} If money was deducted, your booking will confirm automatically within a few minutes.`);
          }
        });
      },
      modal: { ondismiss: () => setError("") },
    });
    rzp.open();
  };

  const pay = () => {
    setError("");
    if (holdActive && booking) {
      openRazorpay(booking); // same held slot, same order
      return;
    }
    if (!stay) return;
    startTransition(async () => {
      const r = await startBooking(subdomain, {
        name: name.trim(), phone: phone.replace(/[^\d+]/g, ""), email: email.trim(), ...stay, bookingType: type,
        adults, children: kids, notes: notes.trim() || undefined, termsAccepted: terms,
      });
      if (!r.ok) {
        setError(r.message);
        refreshCalendar();
        return;
      }
      setBooking(r.data);
      setHoldUntil(new Date(r.data.createdAt).getTime() + HOLD_MS);
      openRazorpay(r.data);
    });
  };

  // ---------- success ----------
  if (done && start) {
    const daysTo = Math.round((parseDateStr(start).getTime() - parseDateStr(today).getTime()) / 86_400_000);
    return (
      <div className="rounded-3xl border border-brand/30 bg-brand/5 p-6 sm:p-8 text-center space-y-4">
        <p className="text-5xl">🎉</p>
        <h2 className="text-2xl font-bold">You&apos;re booked at {farmhouse.title}!</h2>
        <p className="text-ink-muted">
          {type === "CUSTOM" && end ? `${prettyDate(start)} – ${prettyDate(end)}` : prettyDate(start)}
          {slot && type !== "CUSTOM" ? ` · check-in ${hourLabel(slotHour(slot))}` : ""} · {guests} guest{guests > 1 ? "s" : ""}
        </p>
        <div className="inline-flex gap-6 rounded-2xl bg-paper border border-line px-6 py-4">
          <div>
            <p className="text-3xl font-bold text-brand">{daysTo <= 0 ? "Today" : daysTo}</p>
            <p className="text-xs text-ink-muted">{daysTo <= 0 ? "it's on!" : daysTo === 1 ? "day to go" : "days to go"}</p>
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold">{rupees(quote?.tokenPaid)} paid</p>
            {quote && quote.remainingDue > 0 ? <p className="text-xs text-ink-muted">{rupees(quote.remainingDue)} at check-in</p> : null}
            {done.bookingId ? <p className="text-xs text-ink-muted mt-1">Ref {done.bookingId.slice(0, 8).toUpperCase()}</p> : null}
          </div>
        </div>
        <p className="text-sm text-ink-muted">Confirmation sent to {email.trim()}. The owner may call you on {phone} before your visit.</p>
        {appUrl ? (
          <a href={appUrl} target="_blank" rel="noreferrer" className="inline-flex h-12 px-6 items-center justify-center rounded-xl bg-ink text-white font-semibold">
            Get the StayGrid app to manage this booking
          </a>
        ) : null}
        <p className="text-xs text-ink-muted">Sign in to the app with {email.trim()} — your booking will be there.</p>
      </div>
    );
  }

  // ---------- flow ----------
  return (
    <div className="rounded-3xl border border-line bg-paper">
      {/* progress */}
      <div className="flex gap-2 px-5 pt-5">
        {["Date & time", "Your details", "Pay"].map((label, i) => (
          <div key={label} className="flex-1">
            <div className={`h-1.5 rounded-full ${i <= step ? "bg-brand" : "bg-line"}`} />
            <p className={`mt-1 text-xs font-semibold ${i === step ? "text-ink" : "text-ink-muted"}`}>{i + 1}. {label}</p>
          </div>
        ))}
      </div>

      <div className="p-5 space-y-5">
        {step === 0 && (
          <>
            <div className="grid grid-cols-3 gap-2">
              {[
                farmhouse.price12Hours ? { k: "12H" as StayType, t: "12 hours", s: "Day or night", p: farmhouse.price12Hours, i: "☀️" } : null,
                farmhouse.price24Hours ? { k: "24H" as StayType, t: "24 hours", s: "Day + night", p: farmhouse.price24Hours, i: "🌙" } : null,
                farmhouse.price24Hours ? { k: "CUSTOM" as StayType, t: "Multi-day", s: "2+ nights", p: null, i: "📅" } : null,
              ]
                .filter(Boolean)
                .map((c) => (
                  <button key={c!.k} type="button" onClick={() => pickType(c!.k)}
                    className={`rounded-2xl border-2 p-3 text-left transition ${type === c!.k ? "border-brand bg-brand/5" : "border-line hover:border-brand/40"}`}>
                    <span className="text-lg">{c!.i}</span>
                    <p className={`font-bold text-sm ${type === c!.k ? "text-brand" : ""}`}>{c!.t}</p>
                    <p className="text-[11px] text-ink-muted">{c!.s}</p>
                    {c!.p ? <p className="text-xs font-semibold mt-1">from {rupees(c!.p)}</p> : null}
                  </button>
                ))}
            </div>

            <PriceCalendar byDate={byDate} type={type} start={start} end={end} today={today} loading={calLoading} onPick={pickDate} />
            {calError ? (
              <button type="button" onClick={refreshCalendar} className="text-sm text-red-600 font-semibold">{calError} · Retry</button>
            ) : null}
            {type === "CUSTOM" && start && !end ? <p className="text-center text-sm font-semibold text-brand">Now pick your check-out day</p> : null}

            {start && type !== "CUSTOM" && (
              <div className="space-y-2">
                <p className="font-semibold">Check-in time · {prettyDate(start)}</p>
                {slotsLoading ? (
                  <p className="text-sm text-ink-muted">Checking times…</p>
                ) : slots.length === 0 ? (
                  <p className="text-sm rounded-xl bg-red-50 text-red-700 p-3">No {type === "12H" ? "12-hour" : "24-hour"} slot left that day. Try another date.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2">
                    {slots.map((s) => {
                      const h = slotHour(s);
                      const night = h >= 18 || h < 6;
                      const endH = h + (type === "12H" ? 12 : 24);
                      return (
                        <button key={s} type="button" onClick={() => setSlot(s)}
                          className={`rounded-2xl border-2 p-3 text-left ${slot === s ? "border-brand bg-brand/5" : "border-line hover:border-brand/40"}`}>
                          <p className="font-bold">{night ? "🌙" : "☀️"} {hourLabel(h)} → {hourLabel(endH)}{endH >= 24 ? " (next day)" : ""}</p>
                          <p className="text-xs text-ink-muted">
                            {type === "24H" ? "Full day and night" : night ? (farmhouse.hasPool ? "Night stay · swim under the stars" : "Evening & overnight") : farmhouse.hasPool ? "Day out · pool time" : "Day out"}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {step === 1 && (
          <>
            <div className="grid sm:grid-cols-2 gap-3">
              <Stepper label="Adults" sub="13+" value={adults} min={1} canAdd={guests < maxGuests} onChange={setAdults} />
              <Stepper label="Children" sub="2–12" value={kids} min={0} canAdd={guests < maxGuests} onChange={setKids} />
            </div>
            <p className="text-xs text-ink-muted">
              {included} guests included · up to {maxGuests}
              {farmhouse.extraGuestFee ? ` · ${rupees(farmhouse.extraGuestFee)} per extra guest` : ""}
            </p>
            <label className="block space-y-1">
              <span className="text-sm font-medium">Your name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" className={field} />
            </label>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-sm font-medium">Mobile number</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="10-digit mobile" maxLength={13} className={field} />
              </label>
              <label className="block space-y-1">
                <span className="text-sm font-medium">Email</span>
                <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" placeholder="For your confirmation" maxLength={120} className={field} />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-sm font-medium">Note for the host (optional)</span>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} placeholder="Birthday setup, late arrival…" className={`${field} h-auto py-3`} />
            </label>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--color-brand)]" />
              <span className="text-ink-muted">I agree to the booking terms and cancellation policy.</span>
            </label>
            {quoteError ? <p className="text-sm text-red-600">{quoteError}</p> : null}
          </>
        )}

        {step === 2 && quote && start && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-soft p-4 text-sm space-y-1">
              <p className="font-semibold text-base">{farmhouse.title}</p>
              <p className="text-ink-muted">
                {type === "CUSTOM" && end ? `${prettyDate(start)} – ${prettyDate(end)}` : prettyDate(start)}
                {slot && type !== "CUSTOM" ? ` · check-in ${hourLabel(slotHour(slot))}` : ""} · {guests} guest{guests > 1 ? "s" : ""}
              </p>
              <p className="text-ink-muted">{name} · {phone} · {email}</p>
            </div>
            <div className="text-sm space-y-2">
              <Row l={type === "CUSTOM" ? `${quote.nights} night${quote.nights > 1 ? "s" : ""}` : type === "12H" ? "12-hour stay" : "24-hour stay"} r={rupees(quote.basePrice)} />
              {quote.extraGuests ? <Row l={`${quote.extraGuests} extra guest${quote.extraGuests > 1 ? "s" : ""}`} r={`+${rupees(quote.extraGuestFee)}`} /> : null}
              {quote.priceOverridden ? <p className="text-rose-600 font-semibold text-xs">✨ Special price for this date</p> : null}
              <div className="border-t border-line pt-2"><Row l="Total" r={rupees(quote.totalAmount)} bold /></div>
              <div className="rounded-xl bg-brand/10 p-3">
                <Row l="Pay now" r={rupees(quote.tokenPaid)} bold />
                <p className="text-xs text-ink-muted mt-1">{quote.remainingDue > 0 ? `${rupees(quote.remainingDue)} at check-in` : "Multi-day stays are paid in full now"}</p>
              </div>
            </div>
            {holdActive ? (
              <p className="text-sm rounded-xl bg-amber-50 text-amber-800 p-3 font-medium">
                ⏳ Your slot is held for {Math.floor(holdLeft / 60000)}:{String(Math.floor((holdLeft % 60000) / 1000)).padStart(2, "0")} — finish payment to lock it.
              </p>
            ) : null}
            <p className="text-xs text-ink-muted">🔒 Secure payment by Razorpay · booking confirmed instantly</p>
          </div>
        )}

        {error ? <p className="text-sm text-red-600">{error}</p> : null}
      </div>

      {/* action bar */}
      <div className="sticky bottom-0 rounded-b-3xl border-t border-line bg-paper/95 backdrop-blur px-5 py-4 flex items-center gap-3">
        {step > 0 && !holdActive ? (
          <button type="button" onClick={() => setStep((s) => (s - 1) as 0 | 1)} className="h-12 px-4 rounded-xl border border-line font-semibold">Back</button>
        ) : null}
        <div className="flex-1 min-w-0">
          {total ? (
            <>
              <p className="text-lg font-bold leading-tight">{rupees(total)}</p>
              <p className="text-xs text-brand font-semibold">{token ? `Pay ${rupees(token)} now` : type === "CUSTOM" ? "Paid in full" : "Token to lock it"}</p>
            </>
          ) : (
            <p className="text-sm text-ink-muted">{!start ? "Pick a date" : type === "CUSTOM" ? "Pick check-out" : "Pick a time"}</p>
          )}
        </div>
        {step === 0 && (
          <button type="button" disabled={!whenValid} onClick={() => setStep(1)}
            className="h-12 px-6 rounded-xl bg-brand text-white font-semibold disabled:opacity-40 hover:bg-brand-dark">Continue</button>
        )}
        {step === 1 && (
          <button type="button" disabled={!detailsOk || !quote} onClick={() => setStep(2)}
            className="h-12 px-6 rounded-xl bg-brand text-white font-semibold disabled:opacity-40 hover:bg-brand-dark">Review</button>
        )}
        {step === 2 && (
          <button type="button" disabled={pending || !quote} onClick={pay}
            className="h-12 px-6 rounded-xl bg-brand text-white font-semibold disabled:opacity-40 hover:bg-brand-dark">
            {pending ? "Please wait…" : `Pay ${rupees(quote?.tokenPaid)}`}
          </button>
        )}
      </div>
    </div>
  );
}

function Row({ l, r, bold }: { l: string; r: string; bold?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className={bold ? "font-bold" : "text-ink-muted"}>{l}</span>
      <span className={bold ? "font-bold" : "font-semibold"}>{r}</span>
    </div>
  );
}

function Stepper({ label, sub, value, min, canAdd, onChange }: { label: string; sub: string; value: number; min: number; canAdd: boolean; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center rounded-2xl border border-line p-3">
      <div className="flex-1">
        <p className="font-semibold">{label}</p>
        <p className="text-xs text-ink-muted">{sub}</p>
      </div>
      <button type="button" disabled={value <= min} onClick={() => onChange(value - 1)} className="h-9 w-9 rounded-full border-2 border-brand text-brand font-bold disabled:opacity-30">−</button>
      <span className="w-10 text-center text-lg font-bold">{value}</span>
      <button type="button" disabled={!canAdd} onClick={() => onChange(value + 1)} className="h-9 w-9 rounded-full bg-brand text-white font-bold disabled:opacity-30">+</button>
    </div>
  );
}

function PriceCalendar({ byDate, type, start, end, today, loading, onPick }: {
  byDate: Map<string, CalendarDay>; type: StayType; start: string | null; end: string | null; today: string; loading: boolean; onPick: (d: string) => void;
}) {
  const base = parseDateStr(today);
  const [offset, setOffset] = useState(0);
  const month = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const y = month.getFullYear();
  const m = month.getMonth();
  const lead = new Date(y, m, 1).getDay();
  const dates = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => toDateStr(new Date(y, m, i + 1)));
  const priceOf = (d?: CalendarDay) => (d ? (type === "12H" ? d.price12Hours : d.price24Hours) : 0);
  const open = dates.filter((d) => d >= today && canStart(type, d, byDate)).map((d) => priceOf(byDate.get(d)));
  const min = open.length ? Math.min(...open) : 0;
  const max = open.length ? Math.max(...open) : 0;

  return (
    <div className="rounded-2xl border border-line p-3 sm:p-4">
      <div className="flex items-center justify-between mb-2">
        <button type="button" disabled={offset === 0} onClick={() => setOffset((o) => o - 1)} className="h-9 w-9 rounded-full border border-line disabled:opacity-30">‹</button>
        <p className="font-bold">{month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}{loading ? " …" : ""}</p>
        <button type="button" disabled={offset >= 3} onClick={() => setOffset((o) => o + 1)} className="h-9 w-9 rounded-full border border-line disabled:opacity-30">›</button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold mb-1">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i} className={i === 0 || i === 6 ? "text-orange-500" : "text-ink-muted"}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} />)}
        {dates.map((d) => {
          const info = byDate.get(d);
          const past = d < today;
          const ok = !past && canStart(type, d, byDate);
          const endPick = type === "CUSTOM" && !!start && !end && d > start && !past && !!info;
          const tappable = ok || endPick;
          const sel = d === start || d === end;
          const inRange = !!start && !!end && d > start && d < end;
          const price = priceOf(info);
          const best = ok && min < max && price === min;
          const weekend = [0, 6].includes(parseDateStr(d).getDay());
          return (
            <button key={d} type="button" disabled={!tappable} onClick={() => onPick(d)}
              className={`h-14 rounded-xl flex flex-col items-center justify-center transition ${
                sel ? "bg-brand text-white" : inRange ? "bg-brand/15" : tappable ? (weekend ? "bg-orange-50 hover:bg-orange-100" : "hover:bg-soft") : ""
              } ${past ? "opacity-30" : ""}`}>
              <span className={`text-sm font-bold ${!tappable && !past && info ? "line-through text-ink-muted" : ""}`}>{parseDateStr(d).getDate()}</span>
              {!past && info ? (
                <span className={`text-[10px] font-semibold ${sel ? "text-white/90" : ok ? (best ? "text-emerald-600" : "text-ink-muted") : endPick ? "text-ink-muted" : "text-red-500"}`}>
                  {ok ? compactRupees(price) : endPick ? "out" : "Full"}
                </span>
              ) : null}
              {ok && !sel && type === "12H" && info?.status === "partial" ? (
                <span className="flex gap-0.5">
                  {info.day === "free" ? <i className="h-1 w-1 rounded-full bg-amber-500" /> : null}
                  {info.night === "free" ? <i className="h-1 w-1 rounded-full bg-blue-600" /> : null}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-3 text-[11px] text-ink-muted">
        <span><b className="text-emerald-600">₹</b> best price</span>
        {type === "12H" ? <span><i className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500 mr-1" />day free</span> : null}
        {type === "12H" ? <span><i className="inline-block h-1.5 w-1.5 rounded-full bg-blue-600 mr-1" />night free</span> : null}
        <span className="line-through">12</span><span>full</span>
      </div>
    </div>
  );
}
