import { View, Text, TouchableOpacity, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Heart, MapPin, Users, Droplets } from "lucide-react-native";
import { useFavoriteStore } from "../../lib/store";
import { getFullImageUrl } from "../../lib/config";
import { tapLight } from "../../lib/haptics";
import { GradientScrim } from "./GradientScrim";
import { RatingPill } from "./RatingPill";
import { PriceTag } from "./PriceTag";
import { PhotoCarousel } from "./PhotoCarousel";

type Variant = "hero" | "wide" | "compact";

const photosOf = (item: any): string[] => {
  const list: string[] = (Array.isArray(item?.photos) && item.photos.length ? item.photos : item?.images) || [];
  return list.filter(Boolean).map((p) => getFullImageUrl(p));
};

const placeOf = (item: any): string =>
  typeof item?.location === "string" ? item.location : [item?.city, item?.state].filter(Boolean).join(", ") || "Maharashtra";

/**
 * One farmhouse card used everywhere.
 * - hero:    tall image with title over a gradient (home "This weekend")
 * - wide:    swipeable photos + details below (See All list)
 * - compact: small horizontal-scroll card (nearby, rails)
 */
export type CardBadge = { text: string; tone: "good" | "bad" | "deal" };

export function FarmhouseCard({
  item,
  variant = "wide",
  width: widthProp,
  badges,
  onPress,
}: {
  item: any;
  variant?: Variant;
  width?: number;
  /** Live availability / deal pills, e.g. "Sat ✓". */
  badges?: CardBadge[];
  /** Override the tap (default: open the farmhouse page). */
  onPress?: () => void;
}) {
  const router = useRouter();
  const { width: screenW } = useWindowDimensions();
  const toggleFavorite = useFavoriteStore((s) => s.toggleFavorite);
  const isFavorite = useFavoriteStore((s) => s.isFavorite(item.id));

  const title = item.title || item.name || "Farmhouse Stay";
  const photos = photosOf(item);
  const cover = photos[0] || getFullImageUrl(null);
  const price = item.price12Hours || item.price24Hours || 0;
  const unit = item.price12Hours ? "12h" : "24h";
  const open = onPress || (() => router.push(`/farmhouse/${item.id}`));

  const heart = (
    <TouchableOpacity
      onPress={() => {
        tapLight();
        toggleFavorite(item.id);
      }}
      hitSlop={10}
      className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/35 items-center justify-center border border-white/30"
    >
      <Heart size={17} color={isFavorite ? "#F43F5E" : "#FFFFFF"} fill={isFavorite ? "#F43F5E" : "transparent"} />
    </TouchableOpacity>
  );

  if (variant === "compact") {
    const w = widthProp || 200;
    return (
      <TouchableOpacity activeOpacity={0.9} onPress={open} style={{ width: w }} className="mr-4">
        <View style={{ width: w, height: w * 1.05 }} className="rounded-3xl overflow-hidden bg-card">
          <Image source={{ uri: cover }} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={200} cachePolicy="memory-disk" />
          <GradientScrim from="bottom" strength={0.7} />
          <View className="absolute top-3 left-3">
            <RatingPill rating={item.avgRating} count={item.reviewCount} />
          </View>
          {heart}
          <View className="absolute bottom-3 left-3 right-3">
            <PriceTag amount={price} unit={unit} size="sm" light />
          </View>
        </View>
        <Text className="mt-2 text-sm font-[Inter_800ExtraBold] text-text-primary" numberOfLines={1}>{title}</Text>
        <Text className="text-[11px] font-[Inter_500Medium] text-text-muted" numberOfLines={1}>{placeOf(item)}</Text>
        {badges?.length ? <View className="mt-1.5"><Badges badges={badges} /></View> : null}
      </TouchableOpacity>
    );
  }

  if (variant === "hero") {
    const w = widthProp || screenW - 40;
    const h = w * 1.15;
    return (
      <TouchableOpacity activeOpacity={0.92} onPress={open} style={{ width: w, height: h }} className="mr-4 rounded-[28px] overflow-hidden bg-card">
        <Image source={{ uri: cover }} style={{ width: "100%", height: "100%" }} contentFit="cover" transition={250} cachePolicy="memory-disk" />
        <GradientScrim from="bottom" strength={0.85} />
        <View className="absolute top-3 left-3">
          <RatingPill rating={item.avgRating} count={item.reviewCount} />
        </View>
        {heart}
        <View className="absolute bottom-0 left-0 right-0 p-5">
          <View className="flex-row items-center mb-1">
            <MapPin size={12} color="#FFFFFF" />
            <Text className="ml-1 text-white/85 text-xs font-[Inter_600SemiBold]" numberOfLines={1}>{placeOf(item)}</Text>
          </View>
          <Text className="text-white text-2xl font-[Inter_800ExtraBold] mb-2" numberOfLines={2}>{title}</Text>
          {badges?.length ? <Badges badges={badges} onDark /> : null}
          <View className="flex-row items-center justify-between">
            <PriceTag amount={price} unit={unit} light />
            <View className="flex-row gap-2">
              {item.hasPool ? <Chip icon={<Droplets size={11} color="#FFFFFF" />} text="Pool" /> : null}
              {item.capacity ? <Chip icon={<Users size={11} color="#FFFFFF" />} text={`${item.capacity}`} /> : null}
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  // wide
  const w = widthProp || screenW - 40;
  const imgH = Math.round(w * 0.66);
  return (
    <View style={{ width: w }} className="mb-6">
      <View className="rounded-3xl overflow-hidden bg-card">
        <PhotoCarousel
          items={(photos.length ? photos : [cover]).slice(0, 8).map((uri) => ({ kind: "photo" as const, uri }))}
          width={w}
          height={imgH}
          onPressItem={open}
          showCounter={false}
          dotsBottom={10}
        />
        <View className="absolute top-3 left-3">
          <RatingPill rating={item.avgRating} count={item.reviewCount} />
        </View>
        {heart}
      </View>
      <TouchableOpacity activeOpacity={0.8} onPress={open} className="pt-3 px-1">
        <View className="flex-row justify-between items-start">
          <Text className="flex-1 pr-3 text-base font-[Inter_800ExtraBold] text-text-primary" numberOfLines={1}>{title}</Text>
          <PriceTag amount={price} unit={unit} size="sm" />
        </View>
        <Text className="text-xs font-[Inter_500Medium] text-text-muted mt-0.5" numberOfLines={1}>
          {placeOf(item)}
          {item.capacity ? `  ·  Up to ${item.capacity} guests` : ""}
          {item.roomCount ? `  ·  ${item.roomCount} BHK` : ""}
        </Text>
        {badges?.length ? <View className="mt-2"><Badges badges={badges} /></View> : null}
      </TouchableOpacity>
    </View>
  );
}

function Badges({ badges, onDark }: { badges: CardBadge[]; onDark?: boolean }) {
  return (
    <View className="flex-row flex-wrap gap-1.5 mb-2">
      {badges.map((b) => {
        const tone =
          b.tone === "good"
            ? onDark ? "bg-accent-primary" : "bg-accent-primary/15"
            : b.tone === "deal"
              ? onDark ? "bg-accent-rose" : "bg-accent-rose/15"
              : onDark ? "bg-black/45" : "bg-border";
        const text =
          onDark ? "text-white" : b.tone === "good" ? "text-accent-primary" : b.tone === "deal" ? "text-accent-rose" : "text-text-muted";
        return (
          <View key={b.text} className={`px-2 py-0.5 rounded-full ${tone}`}>
            <Text className={`text-[11px] font-[Inter_700Bold] ${text}`}>{b.text}</Text>
          </View>
        );
      })}
    </View>
  );
}

function Chip({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <View className="flex-row items-center bg-white/20 border border-white/25 px-2 py-1 rounded-full">
      {icon}
      <Text className="ml-1 text-white text-[11px] font-[Inter_700Bold]">{text}</Text>
    </View>
  );
}
