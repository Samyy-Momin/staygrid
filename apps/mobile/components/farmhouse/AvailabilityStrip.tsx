import { useMemo } from "react";
import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import { addDaysStr, toDateStr, isWeekendStr, priceForDay, weekdayShort, parseDateStr, compactINR } from "../../lib/format";
import { selectTick } from "../../lib/haptics";

/**
 * Next 14 days with the real price under each date. Fully booked days are
 * struck out; the cheapest open day gets a "Best price" tag.
 */
export function AvailabilityStrip({
  farmhouse,
  bookedDates,
  onSelect,
  days = 14,
}: {
  farmhouse: any;
  bookedDates: string[];
  onSelect: (dateStr: string) => void;
  days?: number;
}) {
  const type: "12H" | "24H" = farmhouse?.price12Hours ? "12H" : "24H";
  const cells = useMemo(() => {
    const today = toDateStr(new Date());
    const booked = new Set(bookedDates);
    const list = Array.from({ length: days }, (_, i) => {
      const date = addDaysStr(today, i);
      return {
        date,
        booked: booked.has(date),
        weekend: isWeekendStr(date),
        price: priceForDay(farmhouse, date, type),
        label: i === 0 ? "Today" : i === 1 ? "Tmrw" : weekdayShort(date),
      };
    });
    const open = list.filter((c) => !c.booked && c.price > 0);
    const min = open.length ? Math.min(...open.map((c) => c.price)) : 0;
    const max = open.length ? Math.max(...open.map((c) => c.price)) : 0;
    return list.map((c) => ({ ...c, best: !c.booked && min < max && c.price === min }));
  }, [farmhouse, bookedDates, days, type]);

  const freeWeekend = cells.find((c) => c.weekend && !c.booked);

  return (
    <View>
      <View className="flex-row justify-between items-end mb-3">
        <View>
          <Text className="text-lg font-[Inter_800ExtraBold] text-text-primary">Pick your day</Text>
          <Text className="text-xs font-[Inter_500Medium] text-text-muted">
            {type === "12H" ? "12-hour price" : "24-hour price"} · tap a date to book
          </Text>
        </View>
        {freeWeekend && (
          <View className="bg-accent-sunset/15 px-2.5 py-1 rounded-full">
            <Text className="text-[11px] font-[Inter_700Bold] text-accent-sunset">
              {weekdayShort(freeWeekend.date)} {parseDateStr(freeWeekend.date).getDate()} is open
            </Text>
          </View>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 20 }}>
        {cells.map((c) => (
          <TouchableOpacity
            key={c.date}
            disabled={c.booked}
            activeOpacity={0.8}
            onPress={() => {
              selectTick();
              onSelect(c.date);
            }}
            className={`mr-2.5 w-[68px] rounded-2xl py-3 items-center border ${
              c.booked
                ? "bg-card border-border opacity-50"
                : c.best
                  ? "bg-accent-primary/10 border-accent-primary"
                  : c.weekend
                    ? "bg-accent-sunset/10 border-accent-sunset/40"
                    : "bg-card border-border"
            }`}
          >
            <Text className={`text-[11px] font-[Inter_700Bold] ${c.weekend ? "text-accent-sunset" : "text-text-muted"}`}>{c.label}</Text>
            <Text className={`text-xl font-[Inter_800ExtraBold] text-text-primary ${c.booked ? "line-through" : ""}`}>
              {parseDateStr(c.date).getDate()}
            </Text>
            <Text className={`text-[10px] font-[Inter_700Bold] ${c.booked ? "text-danger" : c.best ? "text-accent-primary" : "text-text-primary"}`}>
              {c.booked ? "Booked" : compactINR(c.price)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}
