import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Share, TextInput, useWindowDimensions, KeyboardAvoidingView, Platform,
} from "react-native";
import { useLocalSearchParams, useRouter, useNavigation } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import {
  X, Sun, Moon, CalendarDays, Check, Users, Baby, Minus, Plus, Sparkles, ShieldCheck, Clock, CheckCircle2, Share2, Ticket, Home, ChevronLeft, Info,
} from "lucide-react-native";
import { api, authApi } from "../../lib/authApi";
import { getFullImageUrl } from "../../lib/config";
import { useThemeColors } from "../../lib/theme-colors";
import { mixpanel } from "../../lib/mixpanel";
import { selectTick, success as hapticSuccess, tapLight } from "../../lib/haptics";
import { addDaysStr, formatINR, formatShortDate, parseDateStr, toDateStr, tokenFor, weekdayShort } from "../../lib/format";
import {
  CalendarDay, Quote, StayType, apiError, fetchCalendar, fetchQuote, fetchSlots, hourLabel, slotHour, stayWindow,
} from "../../lib/bookingApi";
import { clearDraft, loadDraft, saveDraft } from "../../lib/bookingDraft";
import { PowerCalendar, canStart, priceOf, rangeIsFree } from "../../components/booking/PowerCalendar";
import { LeaveBookingSheet } from "../../components/booking/LeaveBookingSheet";
import { RazorpayCheckout, RazorpayOrder, RazorpayResult } from "../../components/booking/RazorpayCheckout";
import { Confetti } from "../../components/booking/Confetti";
import { GradientScrim } from "../../components/ui/GradientScrim";

