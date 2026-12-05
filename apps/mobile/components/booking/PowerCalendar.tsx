import { useMemo, useRef, useState } from "react";
import { View, Text, TouchableOpacity, FlatList, useWindowDimensions, ActivityIndicator } from "react-native";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { CalendarDay, StayType } from "../../lib/bookingApi";
import { addDaysStr, compactINR, parseDateStr, toDateStr } from "../../lib/format";
import { useThemeColors } from "../../lib/theme-colors";
import { selectTick } from "../../lib/haptics";

const MONTHS_AHEAD = 4;
const CELL_H = 58;

export type DayInfo = CalendarDay & { selectable: boolean; price: number };

/** Can a stay of `type` start on `date`, given the calendar? */
export function canStart(type: StayType, date: string, byDate: Map<string, CalendarDay>): boolean {
  const d = byDate.get(date);
  if (!d) return false;
  if (type === "12H") return d.day === "free" || d.night === "free";
  const next = byDate.get(addDaysStr(date, 1));
  if (type === "24H") return (d.day === "free" && d.night === "free") || (d.night === "free" && next?.day === "free");
  return d.status === "free"; // CUSTOM starts 10 AM and needs the full day+night
}

/** Every night in [start, end) must be fully free for a multi-day stay. */
export function rangeIsFree(start: string, end: string, byDate: Map<string, CalendarDay>): boolean {
  for (let cur = start; cur < end; cur = addDaysStr(cur, 1)) {
    if (byDate.get(cur)?.status !== "free") return false;
  }
  return true;
}

export const priceOf = (type: StayType, d?: CalendarDay) => (d ? (type === "12H" ? d.price12Hours : d.price24Hours) : 0);

export function PowerCalendar({
  byDate,
  type,
  start,
  end,
  onPick,
  loading,
  basePrice,
}: {
  byDate: Map<string, CalendarDay>;
  type: StayType;
  start: string | null;
  end: string | null;
  onPick: (date: string) => void;
  loading?: boolean;
  /** Normal weekday price, so owner discounts can be flagged as deals. */
  basePrice: number;
}) {
  const colors = useThemeColors();
  const { width: screenW } = useWindowDimensions();
  // Card sits inside 20px screen padding and has a 1px border.
  const pageW = screenW - 40 - 2;
  const PAD = 8;
  const cellW = (pageW - PAD * 2) / 7;
  const listRef = useRef<FlatList>(null);
  const today = toDateStr(new Date());

  const months = useMemo(() => {
    const now = new Date();
    return Array.from({ length: MONTHS_AHEAD + 1 }, (_, i) => new Date(now.getFullYear(), now.getMonth() + i, 1));
  }, []);
  const initialMonth = useMemo(() => {
    if (!start) return 0;
    const s = parseDateStr(start);
    const i = months.findIndex((m) => m.getFullYear() === s.getFullYear() && m.getMonth() === s.getMonth());
    return Math.max(0, i);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [page, setPage] = useState(initialMonth);

  const go = (p: number) => {
    const next = Math.max(0, Math.min(months.length - 1, p));
    listRef.current?.scrollToIndex({ index: next, animated: true });
    setPage(next);
  };

  return (
    <View className="bg-card border border-border rounded-3xl py-4">
      <View className="flex-row justify-between items-center px-4 mb-2">
        <TouchableOpacity disabled={page === 0} onPress={() => go(page - 1)} hitSlop={10}
          className={`w-9 h-9 rounded-full border border-border items-center justify-center ${page === 0 ? "opacity-30" : ""}`}>
          <ChevronLeft size={18} color={colors.textPrimary} />
        </TouchableOpacity>
        <View className="items-center">
          <Text className="text-base font-[Inter_800ExtraBold] text-text-primary">
            {months[page].toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
          </Text>
          {loading ? <ActivityIndicator size="small" color={colors.accentBlue} style={{ marginTop: 2 }} /> : null}
        </View>
        <TouchableOpacity disabled={page === months.length - 1} onPress={() => go(page + 1)} hitSlop={10}
          className={`w-9 h-9 rounded-full border border-border items-center justify-center ${page === months.length - 1 ? "opacity-30" : ""}`}>
          <ChevronRight size={18} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <View className="flex-row mb-1" style={{ paddingHorizontal: PAD }}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <Text key={i} style={{ width: cellW }} className={`text-center text-[11px] font-[Inter_700Bold] ${i === 0 || i === 6 ? "text-accent-sunset" : "text-text-muted"}`}>{d}</Text>
        ))}
      </View>

      <FlatList
        ref={listRef}
        data={months}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={initialMonth}
        getItemLayout={(_, i) => ({ length: pageW, offset: pageW * i, index: i })}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / pageW))}
        keyExtractor={(m) => m.toISOString()}
        style={{ width: pageW }}
        renderItem={({ item: month }) => (
          <MonthGrid
            month={month}
            width={pageW}
            pad={PAD}
            cellW={cellW}
            byDate={byDate}
            type={type}
            start={start}
            end={end}
            today={today}
            basePrice={basePrice}
            onPick={(d) => {
              selectTick();
              onPick(d);
            }}
          />
        )}
      />

      <View className="flex-row flex-wrap justify-center gap-x-4 gap-y-1 mt-2 pt-3 mx-4 border-t border-border">
        <Legend dot={<View className="w-2.5 h-2.5 rounded-full bg-accent-primary" />} label="Best price" />
        {type === "12H" && <Legend dot={<View className="w-2 h-2 rounded-full bg-accent-premium" />} label="Day free" />}
        {type === "12H" && <Legend dot={<View className="w-2 h-2 rounded-full bg-accent-blue" />} label="Night free" />}
        <Legend dot={<Text className="text-[11px] text-text-muted line-through font-[Inter_700Bold]">12</Text>} label="Full" />
      </View>
    </View>
  );
}

