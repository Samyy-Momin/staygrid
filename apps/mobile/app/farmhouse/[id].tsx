import { View, Text, TouchableOpacity, ActivityIndicator, Linking, Animated, Share, useWindowDimensions, ScrollView } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { useState, useMemo, useCallback, useRef } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import {
  MapPin, Star, Heart, Users, BedDouble, ChevronLeft, ChevronRight, Share2, Phone, Navigation, ShieldCheck, Droplets, Tent, Snowflake, Film, Wallet, BadgeCheck,
} from "lucide-react-native";
import { useFavoriteStore } from "../../lib/store";
import { getApiUrl, getFullImageUrl } from "../../lib/config";
import { useThemeColors } from "../../lib/theme-colors";
import { mixpanel } from "../../lib/mixpanel";
import { formatINR, tokenFor } from "../../lib/format";
import { tapLight } from "../../lib/haptics";
import { PhotoCarousel, GalleryItem } from "../../components/ui/PhotoCarousel";
import { PhotoViewer } from "../../components/ui/PhotoViewer";
import { GradientScrim } from "../../components/ui/GradientScrim";
import { RatingPill } from "../../components/ui/RatingPill";
import { MediaCover } from "../../components/ui/MediaCover";
import { StickyCTA } from "../../components/ui/StickyCTA";
import { FarmhouseCard } from "../../components/ui/FarmhouseCard";
import { buildAmenities } from "../../components/farmhouse/amenities";
import { AmenitiesSheet } from "../../components/farmhouse/AmenitiesSheet";
import { AvailabilityStrip } from "../../components/farmhouse/AvailabilityStrip";
import { DayTimeline } from "../../components/farmhouse/DayTimeline";

const API_URL = getApiUrl();
const TABS = ["Overview", "Amenities", "Reviews", "Location"] as const;
type Tab = (typeof TABS)[number];
const AMENITY_PREVIEW = 8;
const REVIEW_PREVIEW = 6;