const STEPS = ["When", "Who", "Pay"] as const;
const HOLD_MS = 15 * 60 * 1000; // server keeps PENDING_PAYMENT slots for 15 min

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export default function BookScreen() {
  const params = useLocalSearchParams<{ id: string; date?: string; type?: StayType }>();
  const id = params.id as string;
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { width: W } = useWindowDimensions();

  // ---- data ---------------------------------------------------------------
  const [farmhouse, setFarmhouse] = useState<any>(null);
  const [loadError, setLoadError] = useState("");
  const [calendar, setCalendar] = useState<CalendarDay[]>([]);
  const [calLoading, setCalLoading] = useState(true);
  const byDate = useMemo(() => new Map(calendar.map((d) => [d.date, d])), [calendar]);

  // ---- selection ----------------------------------------------------------
  const [ready, setReady] = useState(false); // draft restored
  const [step, setStep] = useState(0);
  const [type, setType] = useState<StayType>("12H");
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [slots, setSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [adults, setAdults] = useState(2);
  const [kids, setKids] = useState(0);
  const [notes, setNotes] = useState("");
  const [terms, setTerms] = useState(false);

  // ---- pricing + payment --------------------------------------------------
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [order, setOrder] = useState<(RazorpayOrder & { bookingId: string }) | null>(null);
  const [showPayment, setShowPayment] = useState(false);
  const [holdUntil, setHoldUntil] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [done, setDone] = useState<{ bookingId: string; total: number; token: number } | null>(null);
  const [prefill, setPrefill] = useState<{ email?: string; contact?: string; name?: string }>({});

  // ---- leaving ------------------------------------------------------------
  const [leaveOpen, setLeaveOpen] = useState(false);
  const pendingAction = useRef<any>(null);
  const allowLeave = useRef(false);

  // Load farmhouse, calendar, and any saved draft for this farmhouse.
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [fh, draft] = await Promise.all([api.get(`/api/farmhouses/${id}`).then((r) => r.data), loadDraft(id)]);
        if (!live) return;
        setFarmhouse(fh);
        const defaultType: StayType = params.type || draft?.type || (fh?.price12Hours ? "12H" : "24H");
        setType(defaultType);
        if (params.date) {
          setStart(params.date);
        } else if (draft) {
          setStart(draft.start);
          setEnd(draft.end);
          setSlot(draft.slot);
          setAdults(draft.adults || 2);
          setKids(draft.children || 0);
          setStep(Math.min(draft.step || 0, 1)); // never resume straight into payment
        }
        mixpanel.track("booking_flow_started", { farmhouse_id: id, resumed: !!draft && !params.date });
      } catch {
        if (live) setLoadError("Couldn't load this stay. Check your connection and try again.");
      } finally {
        if (live) setReady(true);
      }
    })();
    authApi.getSession().then((s: any) => {
      if (live && s?.user) setPrefill({ email: s.user.email, contact: s.user.phone, name: s.user.name });
    });
    return () => {
      live = false;
    };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadCalendar = useCallback(() => {
    setCalLoading(true);
    fetchCalendar(id, toDateStr(new Date()), 150)
      .then(setCalendar)
      .catch(() => setCalendar([]))
      .finally(() => setCalLoading(false));
  }, [id]);
  useEffect(loadCalendar, [loadCalendar]);

  // Real check-in times for the chosen day.
  useEffect(() => {
    if (!start || type === "CUSTOM") {
      setSlots([]);
      return;
    }
    let live = true;
    setSlotsLoading(true);
    fetchSlots(id, start, type)
      .then((list) => {
        if (!live) return;
        setSlots(list);
        setSlot((cur) => (cur && list.includes(cur) ? cur : list.length === 1 ? list[0] : null));
      })
      .catch(() => live && setSlots([]))
      .finally(() => live && setSlotsLoading(false));
    return () => {
      live = false;
    };
  }, [id, start, type]);

  // Persist progress so leaving never loses it.
  useEffect(() => {
    if (!ready || !farmhouse || done) return;
    if (!start) return;
    saveDraft({
      farmhouseId: id, title: farmhouse.title, photo: farmhouse.photos?.[0] ?? null, city: farmhouse.city ?? null,
      type, start, end, slot, adults, children: kids, step,
    });
  }, [ready, farmhouse, id, type, start, end, slot, adults, kids, step, done]);

  // ---- derived ------------------------------------------------------------
  const whenValid =
    !!start && (type === "CUSTOM" ? !!end && end > start && rangeIsFree(start, end, byDate) : !!slot);
  const stay = useMemo(() => (whenValid && start ? stayWindow(type, start, end, slot) : null), [whenValid, type, start, end, slot]);

  // Server quote (exact amounts) once dates are set; debounced for the steppers.
  useEffect(() => {
    if (!stay) {
      setQuote(null);
      return;
    }
    let live = true;
    setQuoteLoading(true);
    const t = setTimeout(() => {
      fetchQuote({ farmhouseId: id, ...stay, bookingType: type, adults, children: kids })
        .then((q) => live && (setQuote(q), setQuoteError("")))
        .catch((e) => live && (setQuote(null), setQuoteError(apiError(e, "Couldn't get the price"))))
        .finally(() => live && setQuoteLoading(false));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [id, stay, type, adults, kids]);

  // Estimate from the calendar until the server quote arrives.
  const estimate = useMemo(() => {
    if (!start) return null;
    const d = byDate.get(start);
    if (type === "CUSTOM") {
      if (!end) return null;
      const nights = Math.round((parseDateStr(end).getTime() - parseDateStr(start).getTime()) / 86_400_000);
      return nights * (d?.price24Hours || 0);
    }
    return priceOf(type, d);
  }, [start, end, type, byDate]);
  const total = quote?.totalAmount ?? estimate ?? 0;
  const token = quote?.tokenPaid ?? tokenFor(farmhouse, total, type);

  // Hold countdown (only while a real pending booking exists).
  useEffect(() => {
    if (!holdUntil) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [holdUntil]);
  const holdLeft = holdUntil ? holdUntil - now : 0;
  const holdActive = !!holdUntil && holdLeft > 0;
  useEffect(() => {
    if (holdUntil && holdLeft <= 0) {
      setHoldUntil(null);
      setOrder(null);
      loadCalendar();
    }
  }, [holdUntil, holdLeft, loadCalendar]);

  const dateLabel = start
    ? type === "CUSTOM" && end
      ? `${formatShortDate(start)} – ${formatShortDate(end)}`
      : formatShortDate(start)
    : null;

  // ---- leaving the flow -----------------------------------------------------
  const dirty = !!start && !done;
  useEffect(() => {
    const unsub = navigation.addListener("beforeRemove" as any, (e: any) => {
      if (allowLeave.current || !dirty) return;
      e.preventDefault();
      if (step > 0 && !holdActive) {
        // Hardware/gesture back walks back one step first.
        setStep((s) => s - 1);
        return;
      }
      pendingAction.current = e.data.action;
      setLeaveOpen(true);
    });
    return unsub;
  }, [navigation, dirty, step, holdActive]);

  const leave = (discard: boolean) => {
    allowLeave.current = true;
    setLeaveOpen(false);
    if (discard) clearDraft();
    mixpanel.track("booking_flow_left", { farmhouse_id: id, step: STEPS[step], discarded: discard });
    if (pendingAction.current) navigation.dispatch(pendingAction.current);
    else if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/home");
  };
  const askToLeave = () => {
    if (!dirty) {
      allowLeave.current = true;
      router.back();
      return;
    }
    pendingAction.current = null;
    setLeaveOpen(true);
  };

  // ---- actions ------------------------------------------------------------
  const pickType = (t: StayType) => {
    selectTick();
    setType(t);
    setEnd(null);
    setSlot(null);
    if (start && !canStart(t, start, byDate)) setStart(null);
  };

  const pickDate = (d: string) => {
    if (type === "CUSTOM") {
      if (!start || end || d <= start) {
        if (!canStart("CUSTOM", d, byDate)) return;
        setStart(d);
        setEnd(null);
        return;
      }
      if (!rangeIsFree(start, d, byDate)) {
        Alert.alert("Some nights are booked", "Your range includes a night that's already taken. Pick an earlier check-out or a different start.");
        return;
      }
      setEnd(d);
      return;
    }
    setStart(d);
    setEnd(null);
  };

  const quickPicks = useMemo(() => {
    const today = toDateStr(new Date());
    const dow = new Date().getDay();
    const toSat = (6 - dow + 7) % 7;
    const thisSat = addDaysStr(today, toSat);
    const list = [
      { label: "Today", date: today },
      { label: "Tomorrow", date: addDaysStr(today, 1) },
      { label: "This Sat", date: thisSat },
      { label: "Next Sat", date: addDaysStr(thisSat, 7) },
    ];
    const seen = new Set<string>();
    return list.filter((q) => {
      if (seen.has(q.date)) return false;
      seen.add(q.date);
      return canStart(type, q.date, byDate);
    });
  }, [type, byDate]);

  const next = () => {
    tapLight();
    if (step === 0 && whenValid) setStep(1);
    else if (step === 1 && quote && !quoteError) setStep(2);
    else if (step === 2) pay();
  };

  const openPayment = (o: RazorpayOrder & { bookingId: string }) => {
    setOrder(o);
    setShowPayment(true);
  };

  const pay = async () => {
    if (!stay || !terms) return;
    if (holdActive && order) {
      openPayment(order); // same pending booking, same Razorpay order
      return;
    }
    setPaying(true);
    try {
      const session = await authApi.getSession();
      if (!session) {
        setPaying(false);
        Alert.alert("Log in to book", "Your dates are saved — log in and you'll come right back here.", [
          { text: "Not now", style: "cancel" },
          { text: "Log in", onPress: () => router.push({ pathname: "/auth/login", params: { returnTo: "back" } }) },
        ]);
        return;
      }
      const payload: any = {
        farmhouseId: id, checkIn: stay.checkIn, checkOut: stay.checkOut, adults, children: kids,
        bookingType: type, termsAcceptedAt: new Date().toISOString(),
      };
      if (notes.trim()) payload.notes = notes.trim();
      const res = await api.post("/api/bookings", payload);
      const b = res.data;
      if (!b?.razorpayOrderId || !b?.razorpayKeyId) throw new Error("Payment could not be started. Please try again.");
      const created = b.createdAt ? new Date(b.createdAt).getTime() : Date.now();
      setHoldUntil(created + HOLD_MS);
      setQuote((q) => (q ? { ...q, totalAmount: Number(b.totalAmount), tokenPaid: Number(b.tokenPaid) } : q));
      mixpanel.track("booking_initiated", {
        booking_id: b.id, farmhouse_id: id, farmhouse_title: farmhouse?.title, total_amount: Number(b.totalAmount),
        token_amount: Number(b.tokenPaid), check_in: stay.checkIn, check_out: stay.checkOut, adults, children: kids,
      });
      openPayment({
        bookingId: b.id, orderId: b.razorpayOrderId, keyId: b.razorpayKeyId,
        amountPaise: Math.round(Number(b.tokenPaid) * 100), label: `${farmhouse?.title || "Stay"} · ${dateLabel || ""}`,
      });
    } catch (e: any) {
      Alert.alert("Couldn't start booking", apiError(e));
      loadCalendar();
    } finally {
      setPaying(false);
    }
  };

  const onPaymentResult = async (r: RazorpayResult) => {
    setShowPayment(false);
    if (r.kind === "dismiss") return; // hold banner explains what happens next
    if (r.kind === "error") {
      Alert.alert("Payment didn't go through", r.message);
      return;
    }
    setPaying(true);
    try {
      const v = await api.post("/api/bookings/verify", {
        razorpayPaymentId: r.paymentId, razorpayOrderId: r.orderId, razorpaySignature: r.signature,
      });
      const bookingId = v?.data?.booking?.id || order?.bookingId;
      if (!bookingId) throw new Error("Payment verified, but the booking wasn't returned.");
      hapticSuccess();
      await clearDraft();
      allowLeave.current = true;
      setHoldUntil(null);
      setDone({ bookingId, total: quote?.totalAmount ?? total, token: quote?.tokenPaid ?? token });
      mixpanel.track("booking_confirmed", {
        booking_id: bookingId, farmhouse_id: id, farmhouse_title: farmhouse?.title,
        total_amount: quote?.totalAmount, token_paid: quote?.tokenPaid, adults, children: kids, payment_id: r.paymentId,
      });
    } catch (e: any) {
      Alert.alert(
        "We couldn't confirm your payment",
        `${apiError(e)}\n\nIf money was deducted, your booking will be confirmed automatically — check My Bookings in a few minutes.`
      );
    } finally {
      setPaying(false);
    }
  };

  // ---- render: states -------------------------------------------------------
  if (!ready) {
    return (
      <View className="flex-1 bg-surface items-center justify-center">
        <ActivityIndicator color={colors.accentPrimary} />
      </View>
    );
  }
  if (loadError || !farmhouse) {
    return (
      <View className="flex-1 bg-surface items-center justify-center px-8">
        <Text className="text-text-muted text-center font-[Inter_500Medium]">{loadError || "Stay not found"}</Text>
        <TouchableOpacity onPress={() => router.back()} className="mt-5 px-6 py-3 rounded-full border border-border">
          <Text className="text-text-primary font-[Inter_600SemiBold]">Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const photo = getFullImageUrl(farmhouse.photos?.[0]);
  if (done) {
    return <SuccessScreen farmhouse={farmhouse} photo={photo} start={start!} end={end} type={type} slot={slot} total={done.total} token={done.token}
      onView={() => router.replace(`/bookings/${done.bookingId}`)} onHome={() => router.replace("/(tabs)/home")} />;
  }

  const included = quote?.includedGuests ?? farmhouse.capacity ?? 0;
  const maxGuests = quote?.maxGuests ?? farmhouse.maxIncludedGuests ?? farmhouse.capacity ?? 50;
  const extraFee = Number(farmhouse.extraGuestFee) || 0;
  const guests = adults + kids;
  const canNext = step === 0 ? whenValid : step === 1 ? !!quote && !quoteError && !quoteLoading : terms && !!quote && !paying;
  const ctaLabel = step < 2 ? "Continue" : `Pay ₹${formatINR(token)}`;

  // ---- render: flow ---------------------------------------------------------
  return (
    <KeyboardAvoidingView className="flex-1 bg-surface" behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {/* Header: close, stay, progress */}
      <View style={{ paddingTop: insets.top + 6 }} className="px-5 pb-3 bg-surface border-b border-border">
        <View className="flex-row items-center">
          {step > 0 && !holdActive ? (
            <TouchableOpacity onPress={() => setStep(step - 1)} hitSlop={10} className="w-10 h-10 rounded-full bg-card border border-border items-center justify-center">
              <ChevronLeft size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={askToLeave} hitSlop={10} className="w-10 h-10 rounded-full bg-card border border-border items-center justify-center">
              <X size={18} color={colors.textPrimary} />
            </TouchableOpacity>
          )}
          <Image source={{ uri: photo }} style={{ width: 40, height: 40, borderRadius: 12, marginLeft: 12 }} contentFit="cover" />
          <View className="flex-1 ml-3">
            <Text className="text-[15px] font-[Inter_800ExtraBold] text-text-primary" numberOfLines={1}>{farmhouse.title}</Text>
            <Text className="text-xs font-[Inter_500Medium] text-text-muted" numberOfLines={1}>{dateLabel || farmhouse.city || "Choose your dates"}</Text>
          </View>
          {step > 0 ? (
            <TouchableOpacity onPress={askToLeave} hitSlop={10} className="ml-2">
              <X size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
        <View className="flex-row mt-3 gap-1.5">
          {STEPS.map((s, i) => (
            <View key={s} className="flex-1">
              <View className={`h-1.5 rounded-full ${i <= step ? "bg-accent-primary" : "bg-border"}`} />
              <Text className={`mt-1 text-[11px] font-[Inter_700Bold] ${i === step ? "text-text-primary" : "text-text-muted"}`}>{i + 1}. {s}</Text>
            </View>
          ))}
        </View>
      </View>

      {holdActive ? (
        <View className="flex-row items-center bg-accent-premium/15 px-5 py-2.5">
          <Clock size={15} color={colors.accentPremium} />
          <Text className="ml-2 flex-1 text-xs font-[Inter_700Bold] text-text-primary">
            Slot held for you · {mmss(holdLeft)} left to pay
          </Text>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 140 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {step === 0 && (
          <>
            <Text className="text-2xl font-[Inter_800ExtraBold] text-text-primary mb-1">When's the plan? 🌴</Text>
            <Text className="text-sm font-[Inter_500Medium] text-text-muted mb-4">Prices update live for every date.</Text>

            {/* Stay type */}
            <View className="flex-row gap-2.5 mb-4">
              {([
                farmhouse.price12Hours ? { k: "12H" as StayType, t: "12 hours", s: "Day or night", Icon: Sun, p: farmhouse.price12Hours } : null,
                farmhouse.price24Hours ? { k: "24H" as StayType, t: "24 hours", s: "Day + night", Icon: Moon, p: farmhouse.price24Hours } : null,
                farmhouse.price24Hours ? { k: "CUSTOM" as StayType, t: "Multi-day", s: "2+ nights", Icon: CalendarDays, p: null } : null,
              ].filter(Boolean) as any[]).map((c) => {
                const on = type === c.k;
                return (
                  <TouchableOpacity key={c.k} onPress={() => pickType(c.k)} activeOpacity={0.85}
                    className={`flex-1 rounded-2xl p-3 border-2 ${on ? "border-accent-blue bg-accent-blue/10" : "border-border bg-card"}`}>
                    <c.Icon size={18} color={on ? colors.accentBlue : colors.textMuted} />
                    <Text className={`mt-1.5 text-sm font-[Inter_800ExtraBold] ${on ? "text-accent-blue" : "text-text-primary"}`}>{c.t}</Text>
                    <Text className="text-[10px] font-[Inter_500Medium] text-text-muted">{c.s}</Text>
                    {c.p ? <Text className="text-xs font-[Inter_700Bold] text-text-primary mt-1">from ₹{formatINR(c.p)}</Text> : null}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Quick picks */}
            {quickPicks.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 mb-4" contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
                {quickPicks.map((q) => {
                  const on = start === q.date;
                  return (
                    <TouchableOpacity key={q.label} onPress={() => { selectTick(); pickDate(q.date); }}
                      className={`px-4 py-2.5 rounded-full border ${on ? "bg-accent-blue border-accent-blue" : "bg-card border-border"}`}>
                      <Text className={`text-xs font-[Inter_800ExtraBold] ${on ? "text-white" : "text-text-primary"}`}>
                        {q.label} · {weekdayShort(q.date)} {parseDateStr(q.date).getDate()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <PowerCalendar
              byDate={byDate}
              type={type}
              start={start}
              end={end}
              onPick={pickDate}
              loading={calLoading}
              basePrice={type === "12H" ? farmhouse.price12Hours : farmhouse.price24Hours}
            />
            {!calLoading && calendar.length === 0 ? (
              <TouchableOpacity onPress={loadCalendar} className="mt-3 items-center">
                <Text className="text-sm font-[Inter_700Bold] text-danger">Couldn't load availability · Tap to retry</Text>
              </TouchableOpacity>
            ) : null}

            {type === "CUSTOM" && start && !end ? (
              <Text className="text-center text-sm font-[Inter_700Bold] text-accent-blue mt-3">Now tap your check-out day</Text>
            ) : null}

            {/* Slots */}
            {start && type !== "CUSTOM" && (
              <View className="mt-6">
                <Text className="text-lg font-[Inter_800ExtraBold] text-text-primary mb-3">Pick your time · {formatShortDate(start)}</Text>
                {slotsLoading ? (
                  <ActivityIndicator color={colors.accentBlue} style={{ paddingVertical: 12 }} />
                ) : slots.length === 0 ? (
                  <View className="bg-danger/10 rounded-2xl p-4">
                    <Text className="text-sm font-[Inter_800ExtraBold] text-danger">No {type === "12H" ? "12-hour" : "24-hour"} slot left on this day</Text>
                    <Text className="text-xs font-[Inter_500Medium] text-text-muted mt-1">Try a date with a green price, or switch stay type.</Text>
                  </View>
                ) : (
                  <View className="gap-2.5">
                    {slots.map((s) => {
                      const on = slot === s;
                      const h = slotHour(s);
                      const night = h >= 18 || h < 6;
                      const endH = h + (type === "12H" ? 12 : 24);
                      return (
                        <TouchableOpacity key={s} onPress={() => { selectTick(); setSlot(s); }} activeOpacity={0.85}
                          className={`flex-row items-center rounded-2xl p-4 border-2 ${on ? "border-accent-blue bg-accent-blue/10" : "border-border bg-card"}`}>
                          <View className={`w-11 h-11 rounded-xl items-center justify-center ${night ? "bg-accent-blue/15" : "bg-accent-premium/15"}`}>
                            {night ? <Moon size={20} color={colors.accentBlue} /> : <Sun size={20} color={colors.accentPremium} />}
                          </View>
                          <View className="flex-1 ml-3">
                            <Text className="text-base font-[Inter_800ExtraBold] text-text-primary">
                              {hourLabel(h)} → {hourLabel(endH)}{endH >= 24 ? " (next day)" : ""}
                            </Text>
                            <Text className="text-xs font-[Inter_500Medium] text-text-muted">
                              {type === "24H"
                                ? "Full day and night"
                                : night
                                  ? farmhouse.hasPool ? "Night stay · swim under the stars" : "Evening & overnight stay"
                                  : farmhouse.hasPool ? "Day out · pool time till evening" : "Day out till evening"}
                            </Text>
                          </View>
                          <View className={`w-6 h-6 rounded-full items-center justify-center ${on ? "bg-accent-blue" : "border-2 border-border"}`}>
                            {on ? <Check size={14} color="#FFFFFF" /> : null}
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            )}
          </>
        )}

        {step === 1 && (
          <>
            <Text className="text-2xl font-[Inter_800ExtraBold] text-text-primary mb-1">Who's coming? 🎉</Text>
            <Text className="text-sm font-[Inter_500Medium] text-text-muted mb-5">
              {included ? `${included} guests included` : "Guests"}{maxGuests ? ` · up to ${maxGuests}` : ""}
              {extraFee ? ` · ₹${formatINR(extraFee)} per extra guest` : ""}
            </Text>
            <Stepper Icon={Users} title="Adults" sub="Age 13+" value={adults} min={1} canAdd={guests < maxGuests}
              onChange={(v) => { selectTick(); setAdults(v); }} colors={colors} />
            <Stepper Icon={Baby} title="Children" sub="Age 2–12" value={kids} min={0} canAdd={guests < maxGuests}
              onChange={(v) => { selectTick(); setKids(v); }} colors={colors} />

            {/* Fill meter */}
            {maxGuests ? (
              <View className="mt-2 mb-5">
                <View className="h-2.5 rounded-full bg-border overflow-hidden flex-row">
                  <View style={{ width: `${Math.min(100, (Math.min(guests, included) / maxGuests) * 100)}%` }} className="bg-accent-primary" />
                  {guests > included ? (
                    <View style={{ width: `${Math.min(100, ((guests - included) / maxGuests) * 100)}%` }} className="bg-accent-premium" />
                  ) : null}
                </View>
                <Text className="text-xs font-[Inter_600SemiBold] text-text-muted mt-2">
                  {guests > included && extraFee
                    ? `${guests - included} extra guest${guests - included > 1 ? "s" : ""} · +₹${formatINR((guests - included) * extraFee)}`
                    : `${guests} of ${included || maxGuests} included — room for ${Math.max(0, (included || maxGuests) - guests)} more at no extra cost`}
                </Text>
              </View>
            ) : null}

            {quoteError ? (
              <View className="bg-danger/10 rounded-2xl p-4 flex-row">
                <Info size={16} color={colors.danger} />
                <Text className="ml-2 flex-1 text-sm font-[Inter_600SemiBold] text-danger">{quoteError}</Text>
              </View>
            ) : null}
          </>
        )}

        {step === 2 && (
          <>
            <Text className="text-2xl font-[Inter_800ExtraBold] text-text-primary mb-4">Almost there ✨</Text>

            <View className="rounded-3xl overflow-hidden mb-5">
              <Image source={{ uri: photo }} style={{ width: W - 40, height: 150 }} contentFit="cover" />
              <GradientScrim from="bottom" strength={0.85} />
              <View className="absolute bottom-0 left-0 right-0 p-4">
                <Text className="text-white text-lg font-[Inter_800ExtraBold]" numberOfLines={1}>{farmhouse.title}</Text>
                <Text className="text-white/85 text-xs font-[Inter_600SemiBold]">
                  {dateLabel}{slot && type !== "CUSTOM" ? ` · ${hourLabel(slotHour(slot))} check-in` : ""} · {guests} guest{guests > 1 ? "s" : ""}
                </Text>
              </View>
            </View>

            <View className="bg-card border border-border rounded-3xl p-4 mb-4">
              <Row label={type === "CUSTOM" ? `${quote?.nights || 0} night${(quote?.nights || 0) > 1 ? "s" : ""}` : type === "12H" ? "12-hour stay" : "24-hour stay"}
                value={`₹${formatINR(quote?.basePrice)}`} />
              {quote?.extraGuests ? (
                <Row label={`${quote.extraGuests} extra guest${quote.extraGuests > 1 ? "s" : ""} × ₹${formatINR(quote.extraGuestFeePerGuest)}`} value={`+₹${formatINR(quote.extraGuestFee)}`} />
              ) : null}
              {quote?.priceOverridden ? (
                <View className="flex-row items-center mb-2">
                  <Sparkles size={13} color={colors.accentRose} />
                  <Text className="ml-1.5 text-xs font-[Inter_700Bold] text-accent-rose">Special price for this date</Text>
                </View>
              ) : null}
              <View className="h-px bg-border my-2" />
              <Row label="Total" value={`₹${formatINR(quote?.totalAmount)}`} bold />
              <View className="mt-3 bg-accent-primary/10 rounded-2xl p-3">
                <View className="flex-row justify-between">
                  <Text className="text-sm font-[Inter_800ExtraBold] text-text-primary">Pay now</Text>
                  <Text className="text-sm font-[Inter_800ExtraBold] text-accent-primary">₹{formatINR(quote?.tokenPaid)}</Text>
                </View>
                {quote && quote.remainingDue > 0 ? (
                  <View className="flex-row justify-between mt-1">
                    <Text className="text-xs font-[Inter_500Medium] text-text-muted">Balance at check-in</Text>
                    <Text className="text-xs font-[Inter_700Bold] text-text-primary">₹{formatINR(quote.remainingDue)}</Text>
                  </View>
                ) : (
                  <Text className="text-xs font-[Inter_500Medium] text-text-muted mt-1">Multi-day stays are paid in full now</Text>
                )}
              </View>
            </View>

            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Anything for the host? Birthday setup, late arrival… (optional)"
              placeholderTextColor={colors.textMuted}
              multiline
              style={{ color: colors.textPrimary, minHeight: 72, textAlignVertical: "top" }}
              className="bg-card border border-border rounded-2xl p-4 mb-4 text-sm font-[Inter_500Medium]"
            />

            <TouchableOpacity onPress={() => { selectTick(); setTerms((t) => !t); }} className="flex-row items-start mb-4" accessibilityRole="checkbox" accessibilityState={{ checked: terms }}>
              <View className={`w-6 h-6 rounded-lg mr-3 items-center justify-center ${terms ? "bg-accent-primary" : "border-2 border-border"}`}>
                {terms ? <Check size={15} color="#FFFFFF" /> : null}
              </View>
              <Text className="flex-1 text-xs font-[Inter_500Medium] text-text-muted leading-5">
                I agree to the <Text className="text-accent-blue font-[Inter_700Bold]" onPress={() => router.push("/checkout/terms")}>booking terms and cancellation policy</Text>.
              </Text>
            </TouchableOpacity>

            <View className="flex-row items-center">
              <ShieldCheck size={15} color={colors.accentPrimary} />
              <Text className="ml-1.5 text-xs font-[Inter_600SemiBold] text-text-muted">Secure payment by Razorpay · booking confirmed instantly</Text>
            </View>
          </>
        )}
      </ScrollView>

      {/* Bottom bar */}
      <View className="absolute bottom-0 left-0 right-0 bg-card border-t border-border px-5 pt-3 flex-row items-center"
        style={{ paddingBottom: Math.max(insets.bottom, 12) + 4 }}>
        <View className="flex-1 pr-3">
          {total ? (
            <>
              <Text className="text-xl font-[Inter_800ExtraBold] text-text-primary">
                ₹{formatINR(total)}{quoteLoading ? <Text className="text-xs text-text-muted"> …</Text> : null}
              </Text>
              <Text className="text-[11px] font-[Inter_600SemiBold] text-accent-primary">
                {type === "CUSTOM" ? "Paid in full" : `Pay ₹${formatINR(token)} now to lock it`}
              </Text>
            </>
          ) : (
            <Text className="text-sm font-[Inter_600SemiBold] text-text-muted">
              {!start ? "Pick a date" : type === "CUSTOM" ? "Pick check-out" : "Pick a time"}
            </Text>
          )}
        </View>
        <TouchableOpacity disabled={!canNext} onPress={next} activeOpacity={0.85}
          className={`h-14 px-7 rounded-2xl items-center justify-center ${canNext ? "bg-accent-primary" : "bg-border"}`}>
          {paying ? <ActivityIndicator color="#FFFFFF" /> : <Text className="text-white font-[Inter_800ExtraBold] text-base">{ctaLabel}</Text>}
        </TouchableOpacity>
      </View>

      <RazorpayCheckout order={showPayment ? order : null} prefill={prefill} onResult={onPaymentResult} />
      <LeaveBookingSheet
        visible={leaveOpen}
        title={farmhouse.title}
        photo={photo}
        dateLabel={dateLabel}
        heldFor={holdActive ? mmss(holdLeft) : null}
        onStay={() => setLeaveOpen(false)}
        onLeave={() => leave(false)}
        onDiscard={() => leave(true)}
      />
    </KeyboardAvoidingView>
  );
}

function Stepper({ Icon, title, sub, value, min, canAdd, onChange, colors }: {
  Icon: any; title: string; sub: string; value: number; min: number; canAdd: boolean; onChange: (v: number) => void; colors: any;
}) {
  return (
    <View className="flex-row items-center bg-card border border-border rounded-3xl p-4 mb-3">
      <View className="w-11 h-11 rounded-xl bg-accent-blue/15 items-center justify-center">
        <Icon size={20} color={colors.accentBlue} />
      </View>
      <View className="flex-1 ml-3">
        <Text className="text-base font-[Inter_800ExtraBold] text-text-primary">{title}</Text>
        <Text className="text-xs font-[Inter_500Medium] text-text-muted">{sub}</Text>
      </View>
      <TouchableOpacity disabled={value <= min} onPress={() => onChange(value - 1)} onLongPress={() => onChange(Math.max(min, value - 5))}
        className={`w-10 h-10 rounded-full border-2 items-center justify-center ${value <= min ? "border-border opacity-40" : "border-accent-blue"}`}>
        <Minus size={18} color={colors.accentBlue} />
      </TouchableOpacity>
      <Text className="w-12 text-center text-xl font-[Inter_800ExtraBold] text-text-primary">{value}</Text>
      <TouchableOpacity disabled={!canAdd} onPress={() => onChange(value + 1)} onLongPress={() => onChange(value + 5)}
        className={`w-10 h-10 rounded-full items-center justify-center ${canAdd ? "bg-accent-blue" : "bg-border"}`}>
        <Plus size={18} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View className="flex-row justify-between mb-2">
      <Text className={`text-sm ${bold ? "font-[Inter_800ExtraBold] text-text-primary" : "font-[Inter_500Medium] text-text-muted"}`}>{label}</Text>
      <Text className={`text-sm ${bold ? "font-[Inter_800ExtraBold]" : "font-[Inter_700Bold]"} text-text-primary`}>{value}</Text>
    </View>
  );
}

function SuccessScreen({ farmhouse, photo, start, end, type, slot, total, token, onView, onHome }: {
  farmhouse: any; photo: string; start: string; end: string | null; type: StayType; slot: string | null; total: number; token: number;
  onView: () => void; onHome: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const daysTo = Math.round((parseDateStr(start).getTime() - parseDateStr(toDateStr(new Date())).getTime()) / 86_400_000);
  const when = type === "CUSTOM" && end ? `${formatShortDate(start)} – ${formatShortDate(end)}` : formatShortDate(start);
  const balance = Math.max(0, total - token);

  return (
    <View className="flex-1 bg-surface">
      <View style={{ height: height * 0.42 }}>
        <Image source={{ uri: photo }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
        <GradientScrim from="bottom" strength={0.9} />
        <View className="absolute bottom-0 left-0 right-0 p-6">
          <View className="flex-row items-center mb-2">
            <CheckCircle2 size={18} color="#10B981" />
            <Text className="ml-1.5 text-white text-xs font-[Inter_800ExtraBold] uppercase tracking-widest">Booking confirmed</Text>
          </View>
          <Text className="text-white text-[30px] leading-9 font-[Inter_800ExtraBold]">You're going to {farmhouse.title}! 🎉</Text>
        </View>
      </View>

      <View className="flex-1 px-6 pt-6" style={{ paddingBottom: insets.bottom + 16 }}>
        <View className="flex-row gap-3 mb-5">
          <View className="flex-1 bg-accent-sunset/10 rounded-3xl p-4 items-center">
            <Text className="text-3xl font-[Inter_800ExtraBold] text-accent-sunset">{daysTo <= 0 ? "Today" : daysTo}</Text>
            <Text className="text-xs font-[Inter_700Bold] text-text-primary">{daysTo <= 0 ? "it's on!" : daysTo === 1 ? "day to go" : "days to go"}</Text>
          </View>
          <View className="flex-[1.6] bg-card border border-border rounded-3xl p-4 justify-center">
            <Text className="text-sm font-[Inter_800ExtraBold] text-text-primary">{when}</Text>
            {slot && type !== "CUSTOM" ? <Text className="text-xs font-[Inter_500Medium] text-text-muted">Check-in {hourLabel(slotHour(slot))}</Text> : null}
            <Text className="text-xs font-[Inter_600SemiBold] text-accent-primary mt-1">
              ₹{formatINR(token)} paid{balance ? ` · ₹${formatINR(balance)} at check-in` : ""}
            </Text>
          </View>
        </View>

        <TouchableOpacity onPress={onView} activeOpacity={0.85} className="h-14 rounded-2xl bg-accent-primary flex-row items-center justify-center mb-3">
          <Ticket size={18} color="#FFFFFF" />
          <Text className="ml-2 text-white text-base font-[Inter_800ExtraBold]">View booking</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() =>
            Share.share({ message: `We're going to ${farmhouse.title}${farmhouse.city ? ` in ${farmhouse.city}` : ""} on ${when}! 🌴 Booked on StayGrid` }).catch(() => {})
          }
          activeOpacity={0.85}
          className="h-14 rounded-2xl border border-border bg-card flex-row items-center justify-center mb-3"
        >
          <Share2 size={18} color="#0066CC" />
          <Text className="ml-2 text-text-primary text-base font-[Inter_700Bold]">Tell the gang</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onHome} className="py-3 flex-row items-center justify-center">
          <Home size={15} color="#64748B" />
          <Text className="ml-1.5 text-text-muted text-sm font-[Inter_600SemiBold]">Back to home</Text>
        </TouchableOpacity>
      </View>
      <Confetti />
    </View>
  );
}
