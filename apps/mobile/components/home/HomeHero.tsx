import { useEffect, useRef, useState } from "react";
import { View, Text, TouchableOpacity, Animated, Easing, useWindowDimensions, Pressable } from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Search, Bell, User, CalendarDays, Users, MapPin } from "lucide-react-native";
import { GradientScrim } from "../ui/GradientScrim";
import { getFullImageUrl } from "../../lib/config";

export type HeroSlide = { id: string; imageUrl: string; heading: string; subheading?: string | null; onPress?: () => void };

const ROTATE_MS = 5000;

/** Time- and weekday-aware greeting, e.g. "Weekend's here, Sami 🌴". */
export function greetingFor(name: string, now = new Date()) {
  const h = now.getHours();
  const dow = now.getDay(); // 0 Sun … 6 Sat
  const hello = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const who = name && name !== "Guest" ? `, ${name}` : "";
  if (dow === 6 || dow === 0) return { title: `Weekend's here${who} 🌴`, sub: "There's still time for a pool day" };
  if (dow === 5) return { title: `${hello}${who} ☀️`, sub: "Tomorrow's Saturday — got plans?" };
  const toSat = 6 - dow;
  return { title: `${hello}${who} 👋`, sub: `${toSat} days to the weekend — plan your escape` };
}

/**
 * Full-bleed rotating banner (slow Ken Burns zoom on each slide) with the
 * greeting bar and a floating "Where · When · Who" search card.
 */
export function HomeHero({
  slides,
  name,
  hasUnread,
  onMenu,
  onBell,
  onSearch,
  onWhere,
  onWhen,
  onWho,
}: {
  slides: HeroSlide[];
  name: string;
  hasUnread: boolean;
  onMenu: () => void;
  onBell: () => void;
  onSearch: () => void;
  onWhere: () => void;
  onWhen: () => void;
  onWho: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const heroH = Math.min(Math.round(height * 0.5), 440);
  const [index, setIndex] = useState(0);
  const zoom = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const g = greetingFor(name);
  const slide = slides[index % Math.max(1, slides.length)];

  useEffect(() => {
    zoom.setValue(0);
    const anim = Animated.timing(zoom, { toValue: 1, duration: ROTATE_MS + 800, easing: Easing.linear, useNativeDriver: true });
    anim.start();
    if (slides.length < 2) return () => anim.stop();
    const t = setTimeout(() => {
      Animated.timing(fade, { toValue: 0, duration: 350, useNativeDriver: true }).start(() => {
        setIndex((i) => (i + 1) % slides.length);
        Animated.timing(fade, { toValue: 1, duration: 450, useNativeDriver: true }).start();
      });
    }, ROTATE_MS);
    return () => {
      anim.stop();
      clearTimeout(t);
    };
  }, [index, slides.length, zoom, fade]);

  return (
    <View style={{ height: heroH + 44 }}>
      <Pressable onPress={slide?.onPress} style={{ height: heroH, overflow: "hidden", borderBottomLeftRadius: 32, borderBottomRightRadius: 32, backgroundColor: "#0F172A" }}>
        {slide ? (
          <Animated.View
            style={{
              width,
              height: heroH,
              opacity: fade,
              transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }],
            }}
          >
            <Image source={{ uri: getFullImageUrl(slide.imageUrl) }} style={{ width, height: heroH }} contentFit="cover" transition={300} cachePolicy="memory-disk" />
          </Animated.View>
        ) : null}
        <GradientScrim from="both" strength={0.85} />

        {/* Greeting bar */}
        <View className="absolute left-0 right-0 flex-row items-center px-5" style={{ top: insets.top + 8 }}>
          <TouchableOpacity onPress={onMenu} hitSlop={8} className="w-10 h-10 rounded-full bg-white/20 border border-white/30 items-center justify-center">
            <User size={19} color="#FFFFFF" />
          </TouchableOpacity>
          <View className="flex-1 mx-3">
            <Text className="text-white text-[17px] font-[Inter_800ExtraBold]" numberOfLines={1}>{g.title}</Text>
            <Text className="text-white/80 text-xs font-[Inter_500Medium]" numberOfLines={1}>{g.sub}</Text>
          </View>
          <TouchableOpacity onPress={onBell} hitSlop={8} className="w-10 h-10 rounded-full bg-white/20 border border-white/30 items-center justify-center">
            <Bell size={18} color="#FFFFFF" />
            {hasUnread ? <View className="absolute top-2 right-2.5 w-2.5 h-2.5 rounded-full bg-accent-rose border border-white" /> : null}
          </TouchableOpacity>
        </View>

        {/* Headline */}
        {slide ? (
          <Animated.View pointerEvents="none" style={{ opacity: fade, position: "absolute", left: 20, right: 20, bottom: 66 }}>
            {slide.subheading ? (
              <Text className="text-accent-premium text-[11px] font-[Inter_800ExtraBold] uppercase tracking-widest mb-1">{slide.subheading}</Text>
            ) : null}
            <Text className="text-white text-[30px] leading-9 font-[Inter_800ExtraBold]" numberOfLines={2}>{slide.heading}</Text>
          </Animated.View>
        ) : null}

        {slides.length > 1 ? (
          <View pointerEvents="none" className="absolute left-5 flex-row gap-1.5" style={{ bottom: 50 }}>
            {slides.map((s, i) => (
              <View key={s.id} className={`h-1 rounded-full ${i === index ? "w-6 bg-white" : "w-2 bg-white/50"}`} />
            ))}
          </View>
        ) : null}
      </Pressable>

      {/* Floating search card */}
      <View className="absolute left-4 right-4 bottom-0 bg-card rounded-3xl border border-border"
        style={{ shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 10 }}>
        <TouchableOpacity onPress={onSearch} activeOpacity={0.85} className="flex-row items-center px-4 pt-3.5 pb-2.5">
          <View className="w-9 h-9 rounded-full bg-accent-primary items-center justify-center">
            <Search size={17} color="#FFFFFF" />
          </View>
          <View className="ml-3 flex-1">
            <Text className="text-[15px] font-[Inter_800ExtraBold] text-text-primary">Find your farmhouse</Text>
            <Text className="text-xs font-[Inter_500Medium] text-text-muted">Pool, turf, BBQ, a lawn for the kids…</Text>
          </View>
        </TouchableOpacity>
        <View className="flex-row border-t border-border">
          <HeroField Icon={MapPin} label="Where" onPress={onWhere} />
          <View className="w-px bg-border" />
          <HeroField Icon={CalendarDays} label="When" onPress={onWhen} />
          <View className="w-px bg-border" />
          <HeroField Icon={Users} label="Who" onPress={onWho} />
        </View>
      </View>
    </View>
  );
}

function HeroField({ Icon, label, onPress }: { Icon: any; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} className="flex-1 flex-row items-center justify-center py-2.5">
      <Icon size={14} color="#64748B" />
      <Text className="ml-1.5 text-xs font-[Inter_700Bold] text-text-muted">{label}</Text>
    </TouchableOpacity>
  );
}