export default function FarmhouseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { width: W, height: H } = useWindowDimensions();
  const heroH = Math.min(Math.round(H * 0.56), 500);

  const [farmhouse, setFarmhouse] = useState<any>(null);
  const [nearby, setNearby] = useState<any[]>([]);
  const [bookedDates, setBookedDates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [amenitiesOpen, setAmenitiesOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  const [headerOn, setHeaderOn] = useState(false);

  const toggleFavorite = useFavoriteStore((s) => s.toggleFavorite);
  const isFavorite = useFavoriteStore((s) => s.isFavorite(id as string));

  // ---- data ---------------------------------------------------------------
  const tracked = useRef(false);
  const loadBookedDates = useCallback(() => {
    if (!id) return;
    fetch(`${API_URL}/api/bookings/booked-dates?farmhouseId=${id}`)
      .then((r) => r.json())
      .then((d) => setBookedDates(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, [id]);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await fetch(`${API_URL}/api/farmhouses/${id}`);
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setFarmhouse(data);
      setError("");

      if (!tracked.current) {
        tracked.current = true;
        mixpanel.track("farmhouse_viewed", {
          farmhouse_id: id, farmhouse_title: data?.title, city: data?.city, state: data?.state,
          price_12h: data?.price12Hours, price_24h: data?.price24Hours, has_pool: data?.hasPool, has_turf: data?.hasTurf,
        });
        fetch(`${API_URL}/api/admin/marketing/event`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ farmhouseId: id, eventType: "VIEW_FARMHOUSE" }),
        }).catch(() => null);
      }

      // Same city first; fall back to any stays if the city has none.
      const cityQ = data?.city ? `&city=${encodeURIComponent(data.city)}` : "";
      const pick = async (url: string) => {
        const r = await fetch(url).catch(() => null);
        if (!r?.ok) return [];
        const j = await r.json();
        const list = Array.isArray(j.data) ? j.data : Array.isArray(j) ? j : [];
        return list.filter((x: any) => x.id !== id && x.isActive !== false);
      };
      let list = await pick(`${API_URL}/api/farmhouses?limit=10${cityQ}`);
      if (list.length === 0 && cityQ) list = await pick(`${API_URL}/api/farmhouses?limit=10`);
      setNearby(list);
    } catch {
      setError("Could not load farmhouse details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  // One loader, run on focus, so a newly written review shows up on return.
  useFocusEffect(
    useCallback(() => {
      load();
      loadBookedDates();
    }, [load, loadBookedDates])
  );

  // ---- derived ------------------------------------------------------------
  const photoCount = (farmhouse?.photos || []).filter(Boolean).length;
  const gallery: GalleryItem[] = useMemo(() => {
    const photos: GalleryItem[] = (farmhouse?.photos || []).filter(Boolean).map((p: string) => ({ kind: "photo", uri: getFullImageUrl(p) }));
    const vids: GalleryItem[] = (farmhouse?.exploreMedia || [])
      .filter((m: any) => m?.mediaUrl)
      .map((m: any) => ({ kind: "video", media: { ...m, farmhouse: { title: farmhouse?.title, photos: farmhouse?.photos } } }));
    const all = [...photos, ...vids];
    return all.length ? all : [{ kind: "photo", uri: getFullImageUrl(null) }];
  }, [farmhouse]);
  const reels = gallery.slice(photoCount).filter((g): g is Extract<GalleryItem, { kind: "video" }> => g.kind === "video");

  const amenities = useMemo(() => buildAmenities(farmhouse), [farmhouse]);

  // ---- scroll + tabs ------------------------------------------------------
  const scrollY = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<any>(null);
  const sectionY = useRef<Record<Tab, number>>({ Overview: 0, Amenities: 0, Reviews: 0, Location: 0 });
  const contentY = useRef(0);
  const headerH = insets.top + 52 + 44;

  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
    useNativeDriver: true,
    listener: (e: any) => {
      const raw = e.nativeEvent.contentOffset.y;
      const show = raw > heroH - 120;
      setHeaderOn((prev) => (prev === show ? prev : show));
      const y = raw + headerH + 8;
      let current: Tab = "Overview";
      for (const t of TABS) if (sectionY.current[t] && y >= sectionY.current[t]) current = t;
      setActiveTab((prev) => (prev === current ? prev : current));
    },
  });

  const jumpTo = (t: Tab) => {
    tapLight();
    scrollRef.current?.scrollTo({ y: Math.max(0, sectionY.current[t] - headerH), animated: true });
  };
  // Sections live inside the content card, so add the card's own offset.
  const mark = (t: Tab) => (e: any) => {
    sectionY.current[t] = contentY.current + e.nativeEvent.layout.y;
  };

  const headerOpacity = scrollY.interpolate({ inputRange: [heroH - 160, heroH - 80], outputRange: [0, 1], extrapolate: "clamp" });
  const heroScale = scrollY.interpolate({ inputRange: [-220, 0], outputRange: [1.5, 1], extrapolateRight: "clamp" });
  const heroShift = scrollY.interpolate({ inputRange: [-220, 0, heroH], outputRange: [-110, 0, heroH * 0.35], extrapolate: "clamp" });

  const openBooking = (date?: string) => {
    router.push({ pathname: "/book/[id]", params: date ? { id: id as string, date } : { id: id as string } });
  };

  const share = () => {
    if (!farmhouse) return;
    Share.share({
      message: `${farmhouse.title} · ${[farmhouse.city, farmhouse.state].filter(Boolean).join(", ")} — from ₹${formatINR(farmhouse.price12Hours || farmhouse.price24Hours)} on StayGrid`,
    }).catch(() => {});
  };

  // ---- states -------------------------------------------------------------
  if (loading) {
    return (
      <View className="flex-1 bg-surface">
        <View style={{ height: heroH }} className="bg-border" />
        <View className="p-5">
          <View className="h-4 w-32 bg-border rounded-full mb-3" />
          <View className="h-7 w-64 bg-border rounded-full mb-6" />
          <ActivityIndicator color={colors.accentPrimary} />
        </View>
      </View>
    );
  }

  if (error || !farmhouse) {
    return (
      <View className="flex-1 bg-surface items-center justify-center px-8">
        <Text className="text-text-muted font-[Inter_500Medium] text-center">{error || "Farmhouse not found"}</Text>
        <View className="flex-row gap-3 mt-5">
          <TouchableOpacity onPress={() => router.back()} className="px-6 py-3 rounded-full border border-border">
            <Text className="text-text-primary font-[Inter_600SemiBold]">Go back</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => { setLoading(true); load(); }} className="px-6 py-3 bg-accent-primary rounded-full">
            <Text className="text-white font-[Inter_600SemiBold]">Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const f = farmhouse;
  const place = [f.city, f.state].filter(Boolean).join(", ");
  const fromPrice = Number(f.price12Hours || f.price24Hours) || 0;
  const fromUnit = f.price12Hours ? "12h" : "24h";
  const lockAmount = tokenFor(f, fromPrice);
  const reviews: any[] = f.reviews || [];
  const reviewCount = Number(f.reviewCount) || reviews.length;
  const hasCoords = f.latitude != null && f.longitude != null && Number.isFinite(Number(f.latitude)) && Number.isFinite(Number(f.longitude));

  const highlights = [
    f.hasPool && { Icon: Droplets, color: colors.accentTeal, text: f.poolSize ? `${f.poolSize} ft pool` : "Private pool" },
    f.hasTurf && { Icon: Tent, color: colors.accentNature, text: "Turf" },
    f.capacity && { Icon: Users, color: colors.accentBlue, text: `Up to ${f.capacity} guests` },
    f.roomCount && { Icon: BedDouble, color: colors.accentBlue, text: `${f.roomCount} BHK` },
    f.acRoomCount > 0 && { Icon: Snowflake, color: colors.accentBlue, text: `${f.acRoomCount} AC rooms` },
  ].filter(Boolean) as { Icon: any; color: string; text: string }[];

  const toggleFav = () => {
    tapLight();
    toggleFavorite(id as string);
  };

  return (
    <View className="flex-1 bg-surface">
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 130 }}
      >
        {/* ---------- HERO: every photo + reel, swipeable, tap for full screen ---------- */}
        <Animated.View style={{ height: heroH, transform: [{ translateY: heroShift }, { scale: heroScale }] }}>
          <PhotoCarousel items={gallery} width={W} height={heroH} onPressItem={setViewerIndex} dotsBottom={44} />
          <GradientScrim from="both" strength={0.8} />
          <View pointerEvents="none" className="absolute left-0 right-0 px-5" style={{ bottom: 64 }}>
            {place ? (
              <View className="flex-row items-center mb-1">
                <MapPin size={13} color="#FFFFFF" />
                <Text className="ml-1 text-white/90 text-xs font-[Inter_700Bold] uppercase tracking-widest">{place}</Text>
              </View>
            ) : null}
            <Text className="text-white text-[30px] leading-9 font-[Inter_800ExtraBold] mb-2" numberOfLines={2}>{f.title}</Text>
            <View className="flex-row items-center gap-2">
              <RatingPill rating={f.avgRating} count={reviewCount} />
              {f.isTrusted ? (
                <View className="flex-row items-center bg-black/55 border border-white/20 px-2.5 py-1 rounded-full">
                  <BadgeCheck size={11} color="#10B981" />
                  <Text className="ml-1 text-white text-[11px] font-[Inter_700Bold]">Trusted host</Text>
                </View>
              ) : null}
            </View>
          </View>
        </Animated.View>

        {/* ---------- CONTENT ---------- */}
        <View onLayout={(e) => { contentY.current = e.nativeEvent.layout.y; }} className="bg-surface -mt-7 rounded-t-[28px] pt-5">
          {/* OVERVIEW */}
          <View onLayout={mark("Overview")} className="px-5">
            {highlights.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 mb-5" contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
                {highlights.map((h) => (
                  <View key={h.text} className="flex-row items-center bg-card border border-border rounded-full px-3.5 py-2">
                    <h.Icon size={15} color={h.color} />
                    <Text className="ml-1.5 text-xs font-[Inter_700Bold] text-text-primary">{h.text}</Text>
                  </View>
                ))}
              </ScrollView>
            )}

            <AvailabilityStrip farmhouse={f} bookedDates={bookedDates} onSelect={openBooking} />

            <View className="flex-row gap-3 mt-5">
              {f.price12Hours ? (
                <PriceBox title="12 hours" sub="10 AM–9 PM or 10 PM–9 AM" weekday={f.price12Hours} weekend={f.weekendPrice12Hours} />
              ) : null}
              {f.price24Hours ? (
                <PriceBox title="24 hours" sub="Full day + night" weekday={f.price24Hours} weekend={f.weekendPrice24Hours} />
              ) : null}
            </View>

            {reels.length > 0 && (
              <View className="mt-7">
                <View className="flex-row items-center mb-3">
                  <Film size={18} color={colors.accentRose} />
                  <Text className="ml-2 text-lg font-[Inter_800ExtraBold] text-text-primary">Video tour</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5" contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
                  {reels.map((g, i) => (
                    <TouchableOpacity key={g.media.id || i} activeOpacity={0.9} onPress={() => setViewerIndex(photoCount + i)}>
                      <MediaCover media={g.media} style={{ width: 128, height: 210, borderRadius: 20 }} />
                      {g.media.caption ? (
                        <View className="absolute bottom-0 left-0 right-0 p-2.5 rounded-b-[20px] overflow-hidden">
                          <GradientScrim from="bottom" strength={0.85} />
                          <Text className="text-white text-[11px] font-[Inter_700Bold]" numberOfLines={2}>{g.media.caption}</Text>
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <View className="mt-7">
              <DayTimeline farmhouse={f} />
            </View>
          </View>

          {/* AMENITIES */}
          <View onLayout={mark("Amenities")} className="px-5 mt-8">
            <Text className="text-xl font-[Inter_800ExtraBold] text-text-primary mb-4">What's waiting for you</Text>
            {amenities.length === 0 ? (
              <Text className="text-sm text-text-muted font-[Inter_500Medium] mb-3">The host hasn't listed amenities yet.</Text>
            ) : (
              <View className="flex-row flex-wrap -mx-1.5">
                {amenities.slice(0, AMENITY_PREVIEW).map((a) => (
                  <View key={a.key} className="w-1/4 px-1.5 mb-3 items-center">
                    <View style={{ backgroundColor: a.color + "1F" }} className="w-14 h-14 rounded-2xl items-center justify-center mb-1.5">
                      <a.Icon size={24} color={a.color} />
                    </View>
                    <Text className="text-[11px] font-[Inter_600SemiBold] text-text-primary text-center" numberOfLines={2}>{a.label}</Text>
                  </View>
                ))}
              </View>
            )}
            <TouchableOpacity
              onPress={() => setAmenitiesOpen(true)}
              className="mt-1 py-3.5 rounded-2xl border border-border bg-card flex-row items-center justify-center"
            >
              <Text className="text-sm font-[Inter_700Bold] text-text-primary mr-1">
                {amenities.length > AMENITY_PREVIEW ? `Show all ${amenities.length} amenities` : "Rooms, beds & details"}
              </Text>
              <ChevronRight size={16} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* REVIEWS */}
          <View onLayout={mark("Reviews")} className="mt-9">
            <View className="px-5 flex-row justify-between items-center mb-4">
              <View className="flex-row items-center">
                {reviewCount > 0 && <Star size={20} color="#F59E0B" fill="#F59E0B" />}
                <Text className="ml-1.5 text-xl font-[Inter_800ExtraBold] text-text-primary">
                  {reviewCount > 0 ? `${Number(f.avgRating).toFixed(1)} · ${reviewCount} review${reviewCount > 1 ? "s" : ""}` : "Reviews"}
                </Text>
              </View>
              <TouchableOpacity onPress={() => router.push({ pathname: "/reviews/new", params: { farmhouseId: id } })}>
                <Text className="text-sm font-[Inter_700Bold] text-accent-blue">Write one</Text>
              </TouchableOpacity>
            </View>
            {reviews.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
                {reviews.slice(0, REVIEW_PREVIEW).map((r: any, i: number) => (
                  <View key={r.id || i} style={{ width: W * 0.74 }} className="bg-card border border-border rounded-3xl p-4">
                    <View className="flex-row mb-2">
                      {Array.from({ length: 5 }, (_, s) => (
                        <Star key={s} size={13} color="#F59E0B" fill={s < Math.round(r.rating || 0) ? "#F59E0B" : "transparent"} />
                      ))}
                    </View>
                    {r.comment ? (
                      <Text className="text-sm text-text-primary font-[Inter_500Medium] leading-5" numberOfLines={4}>{r.comment}</Text>
                    ) : null}
                    <View className="flex-row items-center mt-3">
                      <View className="w-8 h-8 rounded-full bg-accent-blue/15 items-center justify-center mr-2">
                        <Text className="text-accent-blue font-[Inter_800ExtraBold] text-xs">{(r.user?.name || "G").charAt(0).toUpperCase()}</Text>
                      </View>
                      <View>
                        <Text className="text-xs font-[Inter_700Bold] text-text-primary">{r.user?.name || "Guest"}</Text>
                        <Text className="text-[10px] text-text-muted">
                          {r.createdAt ? new Date(r.createdAt).toLocaleDateString("en-IN", { month: "short", year: "numeric" }) : ""}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </ScrollView>
            ) : (
              <View className="mx-5 bg-accent-sunset/10 rounded-3xl p-5">
                <Text className="text-base font-[Inter_800ExtraBold] text-text-primary">New on StayGrid ✨</Text>
                <Text className="text-xs font-[Inter_500Medium] text-text-muted mt-1">Be among the first guests — and the first to review it.</Text>
              </View>
            )}
            {reviewCount > REVIEW_PREVIEW && (
              <TouchableOpacity onPress={() => router.push(`/reviews/${id}`)} className="mx-5 mt-3 py-3.5 rounded-2xl border border-border items-center">
                <Text className="text-sm font-[Inter_700Bold] text-text-primary">Read all {reviewCount} reviews</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* LOCATION + GOOD TO KNOW */}
          <View onLayout={mark("Location")} className="px-5 mt-9">
            <Text className="text-xl font-[Inter_800ExtraBold] text-text-primary mb-1">Where you'll be</Text>
            <Text className="text-xs font-[Inter_500Medium] text-text-muted mb-3">
              {[f.streetAddress, f.city, f.state, f.postalCode].filter(Boolean).join(", ") || place}
            </Text>
            <View className="h-52 rounded-3xl overflow-hidden border border-border">
              {hasCoords && process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ? (
                <MapView
                  provider={PROVIDER_GOOGLE}
                  style={{ flex: 1 }}
                  scrollEnabled={false}
                  initialRegion={{ latitude: Number(f.latitude), longitude: Number(f.longitude), latitudeDelta: 0.035, longitudeDelta: 0.035 }}
                  accessibilityLabel="Farmhouse location map"
                >
                  <Marker coordinate={{ latitude: Number(f.latitude), longitude: Number(f.longitude) }} title={f.title} />
                </MapView>
              ) : (
                <View className="flex-1 items-center justify-center bg-card px-6">
                  <MapPin size={22} color={colors.textMuted} />
                  <Text className="text-center text-xs text-text-muted mt-2">
                    {hasCoords ? "Map preview isn't available in this build." : "The host hasn't pinned the exact location yet."}
                  </Text>
                </View>
              )}
            </View>
            {hasCoords && (
              <TouchableOpacity
                onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${f.latitude},${f.longitude}`)}
                className="mt-3 py-3.5 rounded-2xl bg-card border border-border flex-row items-center justify-center"
              >
                <Navigation size={15} color={colors.accentBlue} />
                <Text className="ml-2 text-sm font-[Inter_700Bold] text-accent-blue">Get directions</Text>
              </TouchableOpacity>
            )}

            <View className="mt-6 bg-card border border-border rounded-3xl px-4 py-2">
              <InfoRow icon={<Wallet size={17} color={colors.accentPrimary} />} title={`Lock your date with ₹${formatINR(lockAmount)}`} sub="Balance is paid later, as per the booking terms" />
              <InfoRow icon={<ShieldCheck size={17} color={colors.accentBlue} />} title="Secure online payment" sub="Booking confirmed as soon as the token is paid" />
              {f.hostName ? <InfoRow icon={<BadgeCheck size={17} color={colors.accentPremium} />} title={`Hosted by ${f.hostName}`} /> : null}
              {(f.contactNumbers || []).filter(Boolean).map((num: string) => (
                <TouchableOpacity key={num} onPress={() => Linking.openURL(`tel:${num.replace(/\s/g, "")}`)}>
                  <InfoRow icon={<Phone size={17} color={colors.accentBlue} />} title={num} sub="Tap to call" />
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* NEARBY */}
          {nearby.length > 0 && (
            <View className="mt-9">
              <View className="px-5 flex-row justify-between items-center mb-3">
                <Text className="text-xl font-[Inter_800ExtraBold] text-text-primary">{f.city ? `More in ${f.city}` : "You might also love"}</Text>
                <TouchableOpacity onPress={() => router.push(f.city ? `/farmhouse/all?city=${encodeURIComponent(f.city)}` : "/farmhouse/all")}>
                  <Text className="text-sm font-[Inter_700Bold] text-accent-blue">See all</Text>
                </TouchableOpacity>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingLeft: 20, paddingRight: 4 }}>
                {nearby.map((item) => (
                  <FarmhouseCard key={item.id} item={item} variant="compact" width={180} />
                ))}
              </ScrollView>
            </View>
          )}
        </View>
      </Animated.ScrollView>

      {/* ---------- Floating buttons over the hero ---------- */}
      <View className="absolute left-0 right-0 flex-row justify-between px-4" style={{ top: insets.top + 6 }}>
        <RoundButton onPress={() => router.back()}><ChevronLeft size={22} color="#FFFFFF" /></RoundButton>
        <View className="flex-row gap-2.5">
          <RoundButton onPress={share}><Share2 size={18} color="#FFFFFF" /></RoundButton>
          <RoundButton onPress={toggleFav}>
            <Heart size={19} color={isFavorite ? "#F43F5E" : "#FFFFFF"} fill={isFavorite ? "#F43F5E" : "transparent"} />
          </RoundButton>
        </View>
      </View>

      {/* ---------- Solid header + section tabs once the hero scrolls away ---------- */}
      <Animated.View
        pointerEvents={headerOn ? "auto" : "none"}
        style={{
          opacity: headerOpacity, position: "absolute", top: 0, left: 0, right: 0, paddingTop: insets.top,
          backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border,
        }}
      >
        <View className="h-[52px] flex-row items-center px-4">
          <TouchableOpacity onPress={() => router.back()} hitSlop={10} className="w-9 h-9 items-center justify-center">
            <ChevronLeft size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text className="flex-1 mx-2 text-base font-[Inter_800ExtraBold] text-text-primary" numberOfLines={1}>{f.title}</Text>
          <TouchableOpacity onPress={share} hitSlop={10} className="w-9 h-9 items-center justify-center">
            <Share2 size={18} color={colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={toggleFav} hitSlop={10} className="w-9 h-9 items-center justify-center">
            <Heart size={19} color={isFavorite ? "#F43F5E" : colors.textPrimary} fill={isFavorite ? "#F43F5E" : "transparent"} />
          </TouchableOpacity>
        </View>
        <View className="h-11 flex-row px-3">
          {TABS.map((t) => {
            const on = activeTab === t;
            return (
              <TouchableOpacity key={t} onPress={() => jumpTo(t)} className="mr-1 px-2.5 justify-center">
                <Text className={`text-sm font-[Inter_700Bold] ${on ? "text-text-primary" : "text-text-muted"}`}>{t}</Text>
                <View className={`absolute bottom-0 left-2.5 right-2.5 h-[3px] rounded-full ${on ? "bg-accent-blue" : "bg-transparent"}`} />
              </TouchableOpacity>
            );
          })}
        </View>
      </Animated.View>

      <StickyCTA
        label="Reserve"
        onPress={() => openBooking()}
        left={
          <>
            <Text className="text-xl font-[Inter_800ExtraBold] text-text-primary">
              ₹{formatINR(fromPrice)}
              <Text className="text-xs font-[Inter_500Medium] text-text-muted"> / {fromUnit}</Text>
            </Text>
            <Text className="text-[11px] font-[Inter_600SemiBold] text-accent-primary">Lock it for ₹{formatINR(lockAmount)}</Text>
          </>
        }
      />

      <PhotoViewer visible={viewerIndex !== null} items={gallery} initialIndex={viewerIndex ?? 0} onClose={() => setViewerIndex(null)} />
      <AmenitiesSheet visible={amenitiesOpen} onClose={() => setAmenitiesOpen(false)} amenities={amenities} farmhouse={f} />
    </View>
  );
}

function RoundButton({ onPress, children }: { onPress: () => void; children: React.ReactNode }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} className="w-10 h-10 rounded-full bg-black/40 border border-white/25 items-center justify-center">
      {children}
    </TouchableOpacity>
  );
}

function PriceBox({ title, sub, weekday, weekend }: { title: string; sub: string; weekday: number; weekend?: number | null }) {
  return (
    <View className="flex-1 bg-card border border-border rounded-3xl p-4">
      <Text className="text-xs font-[Inter_700Bold] text-text-muted uppercase tracking-wider">{title}</Text>
      <Text className="text-xl font-[Inter_800ExtraBold] text-text-primary mt-1">₹{formatINR(weekday)}</Text>
      {weekend && Number(weekend) !== Number(weekday) ? (
        <Text className="text-[11px] font-[Inter_600SemiBold] text-accent-sunset">₹{formatINR(weekend)} Sat–Sun</Text>
      ) : null}
      <Text className="text-[10px] font-[Inter_500Medium] text-text-muted mt-1">{sub}</Text>
    </View>
  );
}

function InfoRow({ icon, title, sub }: { icon: React.ReactNode; title: string; sub?: string }) {
  return (
    <View className="flex-row items-center py-2.5">
      <View className="w-9 h-9 rounded-xl bg-surface items-center justify-center mr-3">{icon}</View>
      <View className="flex-1">
        <Text className="text-sm font-[Inter_700Bold] text-text-primary">{title}</Text>
        {sub ? <Text className="text-[11px] font-[Inter_500Medium] text-text-muted">{sub}</Text> : null}
      </View>
    </View>
  );
}
