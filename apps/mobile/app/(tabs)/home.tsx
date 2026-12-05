import { View, Text, ScrollView, TouchableOpacity, RefreshControl, useWindowDimensions } from "react-native";
import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowRight, Sparkles } from "lucide-react-native";
import { getApiUrl } from "../../lib/config";
import { api, authApi } from "../../lib/authApi";
import { useCategories, CategoryItem } from "../../lib/useCategories";
import { useThemeColors } from "../../lib/theme-colors";
import { useOpenDays } from "../../lib/useOpenDays";
import { addDaysStr, formatShortDate, parseDateStr, toDateStr, weekdayShort } from "../../lib/format";
import { FarmhouseCard, CardBadge } from "../../components/ui/FarmhouseCard";
import { LocationPickerModal } from "../../components/LocationPickerModal";
import { ReelCarousel } from "../../components/ReelCarousel";
import { ResumeBookingBanner } from "../../components/booking/ResumeBookingBanner";
import { CheckInExperienceModal } from "../../components/CheckInExperienceModal";
import { HomeHero, HeroSlide } from "../../components/home/HomeHero";
import { MoodTiles, SectionHeader } from "../../components/home/MoodTiles";
import { NotificationsSheet } from "../../components/home/NotificationsSheet";
import { AccountDrawer } from "../../components/home/AccountDrawer";

const API_URL = getApiUrl();

const listOf = (json: any): any[] => (Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : []);
const getJson = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);

/** The next Saturday and Sunday (today counts if it's the weekend). */
function upcomingWeekend(today: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < 8 && out.length < 2; i++) {
    const d = addDaysStr(today, i);
    const dow = parseDateStr(d).getDay();
    if (dow === 6 || dow === 0) out.push(d);
  }
  return out;
}