function MonthGrid({
  month, width, pad, cellW, byDate, type, start, end, today, basePrice, onPick,
}: {
  month: Date; width: number; pad: number; cellW: number; byDate: Map<string, CalendarDay>; type: StayType;
  start: string | null; end: string | null; today: string; basePrice: number; onPick: (d: string) => void;
}) {
  const y = month.getFullYear();
  const m = month.getMonth();
  const lead = new Date(y, m, 1).getDay();
  const count = new Date(y, m + 1, 0).getDate();
  const dates = Array.from({ length: count }, (_, i) => toDateStr(new Date(y, m, i + 1)));

  // Cheapest open day this month (only flagged when prices actually vary).
  const { min, max } = useMemo(() => {
    const prices = dates.filter((d) => d >= today && canStart(type, d, byDate)).map((d) => priceOf(type, byDate.get(d))).filter(Boolean);
    return { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 };
  }, [byDate, type, m, y, today]); // eslint-disable-line react-hooks/exhaustive-deps

  const cells: (string | null)[] = [...Array(lead).fill(null), ...dates];
  return (
    <View style={{ width, paddingHorizontal: pad }} className="flex-row flex-wrap">
      {cells.map((d, i) => {
        if (!d) return <View key={`e${i}`} style={{ width: cellW, height: CELL_H }} />;
        const info = byDate.get(d);
        const past = d < today;
        const known = !!info;
        const ok = !past && known && canStart(type, d, byDate);
        const isStart = d === start;
        const isEnd = d === end;
        const inRange = !!start && !!end && d > start && d < end;
        const selected = isStart || isEnd;
        const price = priceOf(type, info);
        const best = ok && min < max && price === min;
        const deal = ok && !!info?.priceOverridden && price > 0 && price < basePrice;
        const partial = ok && type === "12H" && info?.status === "partial";
        // For a multi-day end date we only need the previous nights free, so allow it.
        const endPickable = type === "CUSTOM" && !!start && !end && d > start && !past && known;
        const tappable = ok || endPickable;

        return (
          <TouchableOpacity key={d} disabled={!tappable} onPress={() => onPick(d)} style={{ width: cellW, height: CELL_H, padding: 2 }}>
            <View
              className={`flex-1 items-center justify-center rounded-2xl ${
                selected ? "bg-accent-blue" : inRange ? "bg-accent-blue/15" : d === today ? "border border-accent-blue/50" : ""
              }`}
            >
              {deal && !selected ? (
                <View className="absolute top-0.5 right-0.5 bg-accent-rose rounded px-0.5">
                  <Text className="text-[7px] text-white font-[Inter_800ExtraBold]">DEAL</Text>
                </View>
              ) : null}
              <Text
                className={`text-[15px] font-[Inter_700Bold] ${selected ? "text-white" : tappable ? "text-text-primary" : "text-text-muted"} ${
                  known && !past && !ok && !endPickable ? "line-through" : ""
                }`}
                style={past ? { opacity: 0.3 } : undefined}
              >
                {parseDateStr(d).getDate()}
              </Text>
              {!past && known ? (
                ok ? (
                  <Text className={`text-[9px] font-[Inter_700Bold] ${selected ? "text-white/90" : best ? "text-accent-primary" : "text-text-muted"}`}>
                    {compactINR(price)}
                  </Text>
                ) : endPickable ? (
                  <Text className="text-[9px] font-[Inter_600SemiBold] text-text-muted">out</Text>
                ) : (
                  <Text className="text-[9px] font-[Inter_600SemiBold] text-danger">Full</Text>
                )
              ) : null}
              {partial && !selected ? (
                <View className="flex-row gap-0.5 mt-0.5">
                  {info?.day === "free" ? <View className="w-1.5 h-1.5 rounded-full bg-accent-premium" /> : null}
                  {info?.night === "free" ? <View className="w-1.5 h-1.5 rounded-full bg-accent-blue" /> : null}
                </View>
              ) : null}
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function Legend({ dot, label }: { dot: React.ReactNode; label: string }) {
  return (
    <View className="flex-row items-center">
      {dot}
      <Text className="ml-1.5 text-[11px] font-[Inter_600SemiBold] text-text-muted">{label}</Text>
    </View>
  );
}
