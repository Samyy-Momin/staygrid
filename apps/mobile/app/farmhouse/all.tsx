import { View, Text, TouchableOpacity, ActivityIndicator, FlatList, ScrollView, RefreshControl, Platform, useWindowDimensions, Switch } from "react-native";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import {
  ChevronLeft, Search, CalendarDays, Users, MapPin, ArrowUpDown, Map as MapIcon, List, Check, Minus, Plus, RotateCcw, SearchX,
} from "lucide-react-native";
import { getApiUrl } from "../../lib/config";
import { useThemeColors } from "../../lib/theme-colors";
import { useCategories } from "../../lib/useCategories";
import { useOpenDays, openLabel } from "../../lib/useOpenDays";
import { addDaysStr, formatShortDate, parseDateStr, toDateStr, weekdayShort, compactINR } from "../../lib/format";
import { selectTick } from "../../lib/haptics";
import { FarmhouseCard, CardBadge } from "../../components/ui/FarmhouseCard";
import { BottomSheet } from "../../components/ui/BottomSheet";
import { LocationPickerModal } from "../../components/LocationPickerModal";
import { SkeletonCard } from "../../components/SkeletonCard";

const API_URL = getApiUrl();
const PAGE = 10;
type Sort = "recommended" | "rating" | "price_asc" | "price_desc";
const SORTS: { key: Sort; label: string }[] = [
  { key: "recommended", label: "Recommended" },
  { key: "rating", label: "Top rated" },
  { key: "price_asc", label: "Price: low to high" },
  { key: "price_desc", label: "Price: high to low" },
];
const HAS_MAP = Platform.OS === "ios" || !!process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || null;