export default function HomeScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const { categories } = useCategories();

  const [stays, setStays] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [topRated, setTopRated] = useState<any[]>([]);
  const [deals, setDeals] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [firstName, setFirstName] = useState("Guest");
  const [userProfile, setUserProfile] = useState<any>(null);
  const [hasUnread, setHasUnread] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [selectedCity, setSelectedCity] = useState<string | null>(null);

  // ---- user ----------------------------------------------------------------
  useEffect(() => {
    (async () => {
      try {
        const session = await authApi.getSession();
        const user = session?.user || JSON.parse((await AsyncStorage.getItem("user")) || "null");
        if (session?.user) await AsyncStorage.setItem("user", JSON.stringify(session.user));
        if (user) {
          setUserProfile(user);
          if (user.name) setFirstName(user.name.split(" ")[0]);
        }
        if (session?.user) {
          api.get("/api/notifications/me")
            .then((res: any) => setHasUnread((Array.isArray(res.data) ? res.data : []).some((n: any) => !n.readAt)))
            .catch(() => {});
        }
      } catch {}
    })();
  }, []);

  // ---- content ---------------------------------------------------------------
  const load = useCallback(async () => {
    const [all, rated, dealList, bannerList] = await Promise.all([
      getJson(`${API_URL}/api/farmhouses?limit=20`),
      getJson(`${API_URL}/api/farmhouses?limit=10&sortBy=rating`),
      getJson(`${API_URL}/api/farmhouses/cancelled-deals`),
      getJson(`${API_URL}/api/hero-banners`),
    ]);
    const active = (l: any[]) => l.filter((f) => f.isActive !== false);
    setStays(active(listOf(all)));
    setTotal(all?.meta?.total || listOf(all).length);
    setTopRated(active(listOf(rated)).filter((f) => Number(f.reviewCount) > 0));
    setDeals(Array.isArray(dealList) ? dealList.filter((d: any) => d.reopened) : []);
    setBanners(
      (Array.isArray(bannerList) ? bannerList : [])
        .filter((b: any) => b.isActive !== false && b.imageUrl)
        .sort((a: any, b: any) => (a.order || 0) - (b.order || 0))
    );
    setLoading(false);
    setRefreshing(false);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // ---- derived ---------------------------------------------------------------
  const today = toDateStr(new Date());
  const weekend = useMemo(() => upcomingWeekend(today), [today]);
  const featured = stays.filter((f) => f.isFeatured);
  const weekendPool = featured.length >= 3 ? featured : stays;
  const openDays = useOpenDays(weekendPool.slice(0, 12).map((f) => f.id), weekend[0] || null, weekend.length ? 2 : 0);

  const weekendBadges = (id: string): CardBadge[] => {
    const days = openDays[id];
    if (!days) return [];
    return weekend.map((d) => {
      const o = days.find((x) => x.date === d);
      const free = !!o && (o.day || o.night);
      return { text: `${weekdayShort(d)} ${parseDateStr(d).getDate()} ${free ? "✓ free" : "booked"}`, tone: free ? "good" : "bad" };
    });
  };
  const weekendRail = useMemo(() => {
    const list = weekendPool.slice(0, 12);
    const freeCount = (id: string) => (openDays[id] || []).filter((d) => d.day || d.night).length;
    return [...list].sort((a, b) => freeCount(b.id) - freeCount(a.id));
  }, [weekendPool, openDays]);

  const slides: HeroSlide[] = useMemo(() => {
    if (banners.length) {
      return banners.map((b) => ({ id: b.id, imageUrl: b.imageUrl, heading: b.heading, subheading: b.subheading, onPress: () => router.push("/farmhouse/all") }));
    }
    // No admin banners yet: let real stays be the hero.
    return (featured.length ? featured : stays)
      .filter((f) => f.photos?.[0])
      .slice(0, 4)
      .map((f) => ({ id: f.id, imageUrl: f.photos[0], heading: f.title, subheading: f.city || "Featured stay", onPress: () => router.push(`/farmhouse/${f.id}`) }));
  }, [banners, featured, stays, router]);

  const onMood = (c: CategoryItem) => {
    if (c.filterKey === "location") setShowLocationModal(true);
    else router.push(`/farmhouse/all?category=${encodeURIComponent(c.filterKey)}`);
  };

  const heroCardW = Math.min(width - 56, 340);

  return (
    <View className="flex-1 bg-surface">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.accentBlue} />}
      >
        <HomeHero
          slides={slides}
          name={firstName}
          hasUnread={hasUnread}
          onMenu={() => setShowSidebar(true)}
          onBell={() => setShowNotifications(true)}
          onSearch={() => router.push("/search")}
          onWhere={() => setShowLocationModal(true)}
          onWhen={() => router.push("/farmhouse/all?sheet=date")}
          onWho={() => router.push("/farmhouse/all?sheet=guests")}
        />

        <View className="mt-2">
          <ResumeBookingBanner />
        </View>

        <MoodTiles categories={categories} cityLabel={selectedCity} onPick={onMood} />

        {/* Free this weekend */}
        {loading ? (
          <View className="mt-8 px-5">
            <View className="h-5 w-48 bg-border rounded-full mb-3" />
            <View style={{ width: heroCardW, height: heroCardW * 1.15 }} className="bg-border rounded-[28px] opacity-60" />
          </View>
        ) : weekendRail.length > 0 ? (
          <View className="mt-8">
            <SectionHeader
              title={weekend.length && weekend[0] === today ? "Free this weekend 🌞" : "Make it this weekend 🌞"}
              sub={weekend.length ? `${formatShortDate(weekend[0])}${weekend[1] ? ` & ${formatShortDate(weekend[1])}` : ""} · live availability` : undefined}
              action="See all"
              onAction={() => router.push("/farmhouse/all")}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={heroCardW + 16} decelerationRate="fast"
              contentContainerStyle={{ paddingLeft: 20, paddingRight: 4 }}>
              {weekendRail.map((f) => (
                <FarmhouseCard key={f.id} item={f} variant="hero" width={heroCardW} badges={weekendBadges(f.id)} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Dates that reopened after a cancellation */}
        {deals.length > 0 && (
          <View className="mt-8">
            <SectionHeader
              title="Dates just opened up ⚡"
              sub="Someone cancelled — these slots are free again"
              action="See all"
              onAction={() => router.push("/farmhouse/all?category=cancelled")}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingLeft: 20, paddingRight: 4 }}>
              {deals.map((f) => (
                <FarmhouseCard
                  key={f.id}
                  item={f}
                  variant="compact"
                  width={180}
                  badges={[{ text: `Free ${formatShortDate(f.reopened.date)}`, tone: "deal" }]}
                  onPress={() => router.push({ pathname: "/book/[id]", params: { id: f.id, date: f.reopened.date } })}
                />
              ))}
            </ScrollView>
          </View>
        )}

        <View className="mt-4">
          <ReelCarousel />
        </View>

        {/* Loved by guests */}
        {(topRated.length > 0 || stays.length > 0) && (
          <View className="mt-4">
            <SectionHeader
              title={topRated.length ? "Loved by guests ⭐" : "New on StayGrid ✨"}
              sub={topRated.length ? "Highest rated by people who stayed" : "Fresh stays to discover"}
              action="See all"
              onAction={() => router.push(topRated.length ? "/farmhouse/all?category=sortBy%3Drating" : "/farmhouse/all")}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingLeft: 20, paddingRight: 4 }}>
              {(topRated.length ? topRated : stays.slice(0, 10)).map((f) => (
                <FarmhouseCard key={f.id} item={f} variant="compact" width={180} />
              ))}
            </ScrollView>
          </View>
        )}

        {/* Browse everything */}
        {total > 0 && (
          <TouchableOpacity activeOpacity={0.9} onPress={() => router.push("/farmhouse/all")} className="mx-5 mt-8 rounded-3xl overflow-hidden">
            <LinearGradient colors={["#0EA5A4", "#0066CC"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 20, flexDirection: "row", alignItems: "center" }}>
              <Sparkles size={26} color="#FFFFFF" />
              <View className="flex-1 mx-3">
                <Text className="text-white text-lg font-[Inter_800ExtraBold]">Browse all {total} stays</Text>
                <Text className="text-white/85 text-xs font-[Inter_500Medium]">Filter by date, group size, pool, turf & more</Text>
              </View>
              <ArrowRight size={22} color="#FFFFFF" />
            </LinearGradient>
          </TouchableOpacity>
        )}
      </ScrollView>

      <NotificationsSheet
        visible={showNotifications}
        onClose={() => setShowNotifications(false)}
        onLoaded={(list) => setHasUnread(list.some((n) => !n.readAt))}
      />
      <AccountDrawer visible={showSidebar} onClose={() => setShowSidebar(false)} userProfile={userProfile} firstName={firstName} />
      <LocationPickerModal
        visible={showLocationModal}
        selectedCity={selectedCity}
        onSelectCity={(city) => {
          setSelectedCity(city);
          router.push(city ? `/farmhouse/all?city=${encodeURIComponent(city)}` : "/farmhouse/all");
        }}
        onClose={() => setShowLocationModal(false)}
      />
      <CheckInExperienceModal />
    </View>
  );
}
