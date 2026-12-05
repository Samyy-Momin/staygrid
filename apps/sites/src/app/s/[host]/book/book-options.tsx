"use client";

import { useState } from "react";
import { DirectBooking, type BookingFarmhouse } from "./direct-booking";
import { BookForm } from "./book-form";

type Mode = "book" | "request" | "app";

const MODES: { key: Mode; icon: string; title: string; sub: string }[] = [
  { key: "book", icon: "⚡", title: "Book & pay now", sub: "Instant confirmation" },
  { key: "request", icon: "💬", title: "Send a request", sub: "Owner calls you back" },
  { key: "app", icon: "📱", title: "Get the app", sub: "Book & manage there" },
];

export function BookOptions({
  subdomain,
  farmhouse,
  appUrl,
  iosUrl,
}: {
  subdomain: string;
  farmhouse: BookingFarmhouse;
  appUrl: string | null;
  iosUrl: string | null;
}) {
  const [mode, setMode] = useState<Mode>("book");
  const modes = MODES.filter((m) => m.key !== "app" || appUrl || iosUrl);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2" role="tablist">
        {modes.map((m) => {
          const on = mode === m.key;
          return (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setMode(m.key)}
              className={`rounded-2xl border-2 p-3 text-left transition ${on ? "border-brand bg-brand/5" : "border-line hover:border-brand/40"}`}
            >
              <span className="text-xl">{m.icon}</span>
              <p className={`font-bold text-sm mt-0.5 ${on ? "text-brand" : ""}`}>{m.title}</p>
              <p className="text-[11px] text-ink-muted">{m.sub}</p>
            </button>
          );
        })}
      </div>

      {mode === "book" && <DirectBooking subdomain={subdomain} farmhouse={farmhouse} appUrl={appUrl || iosUrl} />}
      {mode === "request" && (
        <div className="rounded-3xl border border-line p-5">
          <p className="text-sm text-ink-muted mb-4">Not sure about dates yet? Send a request — no payment, the owner calls you back.</p>
          <BookForm subdomain={subdomain} maxGuests={farmhouse.maxGuests} />
        </div>
      )}
      {mode === "app" && <AppPitch title={farmhouse.title} androidUrl={appUrl} iosUrl={iosUrl} />}
    </div>
  );
}

function AppPitch({ title, androidUrl, iosUrl }: { title: string; androidUrl: string | null; iosUrl: string | null }) {
  return (
    <div className="rounded-3xl overflow-hidden border border-line">
      <div className="bg-linear-to-br from-brand to-sky-700 text-white p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-white/80">StayGrid app</p>
        <h2 className="text-2xl font-bold mt-1">Book {title} in a few taps</h2>
        <p className="text-white/85 mt-2 text-sm">Live prices for every date, instant booking, and your tickets in one place.</p>
        <div className="flex flex-wrap gap-3 mt-5">
          {androidUrl ? (
            <a href={androidUrl} target="_blank" rel="noreferrer" className="h-12 px-5 rounded-xl bg-white text-ink font-semibold inline-flex items-center gap-2">
              ▶ Get it on Google Play
            </a>
          ) : null}
          {iosUrl ? (
            <a href={iosUrl} target="_blank" rel="noreferrer" className="h-12 px-5 rounded-xl bg-black/30 border border-white/40 font-semibold inline-flex items-center gap-2">
              Download on the App Store
            </a>
          ) : null}
        </div>
      </div>
      <ul className="p-6 grid sm:grid-cols-2 gap-3 text-sm">
        {[
          ["📅", "See which days are free — day or night slot"],
          ["⚡", "Confirmed the moment you pay the token"],
          ["🎬", "Video tours of the farmhouse"],
          ["🎟️", "All your bookings and receipts in one place"],
        ].map(([i, t]) => (
          <li key={t} className="flex gap-3 items-start">
            <span className="text-lg">{i}</span>
            <span className="text-ink-muted">{t}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