export default function AllFarmhousesScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams();
  const { categories } = useCategories();

  // ---- filters --------------------------------------------------------------
  const initialCat = first(params.category as any);
  const [category, setCategory] = useState<string | null>(initialCat === "all" || initialCat === "sortBy=rating" ? null : initialCat);
  const [sort, setSort] = useState<Sort>(initialCat === "sortBy=rating" ? "rating" : "recommended");
  const [city, setCity] = useState<string | null>(first(params.city as any));
  const [date, setDate] = useState<string | null>(null);
  const [guests, setGuests] = useState(0);
  const [onlyFree, setOnlyFree] = useState(false);
  const [view, setView] = useState<"list" | "map">("list");
  const [sheet, setSheet] = useState<null | "date" | "guests" | "sort">(
    first(params.sheet as any) === "date" ? "date" : first(params.sheet as any) === "guests" ? "guests" : null
  );
  const [showCity, setShowCity] = useState(false);

  // ---- data -----------------------------------------------------------------
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const reqId = useRef(0);
  const isDeals = category === "cancelled";

  const fetchPage = useCallback(
    async (p: number) => {
      const my = ++reqId.current;
      try {
        let list: any[] = [];
        let more = false;
        let count = 0;
        if (isDeals) {
          const r = await fetch(`${API_URL}/api/farmhouses/cancelled-deals`);
          const j = r.ok ? await r.json() : [];
          list = (Array.isArray(j) ? j : []).filter((f: any) => f.reopened && (!city || (f.city || "").toLowerCase().includes(city.toLowerCase())));
          count = list.length;
        } else {
          const q = new URLSearchParams({ page: String(p), limit: String(PAGE) });
          if (city) q.set("city", city);
          if (guests) q.set("minGuests", String(guests));
          if (sort !== "recommended") q.set("sortBy", sort);
          if (category === "featured") q.set("isFeatured", "true");
          else if (category) q.set(category, "true");
          const r = await fetch(`${API_URL}/api/farmhouses?${q.toString()}`);
          const j = r.ok ? await r.json() : null;
          list = (Array.isArray(j?.data) ? j.data : []).filter((f: any) => f.isActive !== false);
          count = j?.meta?.total ?? list.length;
          more = p < (j?.meta?.totalPages || 1);
        }
        if (my !== reqId.current) return; // a newer filter change won
        setItems((prev) => (p === 1 ? list : [...prev, ...list.filter((f) => !prev.some((x) => x.id === f.id))]));
        setTotal(count);
        setHasMore(more);
        setPage(p);
      } catch (e) {
        console.error("Failed to fetch farmhouses", e);
      } finally {
        if (my === reqId.current) {
          setLoading(false);
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [isDeals, city, guests, sort, category]
  );

  useEffect(() => {
    setLoading(true);
    fetchPage(1);
  }, [fetchPage]);

  const open = useOpenDays(items.map((f) => f.id), date, 1);
  const badgesFor = (f: any): CardBadge[] => {
    if (isDeals && f.reopened) return [{ text: `Reopened · ${formatShortDate(f.reopened.date)}`, tone: "deal" }];
    if (!date) return [];
    const d = open[f.id]?.[0];
    if (!d) return [];
    const label = openLabel(d);
    return [{ text: label ? `${weekdayShort(date)} ${parseDateStr(date).getDate()} · ${label}` : `Booked ${formatShortDate(date)}`, tone: label ? "good" : "bad" }];
  };
  const visible = useMemo(() => {
    if (!date || !onlyFree) return items;
    return items.filter((f) => {
      const d = open[f.id]?.[0];
      return d && (d.day || d.night);
    });
  }, [items, date, onlyFree, open]);

  const openStay = (f: any) => {
    // With a date picked, go straight to booking that date.
    if (isDeals && f.reopened) router.push({ pathname: "/book/[id]", params: { id: f.id, date: f.reopened.date } });
    else if (date && openLabel(open[f.id]?.[0])) router.push({ pathname: "/book/[id]", params: { id: f.id, date } });
    else router.push(`/farmhouse/${f.id}`);
  };

  const anyFilter = !!(category || city || date || guests || sort !== "recommended");
  const clearAll = () => {
    setCategory(null);
    setCity(null);
    setDate(null);
    setGuests(0);
    setSort("recommended");
    setOnlyFree(false);
  };

  const vibeChips = categories.filter((c) => c.filterKey !== "location" && c.filterKey !== "sortBy=rating");
  const catName = vibeChips.find((c) => c.filterKey === category)?.name;
  const title = isDeals ? "Dates just opened up" : catName ? catName : city ? `Stays in ${city}` : "All farmhouses";

  // ---- render -----------------------------------------------------------------
  const header = (
    <View className="bg-surface border-b border-border">
      <View className="flex-row items-center px-4 pt-2 pb-2">
        <TouchableOpacity onPress={() => router.back()} hitSlop={10} className="w-10 h-10 rounded-full bg-card border border-border items-center justify-center">
          <ChevronLeft size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View className="flex-1 mx-3">
          <Text className="text-lg font-[Inter_800ExtraBold] text-text-primary" numberOfLines={1}>{title}</Text>
          <Text className="text-xs font-[Inter_500Medium] text-text-muted">
            {loading ? "Finding stays…" : `${date && onlyFree ? visible.length : total} stay${total === 1 ? "" : "s"}${date ? ` · ${formatShortDate(date)}` : ""}`}
          </Text>
        </View>
        {HAS_MAP ? (
          <TouchableOpacity onPress={() => { selectTick(); setView(view === "list" ? "map" : "list"); }} hitSlop={8}
            className="h-10 px-3 rounded-full bg-card border border-border flex-row items-center mr-2">
            {view === "list" ? <MapIcon size={16} color={colors.textPrimary} /> : <List size={16} color={colors.textPrimary} />}
            <Text className="ml-1.5 text-xs font-[Inter_700Bold] text-text-primary">{view === "list" ? "Map" : "List"}</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity onPress={() => router.push("/search")} hitSlop={8} className="w-10 h-10 rounded-full bg-card border border-border items-center justify-center">
          <Search size={18} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* Primary filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 10, gap: 8 }}>
        <FilterChip Icon={CalendarDays} label={date ? formatShortDate(date) : "Any date"} on={!!date} onPress={() => setSheet("date")} colors={colors} />
        <FilterChip Icon={Users} label={guests ? `${guests}+ guests` : "Guests"} on={!!guests} onPress={() => setSheet("guests")} colors={colors} />
        <FilterChip Icon={MapPin} label={city || "Anywhere"} on={!!city} onPress={() => setShowCity(true)} colors={colors} />
        <FilterChip Icon={ArrowUpDown} label={SORTS.find((s) => s.key === sort)!.label} on={sort !== "recommended"} onPress={() => setSheet("sort")} colors={colors} />
        {anyFilter ? <FilterChip Icon={RotateCcw} label="Reset" on={false} onPress={clearAll} colors={colors} /> : null}
      </ScrollView>

      {/* Vibes */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12, gap: 8 }}>
        {vibeChips.map((c) => {
          const on = category === c.filterKey;
          return (
            <TouchableOpacity key={String(c.id)} onPress={() => { selectTick(); setCategory(on ? null : c.filterKey); }}
              className={`flex-row items-center px-3.5 py-2 rounded-full ${on ? "bg-text-primary" : "bg-card border border-border"}`}>
              {c.Icon ? <c.Icon size={14} color={on ? colors.surface : colors.textMuted} /> : null}
              <Text className={`ml-1.5 text-xs font-[Inter_700Bold] ${on ? "text-surface" : "text-text-primary"}`}>
                {c.filterKey === "cancelled" ? "Just opened" : c.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {date ? (
        <View className="flex-row items-center justify-between px-5 pb-3">
          <Text className="text-xs font-[Inter_700Bold] text-text-primary">Only show stays free on {formatShortDate(date)}</Text>
          <Switch value={onlyFree} onValueChange={(v) => { selectTick(); setOnlyFree(v); }} trackColor={{ true: colors.accentPrimary, false: colors.border }} />
        </View>
      ) : null}
    </View>
  );

  const empty = (
    <View className="items-center px-8 pt-16">
      <View className="w-16 h-16 rounded-full bg-card border border-border items-center justify-center mb-4">
        <SearchX size={26} color={colors.textMuted} />
      </View>
      <Text className="text-lg font-[Inter_800ExtraBold] text-text-primary text-center">
        {date && onlyFree ? `Nothing free on ${formatShortDate(date)}` : isDeals ? "No reopened dates right now" : "No stays match yet"}
      </Text>
      <Text className="text-sm font-[Inter_500Medium] text-text-muted text-center mt-1 mb-5">
        {isDeals ? "When someone cancels, the freed-up date shows here." : "Try one of these:"}
      </Text>
      <View className="w-full gap-2.5">
        {date && onlyFree ? (
          <>
            <Suggestion label={`Try ${formatShortDate(addDaysStr(date, 1))}`} onPress={() => setDate(addDaysStr(date, 1))} />
            <Suggestion label="Show all stays, even booked" onPress={() => setOnlyFree(false)} />
          </>
        ) : null}
        {city ? <Suggestion label="Search all cities" onPress={() => setCity(null)} /> : null}
        {guests ? <Suggestion label="Any group size" onPress={() => setGuests(0)} /> : null}
        {anyFilter ? <Suggestion label="Clear all filters" onPress={clearAll} primary /> : null}
      </View>
    </View>
  );

  const pinned = visible.filter((f) => f.latitude != null && f.longitude != null && Number.isFinite(Number(f.latitude)) && Number.isFinite(Number(f.longitude)));

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={["top"]}>
      {header}

      {loading ? (
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <SkeletonCard />
          <SkeletonCard />
        </ScrollView>
      ) : view === "map" ? (
        <MapResults items={pinned} total={visible.length} badgesFor={badgesFor} onOpen={openStay} width={width} />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(f) => f.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => <FarmhouseCard item={item} variant="wide" badges={badgesFor(item)} onPress={() => openStay(item)} />}
          ListEmptyComponent={empty}
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (!loadingMore && hasMore) {
              setLoadingMore(true);
              fetchPage(page + 1);
            }
          }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchPage(1); }} tintColor={colors.accentBlue} />}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.accentBlue} style={{ paddingVertical: 16 }} /> : undefined}
        />
      )}

      <DateSheet visible={sheet === "date"} value={date} onClose={() => setSheet(null)} onChange={(d) => { setDate(d); if (!d) setOnlyFree(false); setSheet(null); }} />
      <GuestsSheet visible={sheet === "guests"} value={guests} onClose={() => setSheet(null)} onChange={(g) => { setGuests(g); setSheet(null); }} />
      <BottomSheet visible={sheet === "sort"} onClose={() => setSheet(null)} title="Sort by">
        {SORTS.map((s) => (
          <TouchableOpacity key={s.key} onPress={() => { selectTick(); setSort(s.key); setSheet(null); }} className="flex-row items-center py-3.5 border-b border-border">
            <Text className={`flex-1 text-base ${sort === s.key ? "font-[Inter_800ExtraBold] text-text-primary" : "font-[Inter_500Medium] text-text-primary"}`}>{s.label}</Text>
            {sort === s.key ? <Check size={18} color={colors.accentBlue} /> : null}
          </TouchableOpacity>
        ))}
      </BottomSheet>
      <LocationPickerModal visible={showCity} selectedCity={city} onSelectCity={(c) => setCity(c)} onClose={() => setShowCity(false)} />
    </SafeAreaView>
  );
}

function FilterChip({ Icon, label, on, onPress, colors }: { Icon: any; label: string; on: boolean; onPress: () => void; colors: any }) {
  return (
    <TouchableOpacity onPress={() => { selectTick(); onPress(); }}
      className={`flex-row items-center px-3.5 h-10 rounded-full border ${on ? "bg-accent-blue/10 border-accent-blue" : "bg-card border-border"}`}>
      <Icon size={15} color={on ? colors.accentBlue : colors.textPrimary} />
      <Text className={`ml-1.5 text-xs font-[Inter_800ExtraBold] ${on ? "text-accent-blue" : "text-text-primary"}`} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  );
}

function Suggestion({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  return (
    <TouchableOpacity onPress={onPress} className={`h-12 rounded-2xl items-center justify-center ${primary ? "bg-accent-primary" : "bg-card border border-border"}`}>
      <Text className={`text-sm font-[Inter_800ExtraBold] ${primary ? "text-white" : "text-text-primary"}`}>{label}</Text>
    </TouchableOpacity>
  );
}

/** Three weeks of dates as big tappable pills, weekends tinted. */
function DateSheet({ visible, value, onClose, onChange }: { visible: boolean; value: string | null; onClose: () => void; onChange: (d: string | null) => void }) {
  const today = toDateStr(new Date());
  const days = Array.from({ length: 21 }, (_, i) => addDaysStr(today, i));
  return (
    <BottomSheet visible={visible} onClose={onClose} title="When are you going?"
      footer={
        <TouchableOpacity onPress={() => onChange(null)} className="h-12 rounded-2xl border border-border items-center justify-center">
          <Text className="text-sm font-[Inter_700Bold] text-text-primary">Any date</Text>
        </TouchableOpacity>
      }>
      <View className="flex-row flex-wrap -mx-1">
        {days.map((d, i) => {
          const on = d === value;
          const dow = parseDateStr(d).getDay();
          const wk = dow === 0 || dow === 6;
          return (
            <View key={d} className="p-1" style={{ width: "14.2857%" }}>
              <TouchableOpacity onPress={() => { selectTick(); onChange(d); }}
                className={`items-center py-2 rounded-2xl ${on ? "bg-accent-blue" : wk ? "bg-accent-sunset/10" : "bg-card border border-border"}`}>
                <Text className={`text-[10px] font-[Inter_700Bold] ${on ? "text-white" : wk ? "text-accent-sunset" : "text-text-muted"}`}>
                  {i === 0 ? "Today" : weekdayShort(d)}
                </Text>
                <Text className={`text-base font-[Inter_800ExtraBold] ${on ? "text-white" : "text-text-primary"}`}>{parseDateStr(d).getDate()}</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </BottomSheet>
  );
}

function GuestsSheet({ visible, value, onClose, onChange }: { visible: boolean; value: number; onClose: () => void; onChange: (n: number) => void }) {
  const colors = useThemeColors();
  const [n, setN] = useState(value || 10);
  useEffect(() => {
    if (visible) setN(value || 10);
  }, [visible, value]);
  const presets = [2, 10, 20, 30, 50];
  return (
    <BottomSheet visible={visible} onClose={onClose} title="How many of you?"
      footer={
        <View className="flex-row gap-3">
          <TouchableOpacity onPress={() => onChange(0)} className="flex-1 h-12 rounded-2xl border border-border items-center justify-center">
            <Text className="text-sm font-[Inter_700Bold] text-text-primary">Any size</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => onChange(n)} className="flex-[2] h-12 rounded-2xl bg-accent-primary items-center justify-center">
            <Text className="text-sm font-[Inter_800ExtraBold] text-white">Show stays for {n}+</Text>
          </TouchableOpacity>
        </View>
      }>
      <View className="flex-row items-center justify-center py-4">
        <TouchableOpacity onPress={() => { selectTick(); setN(Math.max(1, n - 1)); }} onLongPress={() => setN(Math.max(1, n - 5))}
          className="w-12 h-12 rounded-full border-2 border-accent-blue items-center justify-center">
          <Minus size={20} color={colors.accentBlue} />
        </TouchableOpacity>
        <Text className="w-28 text-center text-5xl font-[Inter_800ExtraBold] text-text-primary">{n}</Text>
        <TouchableOpacity onPress={() => { selectTick(); setN(n + 1); }} onLongPress={() => setN(n + 5)}
          className="w-12 h-12 rounded-full bg-accent-blue items-center justify-center">
          <Plus size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
      <View className="flex-row justify-center gap-2 pb-2">
        {presets.map((p) => (
          <TouchableOpacity key={p} onPress={() => { selectTick(); setN(p); }}
            className={`px-4 py-2 rounded-full ${n === p ? "bg-accent-blue" : "bg-card border border-border"}`}>
            <Text className={`text-xs font-[Inter_800ExtraBold] ${n === p ? "text-white" : "text-text-primary"}`}>{p}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </BottomSheet>
  );
}

/** Price bubbles on a map; tap one to preview the stay at the bottom. */
function MapResults({ items, total, badgesFor, onOpen, width }: {
  items: any[]; total: number; badgesFor: (f: any) => CardBadge[]; onOpen: (f: any) => void; width: number;
}) {
  const [selected, setSelected] = useState<any>(null);
  const region = useMemo(() => {
    if (!items.length) return { latitude: 19.2, longitude: 73.1, latitudeDelta: 1.2, longitudeDelta: 1.2 }; // Mumbai region
    const lats = items.map((f) => Number(f.latitude));
    const lngs = items.map((f) => Number(f.longitude));
    const pad = 0.08;
    return {
      latitude: (Math.min(...lats) + Math.max(...lats)) / 2,
      longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2,
      latitudeDelta: Math.max(0.08, Math.max(...lats) - Math.min(...lats) + pad),
      longitudeDelta: Math.max(0.08, Math.max(...lngs) - Math.min(...lngs) + pad),
    };
  }, [items]);

  return (
    <View className="flex-1">
      <MapView
        style={{ flex: 1 }}
        provider={process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ? PROVIDER_GOOGLE : undefined}
        initialRegion={region}
        onPress={() => setSelected(null)}
      >
        {items.map((f) => {
          const on = selected?.id === f.id;
          return (
            <Marker key={f.id} coordinate={{ latitude: Number(f.latitude), longitude: Number(f.longitude) }} onPress={(e) => { e.stopPropagation(); selectTick(); setSelected(f); }}
              tracksViewChanges={false}>
              <View className={`px-2.5 py-1.5 rounded-full border ${on ? "bg-text-primary border-text-primary" : "bg-card border-border"}`}
                style={{ shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4 }}>
                <Text className={`text-xs font-[Inter_800ExtraBold] ${on ? "text-surface" : "text-text-primary"}`}>{compactINR(f.price12Hours || f.price24Hours)}</Text>
              </View>
            </Marker>
          );
        })}
      </MapView>
      {items.length < total ? (
        <View className="absolute top-3 self-center bg-card border border-border px-3 py-1.5 rounded-full">
          <Text className="text-[11px] font-[Inter_700Bold] text-text-muted">{total - items.length} stays have no map pin yet</Text>
        </View>
      ) : null}
      {selected ? (
        <View className="absolute bottom-5 left-4 right-4 bg-card rounded-[28px] p-2 pb-0"
          style={{ shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 12 }}>
          <FarmhouseCard item={selected} variant="wide" width={width - 48} badges={badgesFor(selected)} onPress={() => onOpen(selected)} />
        </View>
      ) : null}
    </View>
  );
}
